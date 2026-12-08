// Shared query tokenizer for catalog search. Extracted from
// app/api/search-skills/route.js so the plain /api/skills?search= path (the
// marketplace search box, the MCP connector's search_skills, the builder)
// stops treating a whole multi-word query as ONE substring regex over
// name/description only — which returned zero results for "scrape websites"
// while "scraper" found Crawl4ai. Noise words are dropped, tokens are lightly
// stemmed so "transcribe/transcribed/transcription" share a root.
const NOISE = new Set([
  'the','a','an','my','your','our','for','of','to','from','with','in','on','at',
  'is','are','be','can','do','i','we','you','it','that','this','and','or','but',
  'how','what','when','where','want','need','please','help','make','build','create',
  'use','using','about','some','any','find','show','give','let','tell','best','top','good',
])

export function lightStem(t) {
  return t
    .replace(/(ization|isation|ations|ation)$/i, 'ate')
    .replace(/(ribed|ribing|ription)$/i, 'ribe')
    .replace(/(ies)$/i, 'y')
    .replace(/(ing|ed|es|s)$/i, '')
}

export function tokenize(q) {
  return Array.from(new Set(
    String(q || '')
      .toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
      .filter((t) => t.length >= 3 && !NOISE.has(t))
      .map(lightStem).filter((t) => t.length >= 3)
  ))
}

// ---------------------------------------------------------------------------
// Exact identifier matching.
//
// A listing is known by three spellings of one identifier: the slug
// ("lemo-opuscar"), the GitHub repo name ("openai_tts") and the human title
// ("Lemo Opuscar"). People and agents type any of them, sometimes with the
// words run together. tokenize() splits a hyphenated slug into its words and
// each word then matches by substring, so a query that IS a slug ranked no
// higher than any listing that happened to mention the same words — or
// fewer: "openai-tts" tokenizes to just ["openai"] ("tts" stems to "tt",
// under the 3-character minimum), and on 2026-12-08 that query returned
// openai-tts 4th, behind three listings that merely mention OpenAI. The
// helpers below compare the letters with every separator removed, so all
// spellings of one identifier are equal, and rankSearchMatches() puts such a
// match first.
// ---------------------------------------------------------------------------

// Normalised forms of a query, or null when it cannot be an identifier: under
// 3 letters/digits, or over 64 (the slug cap in lib/claude-skill.js).
export function queryForms(q) {
  const raw = String(q || '').trim().toLowerCase()
  const joined = raw.replace(/[^a-z0-9]+/g, '')
  if (joined.length < 3 || joined.length > 64) return null
  const slug = raw.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return { raw, slug, joined }
}

// Regex source matching every spelling of the identifier: its letters in
// order, with any run of non-alphanumerics (hyphen, underscore, space, dot,
// emoji) allowed between, before or after them, anchored at both ends. Valid
// for a JS RegExp and for Mongo $regex, both with the 'i' option. Every
// literal is [a-z0-9] so nothing needs escaping, and each separator class
// excludes the literal that follows it, so the pattern cannot backtrack badly.
export function identifierPattern(forms) {
  const sep = '[^a-zA-Z0-9]*'
  return `^${sep}${forms.joined.split('').join(sep)}${sep}$`
}

function identifierRegex(forms) {
  return new RegExp(identifierPattern(forms), 'i')
}

function matchesIdentifier(doc, re) {
  return [doc.slug, doc.name, doc.title_human].some((v) => typeof v === 'string' && re.test(v))
}

// True when the query is this listing's slug, name or title, in any spelling.
export function isExactMatch(doc, forms) {
  if (!doc || !forms) return false
  return matchesIdentifier(doc, identifierRegex(forms))
}

// Mongo $or clauses for the same test. Callers fetch exact matches with these
// on their own, so an exact match can never fall outside the window of
// candidates the token query returns: that window is sorted by stars or
// trending, and an exact match with few stars among hundreds of partial
// matches would otherwise be cut before ranking.
export function exactMatchFilter(forms) {
  const re = { $regex: identifierPattern(forms), $options: 'i' }
  return [{ slug: re }, { name: re }, { title_human: re }]
}

// Rank candidates for a query. Exact identifier matches first; then by how
// many distinct tokens each listing matches, name/title/slug counting most
// (the OR-across-tokens query buys recall, but sorting the matches by stars
// alone let one common token, "automation", drown the one that carried the
// intent, "n8n"); then the caller's order (its sort, e.g. trending), so ties
// keep the popular listing on top. Moved here from the /api/skills handler so
// it can be tested without Mongo.
export function rankSearchMatches(candidates, { tokens = [], forms = null } = {}) {
  const re = forms ? identifierRegex(forms) : null
  const scored = candidates.map((s, idx) => {
    const strong = `${s.name || ''} ${s.title_human || ''} ${s.slug || ''}`.toLowerCase()
    const topics = Array.isArray(s.github_topics) ? s.github_topics.join(' ') : ''
    const mid = `${s.category || ''} ${topics}`.toLowerCase()
    const weak = `${s.description || ''} ${s.description_human || ''}`.toLowerCase()
    let matched = 0, weight = 0
    for (const t of tokens) {
      const inStrong = strong.includes(t), inMid = mid.includes(t), inWeak = weak.includes(t)
      if (inStrong || inMid || inWeak) matched++
      weight += inStrong ? 3 : inMid ? 2 : inWeak ? 1 : 0
    }
    const exact = re && matchesIdentifier(s, re) ? 1 : 0
    return { s, exact, matched, weight, idx }
  })
  scored.sort((a, b) => b.exact - a.exact || b.matched - a.matched || b.weight - a.weight || a.idx - b.idx)
  return scored.map((x) => x.s)
}
