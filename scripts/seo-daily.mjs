// The daily numbers: one JSON and one Markdown file per day, committed by
// .github/workflows/seo-report.yml to reports/seo/daily/.
//
//   reports/seo/daily/<date>.json   everything, for scripts and comparisons
//   reports/seo/daily/<date>.md     the same day in words and tables
//   reports/seo/daily/latest.md     copy of the newest day (stable path)
//
// Only numbers a named source returned are written. A source that is not
// connected or failed is reported as exactly that, never as zero.
//
//   ADMIN_SECRET=... node scripts/seo-daily.mjs
//   Optional: BING_WEBMASTER_API_KEY, BASE_URL, OUT_DIR, SKILL_SAMPLE
import fs from 'node:fs'
import path from 'node:path'

const BASE = (process.env.BASE_URL || 'https://workflowstacks.com').replace(/\/$/, '')
const ADMIN = process.env.ADMIN_SECRET || ''
const BING = process.env.BING_WEBMASTER_API_KEY || ''
const OUT = process.env.OUT_DIR || 'reports/seo/daily'
const SKILL_SAMPLE = Number(process.env.SKILL_SAMPLE || 40)
const DATE = new Date().toISOString().slice(0, 10)
const GOAL = 10000 // visits a month, set by the owner on 2026-12-25

// The pages the business most wants found. Always listed one by one.
const KEY_PAGES = [
  '/', '/ai-avatar', '/ai-avatar/use-cases', '/print-that-talks', '/talking-menus',
  '/skills', '/hot', '/best', '/for', '/for/claude-code', '/for/antigravity', '/mcp', '/templates', '/automate', '/blog', '/guides',
  '/guides/claude-skills-not-working', '/guides/antigravity-skills', '/guides/codex-skills-not-showing-up', '/guides/n8n-ai-agent-not-calling-tools',
  '/guides/ai-avatar-video-cost-dubai', '/guides/video-business-card-dubai',
]

if (!ADMIN) { console.error('ADMIN_SECRET is not set'); process.exit(1) }

async function gsc(qs) {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await fetch(`${BASE}/api/gsc?${qs}`, { headers: { 'x-admin-secret': ADMIN }, signal: AbortSignal.timeout(45_000) })
      const j = await r.json()
      if (r.ok && !j.error) return j
      if (attempt >= 1) return { error: j.error || `HTTP ${r.status}`, message: j.message }
    } catch (e) {
      if (attempt >= 1) return { error: 'request_failed', message: e.message }
    }
    await new Promise((ok) => setTimeout(ok, 3000))
  }
}

async function pool(items, size, fn) {
  const out = new Array(items.length)
  let next = 0
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]) }
  }))
  return out
}

async function inspect(p) {
  const j = await gsc(`action=inspect&url=${encodeURIComponent(BASE + p)}`)
  if (j.error) return { page: p, error: j.error }
  const i = j.indexStatusResult || {}
  return {
    page: p,
    indexed: i.verdict === 'PASS',
    coverage: i.coverageState || null,
    last_crawl: (i.lastCrawlTime || '').slice(0, 10) || null,
    google_canonical: i.googleCanonical || null,
  }
}

async function bing() {
  if (!BING) return { connected: false }
  const call = async (method) => {
    const u = `https://ssl.bing.com/webmaster/api.svc/json/${method}?siteUrl=${encodeURIComponent(BASE + '/')}&apikey=${BING}`
    const r = await fetch(u, { signal: AbortSignal.timeout(30_000) })
    if (!r.ok) throw new Error(`${method} HTTP ${r.status}`)
    return (await r.json()).d || []
  }
  try {
    const day = (d) => new Date(Number(/\d+/.exec(d)?.[0] || 0)).toISOString().slice(0, 10)
    const [traffic, crawl] = await Promise.all([call('GetRankAndTrafficStats'), call('GetCrawlStats')])
    const last28 = traffic.map((t) => ({ date: day(t.Date), clicks: t.Clicks, impressions: t.Impressions })).sort((a, b) => a.date.localeCompare(b.date)).slice(-28)
    const c = crawl.map((x) => ({ date: day(x.Date), in_index: x.InIndex, crawled: x.CrawledPages })).sort((a, b) => a.date.localeCompare(b.date)).at(-1) || null
    return {
      connected: true,
      window: last28.length ? { startDate: last28[0].date, endDate: last28.at(-1).date } : null,
      clicks: last28.reduce((n, t) => n + t.clicks, 0),
      impressions: last28.reduce((n, t) => n + t.impressions, 0),
      in_index: c?.in_index ?? null,
      index_date: c?.date ?? null,
    }
  } catch (e) {
    // e.message never carries the URL, so the key cannot leak into the report.
    return { connected: true, error: String(e.message).replaceAll(BING, '***') }
  }
}

const sitemapText = await fetch(`${BASE}/sitemap.xml`, { signal: AbortSignal.timeout(60_000) }).then((r) => (r.ok ? r.text() : '')).catch(() => '')
const urls = [...sitemapText.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(BASE, '') || '/')
const isSkill = (u) => /^\/skills\/(?!page\/)[^/]+$/.test(u)
const isPagination = (u) => u.startsWith('/skills/page/')
const own = [...new Set([...KEY_PAGES, ...urls.filter((u) => !isSkill(u) && !isPagination(u))])]
const skills = urls.filter(isSkill).sort()
// A different slice each day, so the whole catalog is covered over time.
const dayNo = Math.floor(Date.now() / 86400000)
const start = skills.length ? (dayNo * SKILL_SAMPLE) % skills.length : 0
const skillSlice = [...skills.slice(start), ...skills.slice(0, start)].slice(0, Math.min(SKILL_SAMPLE, skills.length))

const [w7, w28, q28, p28, c28, sm, visits, bingData] = await Promise.all([
  gsc('action=overview&days=7'), gsc('action=overview&days=28'), gsc('action=queries&days=28&limit=100'),
  gsc('action=pages&days=28&limit=100'), gsc('action=countries&days=28&limit=10'), gsc('action=sitemaps'),
  gsc('action=visits&days=28'), bing(),
])
const ownResults = await pool(own, 5, inspect)
const skillResults = await pool(skillSlice, 5, inspect)

const tally = (rows) => {
  const ok = rows.filter((r) => !r.error)
  const by = {}
  for (const r of ok) by[r.coverage || 'unknown'] = (by[r.coverage || 'unknown'] || 0) + 1
  return { checked: ok.length, failed: rows.length - ok.length, indexed: ok.filter((r) => r.indexed).length, by_coverage: by }
}
const section = (p) => '/' + p.split('/')[1]
const bySection = {}
for (const r of ownResults.filter((x) => !x.error)) {
  const s = (bySection[section(r.page)] ||= { checked: 0, indexed: 0 })
  s.checked++; if (r.indexed) s.indexed++
}

const report = {
  date: DATE,
  generated_at: new Date().toISOString(),
  goal_visits_per_month: GOAL,
  visits: visits.error ? { connected: false, reason: visits.error } : { connected: true, ...visits },
  google: { week: w7, month: w28, queries_28d: q28.rows || q28, pages_28d: p28.rows || p28, countries_28d: c28.rows || c28, sitemaps: sm.sitemaps || sm },
  bing: bingData,
  sitemap: { urls: urls.length, skill_pages: skills.length, pagination: urls.filter(isPagination).length, own_pages: urls.length - skills.length - urls.filter(isPagination).length },
  indexing: { own_pages: { ...tally(ownResults), by_section: bySection }, skill_sample: tally(skillResults) },
  own_pages: ownResults,
  skill_pages_sampled: skillResults,
}

fs.mkdirSync(OUT, { recursive: true })
const prevFile = fs.readdirSync(OUT).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f) && f < `${DATE}.json`).sort().at(-1)
const prev = prevFile ? JSON.parse(fs.readFileSync(path.join(OUT, prevFile), 'utf8')) : null
const prevIndexed = new Set((prev?.own_pages || []).filter((r) => r.indexed).map((r) => r.page))
const nowIndexed = ownResults.filter((r) => r.indexed).map((r) => r.page)
report.changes = prev ? {
  since: prev.date,
  newly_indexed: nowIndexed.filter((p) => !prevIndexed.has(p)),
  dropped: [...prevIndexed].filter((p) => ownResults.some((r) => r.page === p && !r.error && !r.indexed)),
} : null

// --- Markdown -------------------------------------------------------------
const n = (x) => (typeof x === 'number' ? x.toLocaleString('en-US') : 'no data')
const vs = (now, was) => (typeof now === 'number' && typeof was === 'number' ? ` (${now - was >= 0 ? '+' : ''}${(now - was).toLocaleString('en-US')} vs ${prev.date})` : '')
const g28 = w28.totals, g7 = w7.totals
const win = (w) => (w?.window ? `${w.window.startDate} to ${w.window.endDate}` : 'no data')
const t = report.indexing
const md = []
md.push(`# WorkflowStacks daily numbers, ${DATE}`, '')
md.push(`Goal: ${n(GOAL)} visits a month.`, '')
md.push('| Number | Value | Source and dates |', '|---|---|---|')
md.push(report.visits.connected
  ? `| Visits, 28 days | ${n(visits.totals?.sessions)}${vs(visits.totals?.sessions, prev?.visits?.totals?.sessions)} | Google Analytics, ${win(visits)} |`
  : `| Visits, 28 days | not connected | Google Analytics needs GA4_PROPERTY_ID (docs/DAILY-NUMBERS.md) |`)
if (report.visits.connected) md.push(`| Visits from AI assistants, 28 days | ${n(visits.ai_sessions)} | Google Analytics, by referring site |`)
md.push(`| Google clicks, 28 days | ${n(g28?.clicks)}${vs(g28?.clicks, prev?.google?.month?.totals?.clicks)} | Search Console, ${win(w28)} |`)
md.push(`| Google impressions, 28 days | ${n(g28?.impressions)}${vs(g28?.impressions, prev?.google?.month?.totals?.impressions)} | Search Console, ${win(w28)} |`)
md.push(`| Google clicks / impressions, 7 days | ${n(g7?.clicks)} / ${n(g7?.impressions)} | Search Console, ${win(w7)} |`)
md.push(`| Our own pages in Google | ${t.own_pages.indexed} of ${t.own_pages.checked}${vs(t.own_pages.indexed, prev?.indexing?.own_pages?.indexed)} | Search Console URL inspection, today |`)
md.push(`| Skill pages in Google (sample) | ${t.skill_sample.indexed} of ${t.skill_sample.checked} | Search Console URL inspection, today, a different ${SKILL_SAMPLE} each day |`)
md.push(!bingData.connected ? '| Bing | not connected | needs the BING_WEBMASTER_API_KEY secret (docs/DAILY-NUMBERS.md) |'
  : bingData.error ? `| Bing | failed: ${bingData.error} | Bing Webmaster Tools |`
    : `| Bing clicks / impressions, 28 days | ${n(bingData.clicks)} / ${n(bingData.impressions)} | Bing Webmaster Tools, ${win(bingData)} |`)
md.push(`| Sitemap | ${n(report.sitemap.urls)} URLs (${n(report.sitemap.own_pages)} our own, ${n(report.sitemap.skill_pages)} skill pages) | live sitemap.xml |`, '')
if (report.changes) {
  md.push(`Newly in Google since ${prev.date}: ${report.changes.newly_indexed.join(', ') || 'none'}.`)
  md.push(`Dropped since ${prev.date}: ${report.changes.dropped.join(', ') || 'none'}.`, '')
}
md.push('## Key pages', '', '| Page | In Google | Status | Last Google visit |', '|---|---|---|---|')
for (const p of KEY_PAGES) {
  const r = ownResults.find((x) => x.page === p)
  if (r) md.push(r.error ? `| ${p} | unknown | check failed: ${r.error} | |` : `| ${p} | ${r.indexed ? 'yes' : 'no'} | ${r.coverage} | ${r.last_crawl || 'never'} |`)
}
md.push('', '## Our own pages by section', '', '| Section | In Google | Checked |', '|---|---|---|')
for (const [s, v] of Object.entries(bySection).sort((a, b) => b[1].checked - a[1].checked)) md.push(`| ${s} | ${v.indexed} | ${v.checked} |`)
md.push('', '## Why pages are left out', '', '| Google says | Our own pages | Skill pages sampled |', '|---|---|---|')
for (const k of new Set([...Object.keys(t.own_pages.by_coverage), ...Object.keys(t.skill_sample.by_coverage)])) md.push(`| ${k} | ${t.own_pages.by_coverage[k] || 0} | ${t.skill_sample.by_coverage[k] || 0} |`)
const table = (title, rows, label) => {
  md.push('', `## ${title}`, '')
  if (!Array.isArray(rows)) { md.push(`No data: ${rows?.error || 'unknown error'}.`); return }
  if (!rows.length) { md.push('Search Console returned no rows. It hides queries that very few people typed.'); return }
  md.push(`| ${label} | Clicks | Impressions | Average position |`, '|---|---|---|---|')
  for (const r of rows.slice(0, 20)) md.push(`| ${String(r.key).replace(BASE, '').replaceAll('|', '\\|') || '/'} | ${r.clicks} | ${r.impressions} | ${r.position} |`)
}
table('Searches that showed the site, 28 days', report.google.queries_28d, 'Search')
table('Pages Google showed, 28 days', report.google.pages_28d, 'Page')
table('Countries, 28 days', report.google.countries_28d, 'Country')
md.push('')

fs.writeFileSync(path.join(OUT, `${DATE}.json`), JSON.stringify(report, null, 1))
fs.writeFileSync(path.join(OUT, `${DATE}.md`), md.join('\n'))
fs.writeFileSync(path.join(OUT, 'latest.md'), md.join('\n'))
console.log(md.join('\n'))
if (w28.error && ownResults.every((r) => r.error)) { console.error('Search Console returned nothing'); process.exit(1) }
