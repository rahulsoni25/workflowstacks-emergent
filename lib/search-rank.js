// Ranking for /api/skills?search= (the catalog search box, the builder and the
// AI connector's search_skills).
//
// Why it exists (2026-12-30): "marketing" was cut to its root "market" and any
// text containing those letters counted as a full match, so stock-market tools
// were level with real marketing listings. Ties then fell to popularity_score,
// which ingest paths compute in different ways, so an 867-star repo came before
// a 69,000-star one. The word the visitor typed now counts for most, its root
// for little, and stars settle close calls.
//
// No imports besides search-tokens, so scripts/search-check.mjs can run it.
import { lightStem, NOISE } from './search-tokens.js'

// Words nearly every listing contains. They nudge the order but never decide
// it, unless the visitor typed nothing else.
const GENERIC = new Set([
  'skill', 'agent', 'claude', 'code', 'tool', 'mcp', 'server', 'app', 'bot', 'workflow',
  'automation', 'automate', 'automated', 'automating', 'plugin', 'model', 'llm', 'gpt', 'chatgpt', 'gemini',
])
// Other words listings use for the same thing. Scoring only, never fetching.
const ALIASES = { website: ['web', 'site'] }

const EXACT = 4, STARTS = 3, SAME_ROOT = 1.5, INSIDE = 0.5
const NAME = 3, LABEL = 2, TEXT = 1
const GENERIC_SHARE = 0.15
const STAR_WEIGHT = 2

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const singular = (w) => {
  const s = w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1')
  return s.length >= 3 ? s : w
}
// "scrape" also covers scraper, scraping and scraped. "marketing" stays whole.
const baseOf = (w) => { const b = w.replace(/e$/, ''); return b.length >= 4 ? b : w }
const rootOf = (w) => { const r = lightStem(w); return r.length >= 3 ? baseOf(r) : w }
const wordsOf = (text) => String(text || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
const squash = (text) => wordsOf(text).join('')

export function parseSearch(search) {
  const raw = Array.from(new Set(wordsOf(search).filter((w) => w.length >= 3 && !NOISE.has(w))))
  const words = raw.map((w) => {
    const word = singular(w)
    return { word, base: baseOf(word), root: rootOf(word), aliases: ALIASES[word] || [], generic: GENERIC.has(word) }
  })
  if (words.every((w) => w.generic)) for (const w of words) w.generic = false
  return { words, phrase: squash(search) }
}

const FIELDS = ['name', 'title_human', 'description', 'description_human', 'category', 'github_topics']

// The fields ranking reads. Fetch these first, then the full rows of one page.
export const RANK_PROJECTION = {
  name: 1, title_human: 1, slug: 1, category: 1, github_topics: 1,
  description: 1, description_human: 1, github_stars: 1,
}

const LABEL_FIELDS = ['name', 'title_human', 'slug', 'category', 'github_topics']

// Every listing that could match. Kept wide on purpose: ranking sorts it out.
export function matchAny({ words }) {
  return words.flatMap((w) => {
    const parts = w.base.startsWith(w.root) ? [w.root] : [w.root, w.base]
    // Three-letter words ("ads", "seo") sit inside too many others ("loads"), so
    // in running text they must start a word. In names "FastMCP" still counts.
    const inText = (p) => (p.length > 3 ? escapeRegex(p) : `(^|[^a-z0-9])${escapeRegex(p)}`)
    return parts.flatMap((p) => FIELDS.map((f) => ({ [f]: { $regex: f.startsWith('description') ? inText(p) : escapeRegex(p), $options: 'i' } })))
  })
}

// Listings whose name, category or topics carry a telling word. Fetched on
// their own, so the size limit on the wide query cannot drop them.
export function matchLabels({ words }) {
  return words.filter((w) => !w.generic).flatMap((w) =>
    LABEL_FIELDS.map((f) => ({ [f]: { $regex: escapeRegex(w.base), $options: 'i' } })))
}

function level(w, words) {
  let best = 0
  for (const t of words) {
    if (singular(t) === w.word) return EXACT
    if (t.startsWith(w.base) || w.aliases.includes(singular(t))) best = Math.max(best, STARTS)
    else if (rootOf(singular(t)) === w.root) best = Math.max(best, SAME_ROOT)
    else if (t.includes(w.root)) best = Math.max(best, INSIDE)
  }
  return best
}

export function relevance(skill, { words, phrase }) {
  const fields = [
    [NAME, wordsOf(`${skill.name || ''} ${skill.title_human || ''} ${skill.slug || ''}`)],
    [LABEL, wordsOf(skill.category)],
    [LABEL, wordsOf((skill.github_topics || []).join(' '))],
    [TEXT, wordsOf(`${skill.description || ''} ${skill.description_human || ''}`)],
  ]
  let score = 0, covered = 0, wanted = 0
  for (const w of words) {
    let best = 0
    for (const [weight, text] of fields) {
      const l = level(w, text)
      best = Math.max(best, l)
      score += l * weight * (w.generic ? GENERIC_SHARE : 1)
    }
    if (!w.generic) { wanted++; covered += Math.min(1, best / STARTS) }
  }
  // Covering every telling word beats repeating one of them.
  score *= 0.4 + 0.6 * (wanted ? covered / wanted : 1)
  // The visitor typed this listing's own name.
  if (phrase && [skill.name, skill.slug].some((n) => squash(n) === phrase)) score += 1000
  return score
}

// `rows` arrive in the requested sort order, which settles exact ties. With
// `useStars` (no explicit sort chosen) stars also weigh in.
export function rankSkills(rows, parsed, { useStars = true } = {}) {
  return rows
    .map((s, idx) => {
      const stars = useStars ? Math.log10((Number(s.github_stars) || 0) + 1) * STAR_WEIGHT : 0
      return { s, idx, score: relevance(s, parsed) + stars }
    })
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .map((x) => x.s)
}
