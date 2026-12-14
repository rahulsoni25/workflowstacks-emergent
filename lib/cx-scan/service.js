// Customer Experience Scan: the one-free-scan rule, quotas and what the free
// view shows.
//
// A person gets one free scan, keyed by email address. Their result is stored
// with that key, so opening the same site again returns the stored result and
// never crawls twice. A different site is a new scan, which is paid (and not
// on sale yet).
import { createHash } from 'node:crypto'
import { getDb } from '@/lib/mongo'
import { crawlForCx, assess, NOT_MEASURED } from './scan'

const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d)

export const CX = {
  priceUsd: num(process.env.CX_SCAN_PRICE_USD, 9.99),
  freeFixes: 3,
  ipDailyScans: num(process.env.CX_IP_DAILY_SCANS, 4),
  globalDailyScans: num(process.env.CX_GLOBAL_DAILY_SCANS, 150),
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i

// One key per person: lower case, and "name+tag@" counts as "name@".
export function emailKey(input) {
  const s = typeof input === 'string' ? input.trim().toLowerCase() : ''
  if (!EMAIL.test(s)) return null
  const [local, domain] = s.split('@')
  return local.split('+')[0] + '@' + domain
}

// www.example.com and example.com are the same site.
const bare = (h) => String(h || '').replace(/^www\./, '')
const sameSite = (doc, host) => bare(doc.host) === bare(host) || bare(doc.live_host) === bare(host)

let indexed = false
async function col() {
  const db = await getDb()
  if (!indexed) {
    indexed = true
    await Promise.all([
      db.collection('cx_free_scans').createIndex({ key: 1 }, { unique: true }),
      db.collection('grade_usage').createIndex({ at: 1 }, { expireAfterSeconds: 3 * 86400 }),
    ]).catch(() => {})
  }
  return db
}

async function takeSlot(db, request) {
  const ip = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim()
  const ipHash = createHash('sha256').update(ip).digest('hex').slice(0, 24)
  const day = new Date().toISOString().slice(0, 10)
  const over = async (key, cap) => {
    const r = await db.collection('grade_usage').findOneAndUpdate(
      { key, day }, { $inc: { n: 1 }, $setOnInsert: { at: new Date() } }, { upsert: true, returnDocument: 'after' })
    return ((r?.value ?? r)?.n || 1) > cap
  }
  if (await over('cx-ip:' + ipHash, CX.ipDailyScans)) return 'Several free scans have been run from your network today. Try again tomorrow.'
  if (await over('cx-all', CX.globalDailyScans)) return 'The free scan is busy today. Try again tomorrow.'
  return null
}

// What a free scan shows: the score, each area, the first three fixes in full
// and how many more there are.
export function freeView(doc) {
  const r = doc.result
  return {
    host: doc.host, scannedAt: doc.scanned_at, score: r.score, lenses: r.lenses,
    pages: r.pages, linksChecked: r.linksChecked, checks: r.checks, passed: r.passed,
    fixes: r.fixes.slice(0, CX.freeFixes).map(({ area, title, evidence, fix, effort }) => ({ area, title, evidence, fix, effort })),
    fixCount: r.fixes.length,
    lockedCount: Math.max(0, r.fixes.length - CX.freeFixes),
    lockedAreas: [...new Set(r.fixes.slice(CX.freeFixes).map((f) => f.area))],
    lowText: r.lowText, notMeasured: NOT_MEASURED, priceUsd: CX.priceUsd,
    fullOpen: process.env.CX_FULL_SCAN_OPEN === 'true',
  }
}

// Returns { view } or { error, status, used? }.
export async function freeScan(host, email, request) {
  const key = emailKey(email)
  if (!key) return { error: 'Enter a valid email address.', status: 400 }
  const db = await col()
  const mine = await db.collection('cx_free_scans').findOne({ key })
  if (mine) {
    if (sameSite(mine, host)) return { view: freeView(mine), stored: true }
    return { error: `Your free scan was used on ${mine.host}. Each further scan is a full scan.`, status: 402, used: mine.host }
  }
  const refused = await takeSlot(db, request)
  if (refused) return { error: refused, status: 429 }
  let site
  try { site = await crawlForCx(host) } catch (e) {
    return { error: e.userFacing ? e.message : 'Could not read that site. It may block automated requests.', status: 422 }
  }
  const doc = { key, host, live_host: site.host, result: assess(site), scanned_at: new Date() }
  try {
    await db.collection('cx_free_scans').insertOne(doc)
  } catch (e) {
    // Two requests for the same person at once: keep the first one stored.
    const first = await db.collection('cx_free_scans').findOne({ key })
    if (first && !sameSite(first, host)) return { error: `Your free scan was used on ${first.host}.`, status: 402, used: first.host }
    if (first) return { view: freeView(first), stored: true }
    throw e
  }
  return { view: freeView(doc), stored: false }
}
