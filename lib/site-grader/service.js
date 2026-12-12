// Site Grader: cache, quotas and the free/paid split.
// A grade is cached per host so a repeat lookup (or a link in an email) costs
// one Mongo read instead of a crawl.
import { createHash } from 'node:crypto'
import { getDb } from '@/lib/mongo'
import { crawlSite, core } from './crawl'
import { runAiCheck } from './ai-check'
import { geoDimensions, pagesReadiness } from './readiness'

const num = (v, d) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d)

export const GRADER = {
  cacheDays: num(process.env.GRADE_CACHE_DAYS, 7),
  ipDailyCrawls: num(process.env.GRADE_IP_DAILY_CRAWLS, 8),
  globalDailyCrawls: num(process.env.GRADE_GLOBAL_DAILY_CRAWLS, 300),
  priceUsd: num(process.env.GRADE_REPORT_PRICE_USD, 29),
  freeFixes: 3,
  aiDailyRuns: num(process.env.GRADE_AI_DAILY_RUNS, 20),
  aiCacheDays: num(process.env.GRADE_AI_CACHE_DAYS, 30),
}

// How much work each fix is. Anything not listed is a tag, file or setting
// change one person can ship in a day.
const MEDIUM = new Set(['seo.status', 'seo.h1topic', 'seo.depth', 'seo.ttfb', 'seo.weight', 'seo.scripts', 'seo.keyPages', 'seo.internal',
  'aeo.questions', 'aeo.answer', 'aeo.faqBlock', 'aeo.tables', 'aeo.lists', 'aeo.steps', 'aeo.chunks', 'aeo.ssr',
  'geo.ssr', 'geo.about', 'geo.stats', 'geo.authors', 'geo.sources', 'geo.press'])
const LONG = new Set(['seo.footprint', 'seo.templates', 'seo.blog', 'seo.popularity', 'seo.age', 'aeo.answerPages',
  'geo.compare', 'geo.research', 'geo.wikidata', 'geo.popularity', 'geo.age'])
const AUTHORITY = new Set(['seo.popularity', 'seo.age', 'geo.wikidata', 'geo.popularity', 'geo.age', 'geo.press', 'geo.profiles', 'geo.reviews', 'geo.sameAs'])
const CONTENT = /^(seo.(depth|footprint|templates|blog|h1topic)|aeo.(questions|answer|faqBlock|answerPages|tables|lists|steps|chunks)|geo.(about|stats|authors|sources|compare|research))$/
const effortOf = (id) => (LONG.has(id) ? 'long' : MEDIUM.has(id) ? 'medium' : 'quick')
const areaOf = (id) => (AUTHORITY.has(id) ? 'Authority' : CONTENT.test(id) ? 'Content' : 'Technical')
const bandOf = (n) => (n >= 71 ? { name: 'High readiness', note: 'Search and AI engines can read and trust most of the site. Work on being cited more often.' }
  : n >= 41 ? { name: 'Moderate readiness', note: 'The basics are in place, with gaps a competitor can use.' }
  : { name: 'Low readiness', note: 'Crawl, structure or identity problems are holding the whole site back.' })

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
  const home = site.pages.find((p) => p.isHome && p.status === 200) || site.pages.find((p) => p.status === 200) || {}
  const brand = {
    name: home.ld?.org?.name || home.siteName || home.copyrightHolder || null,
    legalName: home.ld?.org?.legalName || null, siteName: home.siteName || null,
    title: home.title || null, desc: home.desc || null, h1: (home.h1 || [])[0] || null,
    headings: (Array.isArray(home.h2) ? home.h2 : []).slice(0, 12),
  }
  const doc = { host, live_host: site.host, result, brand, pages: pagesReadiness(site), graded_at: new Date() }
  const db = await col()
  await db.collection('site_grades').updateOne({ host }, { $set: doc }, { upsert: true })
  if (site.host && site.host !== host) await db.collection('site_grades').updateOne({ host: site.host }, { $set: { ...doc, host: site.host } }, { upsert: true })
  return { doc, cached: false }
}

const fixRow = (f) => ({ pillar: f.pillar, title: f.title, fix: f.fix, evidence: f.evidence, lost: f.lost, effort: effortOf(f.id), area: areaOf(f.id) })

// Where this score sits among every site graded so far. Left out until there
// are enough sites for the comparison to mean something.
export async function benchmarkFor(score) {
  const db = await col()
  const [total, below] = await Promise.all([
    db.collection('site_grades').countDocuments({ 'result.combined': { $type: 'number' } }),
    db.collection('site_grades').countDocuments({ 'result.combined': { $lt: score } }),
  ])
  return total >= 20 ? { sites: total, beats: Math.round((100 * below) / total) } : null
}

// The AI recall test for a graded site: cached per host, capped per day.
export async function aiCheckFor(doc) {
  const fresh = doc.ai && (Date.now() - new Date(doc.ai.ranAt).getTime()) / 86400000 <= GRADER.aiCacheDays
  if (fresh) return { ai: doc.ai }
  if (!process.env.GROQ_API_KEY) return { error: 'The AI test is not available right now.', status: 503 }
  const db = await col()
  const day = new Date().toISOString().slice(0, 10)
  const r = await db.collection('grade_usage').findOneAndUpdate({ key: 'ai', day }, { $inc: { n: 1 }, $setOnInsert: { at: new Date() } }, { upsert: true, returnDocument: 'after' })
  if (((r?.value ?? r)?.n || 1) > GRADER.aiDailyRuns) return { error: 'The AI test has reached its daily limit. Try again tomorrow.', status: 429 }
  try {
    const ai = await runAiCheck({ host: doc.host, ...(doc.brand || {}) })
    await db.collection('site_grades').updateOne({ host: doc.host }, { $set: { ai } })
    return { ai }
  } catch (e) {
    return { error: 'The AI test could not be completed for this site. Try again later.', status: 502 }
  }
}

// Free view of the AI test: the count and the questions. Which rivals were
// named, per question, is in the paid report.
export function aiView(ai, paid) {
  if (!ai) return null
  return { appearanceRate: ai.appearanceRate ?? null, shareOfVoice: ai.shareOfVoice ?? null, rank: ai.rank ?? null, brandsNamed: ai.brandsNamed ?? null,
    recognised: ai.recognised ?? null, recognition: paid ? ai.recognition || null : null,
    model: ai.model, brand: ai.brand, category: ai.category, location: ai.location, namedIn: ai.namedIn, total: ai.total, ranAt: ai.ranAt,
    prompts: ai.prompts.map((p) => ({ q: p.q, type: p.type || null, answered: p.answered, named: p.named, others: paid ? p.others : [] })),
    rivals: paid ? ai.rivals : ai.rivals.slice(0, 3), rivalCount: ai.rivals.length }
}

// The five generative-engine dimensions. Scores are free; the weak checks
// behind each score need the email step, and all of them the paid report.
function geoView(result, withNames, all) {
  const g = geoDimensions(result)
  return { score: g.score, dims: g.dims.map((d) => ({ key: d.key, name: d.name, question: d.question, score: d.score, weakCount: d.weakCount,
    weakest: withNames ? d.weakest.slice(0, all ? 3 : 1) : [] })) }
}
// Contact and legal pages are never meant to be cited, so they are not held up as the weakest page.
const UTILITY = /(^|\/)(contact|privacy|terms|policy|policies|legal|cookies?|disclaimer|sitemap)([-/]|$)/i
const weakestPages = (pages, n) => {
  const sorted = [...(pages || [])].sort((a, b) => a.score - b.score)
  const content = sorted.filter((p) => !UTILITY.test(p.path))
  return (n >= sorted.length ? sorted : content.length ? content : sorted).slice(0, n)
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
    fixes: withFixes ? r.fixes.slice(0, GRADER.freeFixes).map((f) => (fixRow(f))) : [],
    lockedFixes: r.fixes.slice(withFixes ? GRADER.freeFixes : 0).map((f) => ({ pillar: f.pillar, title: f.title, lost: f.lost, effort: effortOf(f.id), area: areaOf(f.id) })),
    priceUsd: GRADER.priceUsd, paid: false,
    band: bandOf(r.combined),
    geo: geoView(r, withFixes),
    pageCount: (doc.pages || []).length,
    pages: withFixes ? weakestPages(doc.pages, 1) : [],
    quickWins: withFixes ? r.fixes.filter((f) => effortOf(f.id) === 'quick').slice(0, 5).map((f) => ({ pillar: f.pillar, title: f.title, lost: f.lost })) : [],
    quickWinCount: r.fixes.filter((f) => effortOf(f.id) === 'quick').length,
    ai: aiView(doc.ai, false), aiAvailable: !!process.env.GROQ_API_KEY,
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
    fixes: r.fixes.map((f) => (fixRow(f))),
    notMeasured: r.notMeasured, ai: aiView(doc.ai, true),
    geo: geoView(r, true, true), pages: weakestPages(doc.pages, 40),
    quickWins: r.fixes.filter((f) => effortOf(f.id) === 'quick').slice(0, 5).map((f) => ({ pillar: f.pillar, title: f.title, lost: f.lost })) }
}
