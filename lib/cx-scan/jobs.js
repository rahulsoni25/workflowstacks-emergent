// Customer Experience Scan, paid tier: the job queue.
//
// A full scan is a job. It is created when the buyer starts checkout, queued
// when Stripe says the payment went through, claimed by a worker (a machine
// running a real browser and the AI shopper, outside Vercel), and finished
// when the worker posts the shopper's scorecard back. The buyer's report page
// reads the job by id plus a secret token that is only in their link.
//
// Status: awaiting_payment -> queued -> running -> done | failed
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { getDb } from '@/lib/mongo'
import { sendEmail } from '@/lib/email'
import { SITE_URL } from '@/lib/site-url'
import { CX } from './service'

export const FULL = {
  // Off unless the owner switches it on: no checkout is offered and no job can
  // be bought while this is anything but the string "true".
  open: () => process.env.CX_FULL_SCAN_OPEN === 'true',
  staleMinutes: 45, // a claimed job with no word for this long goes back in the queue
  maxAttempts: 2,
  maxShots: 8,
  maxShotBytes: 250_000,
  unpaidDays: 7, // a job nobody paid for is deleted after this long
}

let indexed = false
async function col() {
  const db = await getDb()
  if (!indexed) {
    indexed = true
    await Promise.all([
      db.collection('cx_jobs').createIndex({ id: 1 }, { unique: true }),
      db.collection('cx_jobs').createIndex({ status: 1, created_at: 1 }),
      db.collection('cx_jobs').createIndex({ sessionId: 1 }, { sparse: true }),
      db.collection('cx_shots').createIndex({ job: 1, n: 1 }, { unique: true }),
      db.collection('cx_jobs').createIndex({ created_at: 1 }, { expireAfterSeconds: FULL.unpaidDays * 86400, partialFilterExpression: { status: 'awaiting_payment' } }),
    ]).catch(() => {})
  }
  return db
}

export const reportUrl = (job) => `${SITE_URL}/cx-scan/report/${job.id}?t=${job.token}`

export async function createJob({ host, liveHost, email, scan }) {
  const db = await col()
  const job = {
    id: randomBytes(9).toString('base64url'), token: randomBytes(18).toString('base64url'),
    host, live_host: liveHost, email, scan, status: 'awaiting_payment', attempts: 0, created_at: new Date(),
  }
  await db.collection('cx_jobs').insertOne(job)
  return job
}

// Called from the buyer's return to the site and from the Stripe webhook; both
// may arrive, in either order, more than once.
export async function markPaid(session) {
  if (session?.metadata?.type !== 'cx_scan' || !session.metadata.jobId) return null
  if (session.payment_status !== 'paid') return null
  const db = await col()
  const pi = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id || null
  await db.collection('cx_jobs').updateOne(
    { id: session.metadata.jobId, status: 'awaiting_payment' },
    { $set: { status: 'queued', sessionId: session.id, paymentIntent: pi, amount: session.amount_total || 0, paid_at: new Date() } })
  return db.collection('cx_jobs').findOne({ id: session.metadata.jobId })
}

export async function getJob(id, token) {
  if (!/^[A-Za-z0-9_-]{8,20}$/.test(id || '')) return null
  const db = await col()
  const job = await db.collection('cx_jobs').findOne({ id })
  if (!job) return null
  const a = Buffer.from(String(token || '')), b = Buffer.from(job.token)
  return a.length === b.length && timingSafeEqual(a, b) ? job : null
}

// What the buyer's report page is given.
export function buyerView(job) {
  const paid = job.status !== 'awaiting_payment'
  return {
    id: job.id, host: job.host, status: job.status, createdAt: job.created_at, paidAt: job.paid_at || null, finishedAt: job.finished_at || null,
    scan: paid && job.scan ? { score: job.scan.score, lenses: job.scan.lenses, fixes: job.scan.fixes.map(({ area, title, evidence, fix, effort }) => ({ area, title, evidence, fix, effort })),
      pages: job.scan.pages, linksChecked: job.scan.linksChecked, checks: job.scan.checks, passed: job.scan.passed } : null,
    shop: job.status === 'done' ? job.shop : null,
    shots: job.status === 'done' ? job.shots || [] : [],
    failed: job.status === 'failed' ? 'The shopper could not complete this scan, so you are owed a refund. Write to support@workflowstacks.com from the email you paid with.' : null,
  }
}

export function workerAllowed(request) {
  const secret = process.env.CX_WORKER_SECRET || ''
  const given = request.headers.get('x-cx-worker-secret') || ''
  if (secret.length < 24) return false // unset or too short to trust
  const a = Buffer.from(given), b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}

// Hands the oldest waiting job to a worker. A job a worker took and never
// reported on is handed out again after FULL.staleMinutes.
export async function claimJob(worker) {
  const db = await col()
  const stale = new Date(Date.now() - FULL.staleMinutes * 60_000)
  const r = await db.collection('cx_jobs').findOneAndUpdate(
    { $or: [{ status: 'queued' }, { status: 'running', claimed_at: { $lt: stale } }], attempts: { $lt: FULL.maxAttempts } },
    { $set: { status: 'running', claimed_at: new Date(), worker: String(worker || '').slice(0, 60) }, $inc: { attempts: 1 } },
    { sort: { paid_at: 1 }, returnDocument: 'after' })
  const job = r && 'ok' in r && 'value' in r ? r.value : r
  return job ? { id: job.id, host: job.host, entry: 'https://' + (job.live_host || job.host) + '/', attempt: job.attempts } : null
}

const str = (v, n) => String(v ?? '').slice(0, n)

// Stores the shopper's scorecard. Everything from the worker is cut to size
// and shape here, since it is shown to the buyer.
export async function completeJob(id, body) {
  const db = await col()
  const job = await db.collection('cx_jobs').findOne({ id, status: 'running' })
  if (!job) return { error: 'No running job with that id.', status: 409 }
  const s = body.shop || {}
  const rows = (Array.isArray(s.rows) ? s.rows : []).slice(0, 80).map((r) => ({
    id: str(r.id, 12), section: str(r.section, 40), text: str(r.text, 240), critical: !!r.critical,
    state: ['pass', 'fail', 'partial', 'na', 'unanswered'].includes(r.state) ? r.state : 'unanswered',
    value: str(r.value, 8), evidence: str(r.evidence, 600), note: str(r.note, 300), step: Number.isInteger(r.step) ? r.step : null, shot: Number.isInteger(r.shot) ? r.shot : null,
  }))
  if (!rows.length || !Number.isFinite(s.pct)) return { error: 'A finished job needs a score and its answers.', status: 400 }
  const shop = {
    pct: Math.max(0, Math.min(100, Math.round(s.pct))), band: str(s.band, 80), outcome: str(s.outcome, 20), summary: str(s.summary, 1200),
    sections: Object.fromEntries(Object.entries(s.sections || {}).slice(0, 20).map(([k, v]) => [str(k, 40), Math.max(0, Math.min(100, Math.round(Number(v) || 0)))])),
    rows, facts: (Array.isArray(s.facts) ? s.facts : []).slice(0, 40).map((f) => ({ label: str(f.label, 80), value: str(f.value, 200), step: Number.isInteger(f.step) ? f.step : null })),
    steps: Number.isInteger(s.steps) ? s.steps : null, device: str(s.device, 20), scenario: str(s.scenario, 80),
  }
  const shots = (await db.collection('cx_shots').find({ job: id }, { projection: { _id: 0, n: 1, caption: 1 } }).sort({ n: 1 }).toArray()).map((x) => ({ n: x.n, caption: x.caption }))
  const usage = { model: str(body.usage?.model, 40), usd: Number(body.usage?.usd) || null, seconds: Number(body.usage?.seconds) || null }
  await db.collection('cx_jobs').updateOne({ id }, { $set: { status: 'done', shop, shots, usage, finished_at: new Date() } })
  const mail = await sendEmail({
    to: job.email, listUnsubscribe: false,
    subject: `Your Customer Experience Scan of ${job.host} is ready`,
    text: `Your full scan of ${job.host} is ready.\n\nMystery shop score: ${shop.pct}% (${shop.band})\nSite scan score: ${job.scan?.score ?? 'n/a'}/100\n\nOpen your report:\n${reportUrl(job)}\n\nKeep this link: it is the only way to open the report.\n\nWorkflowStacks`,
    html: `<p>Your full scan of <b>${job.host}</b> is ready.</p><p>Mystery shop score: <b>${shop.pct}%</b> (${shop.band.replace(/[<>&]/g, '')})<br>Site scan score: <b>${job.scan?.score ?? 'n/a'}/100</b></p><p><a href="${reportUrl(job)}">Open your report</a></p><p>Keep this link: it is the only way to open the report.</p><p>WorkflowStacks</p>`,
  })
  await db.collection('cx_jobs').updateOne({ id }, { $set: { emailed: !!mail.ok, email_error: mail.ok ? null : str(mail.error, 200) } })
  return { ok: true, emailed: !!mail.ok }
}

// One screenshot for a running job. Sent one per call: a function's request
// body is limited, so they cannot all ride along with the scorecard.
export async function addShot(id, sh) {
  const db = await col()
  const job = await db.collection('cx_jobs').findOne({ id, status: 'running' }, { projection: { id: 1 } })
  if (!job) return { error: 'No running job with that id.', status: 409 }
  const data = Buffer.from(String(sh?.jpeg || ''), 'base64')
  if (!Number.isInteger(sh?.n) || sh.n < 1 || sh.n > 200 || data.length < 100 || data.length > FULL.maxShotBytes || data[0] !== 0xff || data[1] !== 0xd8) return { error: 'Not a usable screenshot.', status: 400 }
  if ((await db.collection('cx_shots').countDocuments({ job: id, n: { $ne: sh.n } })) >= FULL.maxShots) return { error: 'Screenshot limit reached.', status: 400 }
  await db.collection('cx_shots').updateOne({ job: id, n: sh.n }, { $set: { job: id, n: sh.n, data, caption: str(sh.caption, 160) } }, { upsert: true })
  return { ok: true }
}

// A worker that cannot finish says why. The job goes back in the queue for one
// more try, then is marked failed for the owner to refund.
export async function failJob(id, reason) {
  const db = await col()
  const job = await db.collection('cx_jobs').findOne({ id, status: 'running' })
  if (!job) return { error: 'No running job with that id.', status: 409 }
  const final = job.attempts >= FULL.maxAttempts
  await db.collection('cx_jobs').updateOne({ id }, { $set: { status: final ? 'failed' : 'queued', error: str(reason, 400), failed_at: final ? new Date() : null } })
  return { ok: true, status: final ? 'failed' : 'queued' }
}

export async function getShot(id, n) {
  const db = await col()
  const doc = await db.collection('cx_shots').findOne({ job: id, n })
  return doc ? Buffer.from(doc.data.buffer ?? doc.data) : null
}

// For the worker's status command: what is waiting, running and failed.
export async function queueSummary() {
  const db = await col()
  const rows = await db.collection('cx_jobs').find({ status: { $in: ['queued', 'running', 'failed'] } }, { projection: { _id: 0, id: 1, host: 1, status: 1, attempts: 1, paid_at: 1, error: 1, paymentIntent: 1 } }).sort({ paid_at: 1 }).limit(50).toArray()
  return { price: CX.priceUsd, open: FULL.open(), jobs: rows }
}
