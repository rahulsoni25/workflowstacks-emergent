// Site Grader: cache, quotas and the free/paid split.
// A grade is cached per host so a repeat lookup (or a link in an email) costs
// one Mongo read instead of a crawl.
import { createHash } from 'node:crypto'
import { getDb } from '@/lib/mongo'
import { crawlSite, core } from './crawl'

const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d)

export const GRADER = {
  cacheDays: num(process.env.GRADE_CACHE_DAYS, 7),
  ipDailyCrawls: num(process.env.GRADE_IP_DAILY_CRAWLS, 8),
  globalDailyCrawls: num(process.env.GRADE_GLOBAL_DAILY_CRAWLS, 300),
  priceUsd: num(process.env.GRADE_REPORT_PRICE_USD, 29),
  freeFixes: 3,
}

let indexed = false
async function col() {
  const db = await getDb()
  if (!indexed) {
    indexed = true
    await Promise.all([
      db.collection('site_grades').createIndex({ host: 1 }, { unique: true }),
      db.collection('grade_usage').createIndex({ at: 1 }, { expireAfterSeconds: 3 * 86400 }),
      db.collection('grade_purchases').createIndex({ sessionId: 1 }, { unique: true }),
    ]).catch(() => {})
  }
  return db
}

export async function getCached(host) {
  const db = await col()
  const doc = await db.collection('site_grades').findOne({ host })
  if (!doc) return null
  const ageDays = (Date.now() - new Date(doc.graded_at).getTime()) / 86400000
  return ageDays <= GRADER.cacheDays ? doc : null
}

function ipKey(request) {
  const ip = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim()
  return createHash('sha256').update(ip).digest('hex').slice(0, 24)
}

// One counter per visitor per day and one for the whole site, so a crawl burst
// cannot run up function time. Returns an error string or null.
async function takeCrawlSlot(request) {
  const db = await col()
  const day = new Date().toISOString().slice(0, 10)
  const bump = async (key, cap) => {
    const r = await db.collection('grade_usage').findOneAndUpdate(
      { key, day }, { $inc: { n: 1 }, $setOnInsert: { at: new Date() } }, { upsert: true, returnDocument: 'after' })
    const n = (r?.value ?? r)?.n || 1
    return n > cap
  }
  if (await bump('ip:' + ipKey(request), GRADER.ipDailyCrawls)) return 'You have graded several new sites today. Come back tomorrow, or open a site you already graded.'
  if (await bump('all', GRADER.globalDailyCrawls)) return 'The grader is busy today. Try again tomorrow.'
  return null
}

// Returns { doc } or { error, status }. `request` is null for a paid report,
// which is never refused on quota.
export async function gradeHost(host, request) {
  const cached = await getCached(host)
  if (cached) return { doc: cached, cached: true }
  if (request) {
    const refused = await takeCrawlSlot(request)
    if (refused) return { error: refused, status: 429 }
  }
  let site
  try { site = await crawlSite(host) } catch (e) {
    return { error: e.userFacing ? e.message : 'Could not read that site. It may block automated requests.', status: 422 }
  }
  const result = core.grade(site)
  if (result.error) return { error: result.error, status: 422 }
  const doc = { host, live_host: site.host, result, graded_at: new Date() }
  const db = await col()
  await db.collection('site_grades').updateOne({ host }, { $set: doc }, { upsert: true })
  if (site.host && site.host !== host) await db.collection('site_grades').updateOne({ host: site.host }, { $set: { ...doc, host: site.host } }, { upsert: true })
  return { doc, cached: false }
}

const count = (checks, status) => checks.filter((c) => c.status === status).length

// What anyone can see: every score, and the first few fixes in full. The rest
// of the fix list is shown as titles only.
export function freeView(doc, { withFixes = true } = {}) {
  const r = doc.result
  const pillars = {}
  for (const p of ['seo', 'aeo', 'geo']) {
    const P = r.pillars[p]
    pillars[p] = { score: P.score, grade: P.grade, cats: P.cats.map((c) => ({ name: c.name, score: c.score })),
      pass: count(P.checks, 'pass'), partial: count(P.checks, 'partial'), fail: count(P.checks, 'fail') }
  }
  return {
    host: doc.host, gradedAt: doc.graded_at, combined: r.combined, grade: r.grade, pagesRead: r.pagesRead,
    urlCount: r.urlCount, coverage: r.coverage, pillars,
    fixCount: r.fixes.length,
    fixes: withFixes ? r.fixes.slice(0, GRADER.freeFixes).map((f) => ({ pillar: f.pillar, title: f.title, fix: f.fix, evidence: f.evidence, lost: f.lost })) : [],
    lockedFixes: r.fixes.slice(withFixes ? GRADER.freeFixes : 0).map((f) => ({ pillar: f.pillar, title: f.title, lost: f.lost })),
    priceUsd: GRADER.priceUsd, paid: false,
  }
}

// What a buyer sees: every check with its evidence and its fix.
export function fullView(doc) {
  const r = doc.result
  const base = freeView(doc)
  const pillars = {}
  for (const p of ['seo', 'aeo', 'geo']) {
    pillars[p] = { ...base.pillars[p], checks: r.pillars[p].checks.map((c) => ({ cat: c.cat, title: c.title, w: c.w, status: c.status, earned: c.earned, evidence: c.evidence, fix: c.fix, how: c.how })) }
  }
  return { ...base, pillars, paid: true, lockedFixes: [],
    fixes: r.fixes.map((f) => ({ pillar: f.pillar, title: f.title, fix: f.fix, evidence: f.evidence, lost: f.lost })),
    notMeasured: r.notMeasured }
}
