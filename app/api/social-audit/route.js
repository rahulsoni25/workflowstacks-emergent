// Social Audit API — /social-audit's engine.
//
// POST  creates an audit: validates the brand + channel URLs, reads YouTube
//       through the official API, starts Bright Data jobs for Instagram /
//       TikTok / LinkedIn (when configured and under the daily cap), and
//       returns { id }.
// GET   ?id=  advances the audit by at most ONE step per call, then returns
//       it. The page polls every few seconds. Steps:
//         collecting → strategy → calendar → done
//       One step per call keeps every invocation short (Hobby plan, see
//       docs/COSTS.md) and lets a slow Bright Data job finish in the
//       background instead of holding a function open.
//
// Spend guards: per-IP rate limit, SOCIAL_AUDIT_DAILY_CAP audits per day
// (default 60), SOCIAL_AUDIT_BD_DAILY_CAP Bright Data profile lookups per day
// (default 120 ≈ $0.18 at $1.5 / 1K records). Past a cap the audit still runs
// on the official YouTube API + self-reported numbers.
import { randomBytes } from 'node:crypto'
import { getDb } from '@/lib/mongo'
import { rateLimit } from '@/lib/rate-limit'
import { callJson } from '@/lib/blog/llm'
import {
  PLATFORMS, normaliseChannel, emptyChannel, fetchYouTube,
  brightDataTrigger, brightDataProgress, brightDataResult, mapBrightData, applySelfReported,
} from '@/lib/social-audit/channels'
import { scoreBrand } from '@/lib/social-audit/score'
import { strategyPrompt, calendarPrompt } from '@/lib/social-audit/prompts'

export const fetchCache = 'default-no-store'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const COLL = 'social_audits'
const COLLECT_TIMEOUT_MS = 150_000
const LOCK_MS = 75_000
const clip = (v, n) => (v == null ? '' : String(v)).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n)
const today = () => new Date(new Date().toISOString().slice(0, 10))
const bad = (error, status = 400) => Response.json({ ok: false, error }, { status })

function publicView(doc) {
  if (!doc) return null
  return {
    id: doc.id, status: doc.status, error: doc.error || null,
    input: doc.input, channels: doc.channels, grades: doc.grades || null,
    strategy: doc.strategy || null, calendar: doc.calendar || null,
    startDate: doc.startDate, createdAt: doc.createdAt,
  }
}

export async function POST(request) {
  const rl = rateLimit(request, 3, 10 * 60_000, 'social-audit'); if (rl) return rl
  const body = await request.json().catch(() => ({}))
  if (clip(body.website_hp, 100)) return Response.json({ ok: true, id: null }) // honeypot

  const input = {
    brand: clip(body.brand, 80),
    category: clip(body.category, 80),
    market: clip(body.market, 80),
    goal: clip(body.goal, 160),
    website: clip(body.website, 200),
  }
  if (input.brand.length < 2) return bad('Add your brand name')

  const channels = []
  for (const p of PLATFORMS) {
    const raw = clip(body[p], 300)
    if (!raw) continue
    const norm = normaliseChannel(p, raw)
    if (!norm) return bad(`That ${p} link doesn't look right — paste the profile URL`)
    const ch = emptyChannel(p, norm)
    ch.selfReport = body.self?.[p] ? {
      followers: clip(body.self[p].followers, 20), avgViews: clip(body.self[p].avgViews, 20), posts30d: clip(body.self[p].posts30d, 6),
    } : null
    channels.push(ch)
  }
  if (!channels.length) return bad('Add at least one profile link (Instagram, TikTok, YouTube or LinkedIn)')

  const db = await getDb()
  const cap = Number(process.env.SOCIAL_AUDIT_DAILY_CAP || 60)
  const doneToday = await db.collection(COLL).countDocuments({ createdAt: { $gte: today() } })
  if (doneToday >= cap) return bad('Today\'s free audits are used up — try again tomorrow, or book a full audit below.', 429)

  // Bright Data budget for the day, counted in profile lookups.
  const bdCap = Number(process.env.SOCIAL_AUDIT_BD_DAILY_CAP || 120)
  const usage = await db.collection('social_audit_usage').findOne({ day: today() })
  let bdLeft = Math.max(0, bdCap - (usage?.bd || 0))
  let bdUsed = 0

  for (const ch of channels) {
    try {
      if (ch.platform === 'youtube') {
        const yt = await fetchYouTube({ url: ch.url, handle: ch.handle, kind: ch.url.includes('/channel/') ? 'id' : 'handle' })
        Object.assign(ch, { ...yt, selfReport: ch.selfReport })
      } else if (bdLeft > 0) {
        const snap = await brightDataTrigger(ch.platform, ch.url)
        if (snap) { ch.snapshot = snap; bdLeft--; bdUsed++ }
        else ch.note = 'Live lookup not configured for this platform'
      } else {
        ch.note = 'Daily live-lookup budget used — using the numbers you entered'
      }
    } catch (e) {
      ch.note = 'Live lookup failed'
    }
  }
  if (bdUsed) await db.collection('social_audit_usage').updateOne({ day: today() }, { $inc: { bd: bdUsed } }, { upsert: true })

  const id = randomBytes(9).toString('base64url')
  const start = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim()
  await db.collection(COLL).insertOne({
    id, status: 'collecting', input, channels, startDate: start,
    createdAt: new Date(), ip, attempts: 0,
  })
  return Response.json({ ok: true, id })
}

async function lock(db, id, from, to) {
  return db.collection(COLL).findOneAndUpdate(
    { id, $or: [{ status: from }, { status: to, lockAt: { $lt: new Date(Date.now() - LOCK_MS) } }] },
    { $set: { status: to, lockAt: new Date() } },
    { returnDocument: 'after' },
  )
}

async function stepCollect(db, doc) {
  const timedOut = Date.now() - new Date(doc.createdAt).getTime() > COLLECT_TIMEOUT_MS
  const channels = []
  for (const ch of doc.channels) {
    if (!ch.snapshot) { channels.push(ch); continue }
    const state = timedOut ? 'failed' : await brightDataProgress(ch.snapshot).catch(() => 'running')
    if (state === 'running') { channels.push(ch); continue }
    if (state === 'ready') {
      const rec = await brightDataResult(ch.snapshot).catch(() => null)
      const mapped = mapBrightData(ch.platform, { url: ch.url, handle: ch.handle }, rec)
      channels.push({ ...mapped, selfReport: ch.selfReport })
    } else {
      channels.push({ ...ch, snapshot: null, note: timedOut ? 'Live lookup took too long' : 'Live lookup failed' })
    }
  }
  const pending = channels.some((c) => c.snapshot)
  const update = { channels }
  if (!pending) {
    for (const c of channels) applySelfReported(c, c.selfReport)
    update.grades = scoreBrand(doc.input.brand, channels)
    update.status = 'strategy'
  }
  await db.collection(COLL).updateOne({ id: doc.id }, { $set: update })
}

async function stepLLM(db, doc, kind) {
  const locked = await lock(db, doc.id, kind, `${kind}_running`)
  if (!locked) return
  try {
    if (kind === 'strategy') {
      const { system, user } = strategyPrompt(locked.input, locked.channels, locked.grades)
      const { data } = await callJson({ system, user, tier: 'strong', maxTokens: 7000, temperature: 0.5, tag: 'social-audit' })
      await db.collection(COLL).updateOne({ id: doc.id }, { $set: { strategy: data, status: 'calendar', attempts: 0 } })
    } else {
      const { system, user } = calendarPrompt(locked.input, locked.channels, locked.strategy || {}, locked.startDate)
      const { data } = await callJson({ system, user, tier: 'strong', maxTokens: 7000, temperature: 0.6, tag: 'social-audit' })
      await db.collection(COLL).updateOne({ id: doc.id }, { $set: { calendar: Array.isArray(data?.calendar) ? data.calendar.slice(0, 40) : [], status: 'done', attempts: 0 } })
    }
  } catch (e) {
    const attempts = (locked.attempts || 0) + 1
    await db.collection(COLL).updateOne({ id: doc.id }, {
      $set: attempts >= 3 ? { status: 'error', error: 'The strategy engine is busy — please try again in a few minutes.' } : { status: kind, attempts },
    })
  }
}

export async function GET(request) {
  const rl = rateLimit(request, 40, 60_000, 'social-audit-poll'); if (rl) return rl
  const id = clip(new URL(request.url).searchParams.get('id'), 20)
  if (!id) return bad('Missing id')
  const db = await getDb()
  let doc = await db.collection(COLL).findOne({ id })
  if (!doc) return bad('Audit not found', 404)

  if (doc.status === 'collecting') await stepCollect(db, doc)
  else if (doc.status === 'strategy' || (doc.status === 'strategy_running' && Date.now() - new Date(doc.lockAt) > LOCK_MS)) await stepLLM(db, { ...doc, status: 'strategy' }, 'strategy')
  else if (doc.status === 'calendar' || (doc.status === 'calendar_running' && Date.now() - new Date(doc.lockAt) > LOCK_MS)) await stepLLM(db, { ...doc, status: 'calendar' }, 'calendar')

  doc = await db.collection(COLL).findOne({ id })
  return Response.json({ ok: true, audit: publicView(doc) }, { headers: { 'Cache-Control': 'no-store' } })
}
