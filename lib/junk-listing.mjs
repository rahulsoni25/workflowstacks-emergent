// Junk-listing rules: one definition shared by every ingest path
// (app/api/[[...path]]/route.js, app/api/cron/refresh-skills) and the cleanup
// script (scripts/junk-listings.mjs). An .mjs file so the script can import it
// under plain Node, the same arrangement as lib/safe-install.mjs.
//
// Why these exist. A live read of /api/skills on 2026-12-07 found 19 published
// listings whose `description` ran 2,481 to 194,713 characters: a raw GitHub
// HTML page, an IPTV M3U playlist full of IP addresses, gist page dumps, pasted
// papers and course notes. All 19 were auto-discovered from the search box.
// No job ever wrote README text into `description`: on 18 of them
// `readme_preview` is byte-identical to `description`, and the /search insert
// (removed 2026-12) set both from `repo.description` in the same statement;
// funnlp came in through /auto-discover-from-searches, which also stores
// `repo.description`.
// The text arrived as the repo's description in GitHub's search response and
// was stored as-is. A huge description also matches almost any
// `in:description` search, which is why these repos answered queries like
// "performance Mar" and "meeting sc".
//
// The same read put real descriptions at 97 characters at p50 and 356 at p99
// (2,515 published listings), so 1,000 leaves a wide margin.

export const MAX_DESCRIPTION_CHARS = 1000

// Text that only appears when a whole web page or file was pasted somewhere.
// The `<` is optional on DOCTYPE because the stored `a` listing begins
// "!DOCTYPE html>": the bracket was already gone when it reached us.
const PAGE_DUMP_MARKERS = [
  ['doctype', /<?!DOCTYPE\s+html/i],
  ['html-tag', /<html[\s>]/i],
  ['m3u-playlist', /#EXTM3U|#EXTINF/],
  ['skip-to-content', /\bSkip to content\b/i],
]

// Reasons a repo (GitHub API object) or a stored listing must not be listed.
// Empty array = fine. Reads `description` and `name` only.
export function junkListingReasons(repo) {
  const reasons = []
  const desc = String(repo?.description || '')
  if (desc.length > MAX_DESCRIPTION_CHARS) reasons.push('long-description')
  for (const [label, re] of PAGE_DUMP_MARKERS) {
    if (re.test(desc)) reasons.push(`page-dump:${label}`)
  }
  // A one-character name says nothing about the tool and becomes a one-letter
  // slug (/skills/a). Counted in code points so one emoji counts as one.
  if ([...String(repo?.name || '').trim()].length === 1) reasons.push('single-char-name')
  return reasons
}

// ---------------------------------------------------------------------------
// Half-typed search queries
//
// Until 2026-09-03 the homepage called /api/search 350 ms after the visitor
// stopped typing, so every pause mid-word was logged as a query: the catalog
// holds listings discovered for "performance M", "performance Ma",
// "performance Mar", "performance Mark" and "performance Marketing". Those
// logged fragments are what /auto-discover-from-searches replays.
// ---------------------------------------------------------------------------

// Complete words that are legitimately under 3 characters.
const SHORT_WORDS = new Set([
  'ai', 'ml', 'ui', 'ux', 'js', 'ts', 'go', 'db', 'qa', 'os', 'cv', 'ar', 'vr', 'ci', 'cd', 'qr',
])

export function normalizeQuery(q) {
  return String(q || '').trim().toLowerCase().replace(/\s+/g, ' ')
}

// Why a single query looks unfinished, or null. Version-like words with a
// digit ("kimi k2", "gpt 5", "3d") are complete; "kimi k" and "obs s" are not.
export function halfTypedReason(q) {
  const n = normalizeQuery(q)
  if (n.length < 3) return 'too-short'
  const last = n.split(' ').pop()
  if (last.length < 3 && !/\d/.test(last) && !SHORT_WORDS.has(last)) return 'short-final-word'
  return null
}

// Filters aggregated search_queries rows ({ q, count }) down to the ones worth
// a GitHub discovery call. A query is dropped when it looks unfinished, when
// another logged query starts with it (the visitor kept typing: "proposal b"
// next to "proposal build"), or when it was searched fewer than `minCount`
// times in the window. Returns { kept, skipped: [{ q, count, reason }] }.
export function filterDiscoveryQueries(rows, { minCount = 2 } = {}) {
  const merged = new Map()
  for (const r of rows || []) {
    const q = normalizeQuery(r.q)
    if (!q) continue
    merged.set(q, (merged.get(q) || 0) + (Number(r.count) || 0))
  }
  // In sorted order every string that starts with q follows q directly, so
  // one look at the next entry answers "is q a prefix of a longer query".
  const sorted = [...merged.keys()].sort()
  const isPrefix = new Set()
  for (let i = 0; i < sorted.length - 1; i++) {
    if (sorted[i + 1].startsWith(sorted[i])) isPrefix.add(sorted[i])
  }
  const kept = []
  const skipped = []
  for (const [q, count] of merged) {
    const reason = halfTypedReason(q)
      || (isPrefix.has(q) ? 'prefix-of-longer-query' : null)
      || (count < minCount ? 'too-few-searches' : null)
    if (reason) skipped.push({ q, count, reason })
    else kept.push({ q, count })
  }
  kept.sort((a, b) => b.count - a.count || a.q.localeCompare(b.q))
  return { kept, skipped }
}
