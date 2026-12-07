// Junk-listing cleanup: list the published listings that are junk, and only
// after the owner has reviewed that list, unpublish exactly those. Never
// deletes. The rules are in lib/junk-listing.mjs, shared with the ingest
// paths so the catalog and the cleanup agree on what junk is.
//
// 1. Dry run (the default; writes nothing to the database)
//
//      MONGO_URL=... DB_NAME=... node scripts/junk-listings.mjs --out=reports/junk-listings.json
//
//    Without database credentials, read the public catalog instead. This
//    makes 2 requests to the live site and sees only tools, not /learn
//    resources:
//
//      node scripts/junk-listings.mjs --source=api --out=reports/junk-listings.json
//
//    or reuse saved responses of /api/skills?limit=2000&offset=N:
//
//      node scripts/junk-listings.mjs --input=page0.json,page1.json --out=...
//
//    --check-github  also asks the GitHub API for each flagged repo's current
//                    description length (one request per flagged repo).
//
// 2. Review the report. To keep a listing, delete its entry from "unpublish".
//    Nothing under "review_only" is ever applied.
//
// 3. Apply the reviewed file (database only)
//
//      MONGO_URL=... DB_NAME=... node scripts/junk-listings.mjs --apply=reports/junk-listings.json
//
//    Each entry gets published:false, hidden_by:'junk-listings', hidden_at and,
//    unless it already has one, hidden_reason 'junk-listing: <reasons>'.
//    Its page then answers 404 (isHiddenListing in lib/catalog-gates.js);
//    a page already in the ISR cache keeps serving until the next production
//    deploy empties the cache (docs/COSTS.md).
//
//    Undo, in mongosh, restores the exact prior state:
//      db.skills.updateMany({ hidden_by: 'junk-listings', hidden_reason: /^junk-listing:/ }, { $unset: { hidden_reason: '' } })
//      db.skills.updateMany({ hidden_by: 'junk-listings' }, { $set: { published: true }, $unset: { hidden_by: '', hidden_at: '' } })

import { readFileSync, writeFileSync } from 'node:fs'
import { junkListingReasons, filterDiscoveryQueries, normalizeQuery, MAX_DESCRIPTION_CHARS } from '../lib/junk-listing.mjs'

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)=(.*)$/)
    return m ? [m[1], m[2]] : [a.replace(/^--/, ''), 'true']
  })
)
// Same default as scripts/refresh-stars.mjs: 'workflowstacks' is a small
// legacy/test database, the real one is 'workflowstacks-emergent'.
const DB_NAME = process.env.DB_NAME || 'workflowstacks-emergent'
const SITE = (args.site || 'https://workflowstacks.com').replace(/\/$/, '')

// Fields the rules and the report read. Never the README or codeflow blobs.
const PROJECTION = {
  _id: 0, id: 1, slug: 1, name: 1, description: 1, github_url: 1, github_stars: 1,
  github_topics: 1, auto_discovered: 1, discovered_for_query: 1, added_at: 1,
  published: 1, hidden_reason: 1, content_type: 1,
}

async function withDb(fn) {
  if (!process.env.MONGO_URL) {
    console.error('MONGO_URL is not set (or use --source=api / --input=... for a dry run)')
    process.exit(1)
  }
  const { MongoClient } = await import('mongodb')
  const client = new MongoClient(process.env.MONGO_URL)
  await client.connect()
  try {
    return await fn(client.db(DB_NAME).collection('skills'))
  } finally {
    await client.close()
  }
}

async function loadPublished() {
  if (args.input) {
    const rows = args.input.split(',').flatMap((f) => JSON.parse(readFileSync(f, 'utf8')).skills || [])
    return { source: `files: ${args.input}`, rows }
  }
  if (args.source === 'api') {
    const rows = []
    for (let offset = 0; ; offset += 2000) {
      const res = await fetch(`${SITE}/api/skills?limit=2000&offset=${offset}`)
      if (!res.ok) throw new Error(`${SITE}/api/skills offset=${offset}: HTTP ${res.status}`)
      const page = await res.json()
      rows.push(...(page.skills || []))
      if (!page.hasMore || !(page.skills || []).length) break
    }
    return { source: `${SITE}/api/skills (published tools)`, rows }
  }
  const rows = await withDb((col) => col.find({ published: { $ne: false } }, { projection: PROJECTION }).toArray())
  return { source: `mongo ${DB_NAME}.skills (published)`, rows }
}

// A short, single-line look at the description for the reviewer. URLs, IP
// addresses and emails are masked: the report may be committed, and some of
// these descriptions are playlists of private stream URLs.
function preview(text, n = 100) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .replace(/https?:\/\/\S+/gi, '[url]')
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, '[ip]')
    .replace(/\S+@\S+\.\S+/g, '[email]')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, n)
}

function entry(s, reasons) {
  return {
    id: s.id,
    slug: s.slug,
    name: s.name,
    github_url: s.github_url,
    reasons,
    description_chars: String(s.description || '').length,
    description_preview: preview(s.description),
    github_stars: s.github_stars ?? null,
    github_topics: (s.github_topics || []).length,
    auto_discovered: !!s.auto_discovered,
    discovered_for_query: s.discovered_for_query ?? null,
    added_at: s.added_at ? String(s.added_at).slice(0, 10) : null,
    ...(s.hidden_reason ? { existing_hidden_reason: s.hidden_reason } : {}),
  }
}

async function checkGithub(entries) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'WorkflowStacks' }
  if (process.env.GITHUB_TOKEN) headers.Authorization = `token ${process.env.GITHUB_TOKEN}`
  for (const e of entries) {
    const m = String(e.github_url || '').match(/github\.com\/([^/]+)\/([^/#?]+)/i)
    if (!m) continue
    try {
      const r = await fetch(`https://api.github.com/repos/${m[1]}/${m[2].replace(/\.git$/, '')}`, { headers })
      const body = r.ok ? await r.json() : null
      e.github_now = { status: r.status, description_chars: body ? String(body.description || '').length : null }
      if (r.status === 403 || r.status === 429) break // rate limited: stop asking
    } catch (err) {
      e.github_now = { error: String(err.message || err) }
    }
  }
}

async function dryRun() {
  const { source, rows } = await loadPublished()
  const unpublish = []
  const flagged = new Set()
  for (const s of rows) {
    const reasons = junkListingReasons(s)
    // Someone already recorded why this should be hidden but it is still
    // published. Resources are excluded: those were reshelved to /learn on
    // purpose (content_type), which is where they are meant to stay.
    if (s.hidden_reason && s.content_type !== 'resource') reasons.push('marked-hidden-but-published')
    if (reasons.length) {
      unpublish.push(entry(s, reasons))
      flagged.add(s.id)
    }
  }
  unpublish.sort((a, b) => b.description_chars - a.description_chars)
  if (args['check-github'] === 'true') await checkGithub(unpublish)

  // Context, never applied: listings auto-discovered for a query that the
  // discovery gate would now reject as unfinished. The corpus is every
  // discovered_for_query in the catalog, so "performance mar" is judged
  // against "performance marketing". minCount 1: counts are not known here.
  const auto = rows.filter((s) => s.auto_discovered)
  const queryCounts = new Map()
  for (const s of auto) {
    const q = String(s.discovered_for_query || '')
    queryCounts.set(q, (queryCounts.get(q) || 0) + 1)
  }
  const { skipped } = filterDiscoveryQueries(
    [...queryCounts].map(([q, count]) => ({ q, count })),
    { minCount: 1 }
  )
  const unfinished = new Map(skipped.map((x) => [x.q, x.reason]))
  const reviewOnly = auto
    .filter((s) => !flagged.has(s.id))
    .map((s) => ({ s, why: unfinished.get(normalizeQuery(s.discovered_for_query)) }))
    .filter((x) => x.why)
    .map(({ s, why }) => ({ ...entry(s, [`unfinished-query:${why}`]), description_preview: undefined }))
    .sort((a, b) => (a.github_stars ?? 0) - (b.github_stars ?? 0))

  const lens = rows.map((s) => String(s.description || '').length).sort((a, b) => a - b)
  const pct = (p) => lens.length ? lens[Math.floor(p * (lens.length - 1))] : null
  const byReason = {}
  for (const e of unpublish) for (const r of e.reasons) byReason[r] = (byReason[r] || 0) + 1

  const report = {
    generated_at: new Date().toISOString(),
    mode: 'dry-run',
    source,
    rules: `lib/junk-listing.mjs: description > ${MAX_DESCRIPTION_CHARS} chars, page-dump markers, one-character name; plus listings with a hidden_reason that are still published tools`,
    summary: {
      published_listings_read: rows.length,
      description_chars: { p50: pct(0.5), p90: pct(0.9), p99: pct(0.99), max: lens[lens.length - 1] ?? null },
      auto_discovered: auto.length,
      unpublish: unpublish.length,
      unpublish_by_reason: byReason,
      review_only_unfinished_query: reviewOnly.length,
    },
    unpublish,
    review_only: reviewOnly,
  }

  console.log(`source: ${source}`)
  console.log(`published listings read: ${rows.length}; description p50/p99/max: ${pct(0.5)}/${pct(0.99)}/${lens[lens.length - 1]}`)
  console.log(`\nPROPOSED TO UNPUBLISH (${unpublish.length}) — nothing has been changed\n`)
  console.log(['slug', 'desc chars', 'stars', 'topics', 'reasons', 'discovered for query'].join(' | '))
  for (const e of unpublish) {
    const gh = e.github_now ? ` [github now: ${e.github_now.status} ${e.github_now.description_chars ?? ''}]` : ''
    console.log([e.slug, e.description_chars, e.github_stars, e.github_topics, e.reasons.join(','),
      e.discovered_for_query === null ? '-' : JSON.stringify(e.discovered_for_query)].join(' | ') + gh)
  }
  console.log(`\nreasons: ${JSON.stringify(byReason)}`)
  console.log(`\nREVIEW ONLY, never applied: ${reviewOnly.length} of ${auto.length} auto-discovered listings came from a query the new discovery gate rejects as unfinished.`)
  if (args.out) {
    writeFileSync(args.out, JSON.stringify(report, null, 2) + '\n')
    console.log(`\nreport: ${args.out} (review it, then: --apply=${args.out})`)
  }
}

async function apply(file) {
  const report = JSON.parse(readFileSync(file, 'utf8'))
  const list = Array.isArray(report.unpublish) ? report.unpublish : []
  if (!list.length) { console.log('nothing to apply'); return }
  const now = new Date()
  const totals = { unpublished: 0, already_unpublished: 0, missing: 0, slug_changed: 0 }
  await withDb(async (col) => {
    for (const e of list) {
      const doc = await col.findOne({ id: e.id }, { projection: { _id: 1, slug: 1, published: 1, hidden_reason: 1 } })
      let outcome
      if (!doc) outcome = 'missing'
      else if (doc.slug !== e.slug) outcome = 'slug_changed' // not what was reviewed
      else if (doc.published === false) outcome = 'already_unpublished'
      else {
        const set = { published: false, hidden_by: 'junk-listings', hidden_at: now }
        if (!doc.hidden_reason) set.hidden_reason = `junk-listing: ${(e.reasons || []).join(', ')}`
        const r = await col.updateOne({ _id: doc._id, published: { $ne: false } }, { $set: set })
        outcome = r.modifiedCount ? 'unpublished' : 'already_unpublished'
      }
      totals[outcome]++
      console.log(JSON.stringify({ slug: e.slug, id: e.id, outcome }))
    }
  })
  console.log(JSON.stringify({ summary: true, file, ...totals }))
}

const run = args.apply ? apply(args.apply) : dryRun()
run.catch((e) => {
  console.error(String((e && e.stack) || e))
  process.exit(1)
})
