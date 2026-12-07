// node --test tests/   (no dependencies; Node 20+)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  stem, parseQuery, rankSkills, searchCatalog, candidateFilter, candidatePipeline,
  searchProjection, SEARCH_PROJECTION, CATALOG_FIELDS, EXPLAINER_FIELDS,
} from '../lib/catalog-search.js'

// In-memory stand-in for the MongoDB candidate query: same $or of $regex
// clauses (dotted paths reach into nested fields, as in MongoDB), evaluated
// with JS RegExp (the patterns are PCRE/JS-compatible).
function fetcherFor(docs) {
  return async (parsed) => {
    const f = candidateFilter(parsed)
    if (!f) return docs
    return docs.filter((d) =>
      f.$or.some((clause) => {
        const [field, { $regex, $options }] = Object.entries(clause)[0]
        const re = new RegExp($regex, $options)
        const v = field.split('.').reduce((o, k) => (o == null ? undefined : o[k]), d)
        return Array.isArray(v) ? v.some((x) => re.test(x)) : typeof v === 'string' && re.test(v)
      })
    )
  }
}

const doc = (slug, extra = {}) => ({ _id: slug, slug, name: slug, description: '', github_stars: 100, ...extra })
const slugs = (r) => r.results.map((d) => d.slug)

test('stem folds word forms onto one root', () => {
  for (const w of ['transcribe', 'transcribes', 'transcription', 'transcript']) assert.equal(stem(w), 'transcri', w)
  for (const w of ['automate', 'automated', 'automation', 'automating']) assert.equal(stem(w), 'automat', w)
  for (const w of ['scrape', 'scraper', 'scraping']) assert.equal(stem(w), 'scrap', w)
  assert.equal(stem('visualization'), 'visualiz')
  assert.equal(stem('notes'), 'note')
  assert.equal(stem('business'), 'business')
  for (const w of ['ads', 'aws', 'css', 'mcp']) assert.equal(stem(w), w)
})

test('parseQuery drops filler words from natural-language queries', () => {
  const p = parseQuery('I want a tool that transcribes my zoom meetings and summarizes them')
  assert.deepEqual(p.tokens.map((t) => t.root), ['transcri', 'zoom', 'meeting', 'summariz'])
})

test('parseQuery reads a GitHub URL or owner/repo as a repo, not as "github"/"com" words', () => {
  for (const q of ['https://github.com/unclecode/crawl4ai', 'github.com/unclecode/crawl4ai/tree/main', 'unclecode/crawl4ai']) {
    const p = parseQuery(q)
    assert.deepEqual(p.repo, { owner: 'unclecode', name: 'crawl4ai' }, q)
    assert.deepEqual(p.tokens.map((t) => t.text), ['unclecode', 'crawl4ai'], q)
  }
})

test('two-letter words are kept but only match as whole words', () => {
  const docs = [doc('chat-ui', { description: 'A chat UI kit' }), doc('builder', { description: 'Build and guide quick apps' })]
  assert.deepEqual(slugs(rankSkills(docs, parseQuery('ui'))), ['chat-ui'])
})

test('a huge description dump cannot match words far past its start', () => {
  const dump = 'x '.repeat(5000) + 'gmail voice instagram resume'
  const docs = [doc('junk', { description: dump }), doc('gmail-processor', { description: 'Process Gmail messages' })]
  assert.deepEqual(slugs(rankSkills(docs, parseQuery('gmail'))), ['gmail-processor'])
})

test('a rare word decides relevance; listings matching only a common word drop out', async () => {
  const docs = [
    ...Array.from({ length: 40 }, (_, i) => doc(`automation-${i}`, { description: 'Automate your workflow', github_stars: 50000 })),
    doc('gmail-processor', { description: 'Process Gmail messages and attachments', github_stars: 500 }),
    doc('inbox-zero', { description: 'Get your Gmail inbox to zero', github_stars: 300 }),
  ]
  const r = await searchCatalog('automate my gmail inbox', fetcherFor(docs), { catalogSize: 500 })
  assert.deepEqual(slugs(r), ['inbox-zero', 'gmail-processor'])
})

// Shaped like the live catalog (Dec 2026): "clone" in 4 listings, none about
// voice; "voice" in 65. Plain IDF put the clone apps first.
test('"voice cloning": voice tools outrank "X clone" apps when no listing has both words', async () => {
  const docs = [
    doc('opusclip-clone', {
      name: 'OpusClip-Clone',
      title_human: 'OpusClip-Clone: Rapid AI-Powered Video Summaries',
      description_human: 'Create short, shareable clips from long videos.',
      github_stars: 31,
    }),
    doc('video-meeting', { github_topics: ['webrtc', 'zoom-clone'], description: 'Google Meet / Zoom clone in a few lines of code', github_stars: 629 }),
    doc('local-voice-ai', { title_human: 'local-voice-ai: Real-time Voice Interaction', category: 'voice-ai', description: 'Local voice AI with STT and TTS', github_stars: 740 }),
    doc('speech', { title_human: 'Speech: AI-Powered Voice Apps', category: 'voice-ai', description_human: 'Add speech recognition to your product', github_stars: 18821 }),
    ...Array.from({ length: 60 }, (_, i) => doc(`agent-${i}`, { github_topics: ['voice'], description: 'Agent framework', github_stars: 1000 })),
  ]
  const r = await searchCatalog('voice cloning', fetcherFor(docs), { catalogSize: 2515 })
  assert.equal(r.partial, true)
  assert.deepEqual(slugs(r).slice(0, 2), ['local-voice-ai', 'speech'])
  // Reordered, not dropped: both clone apps are still results.
  assert.ok(slugs(r).includes('opusclip-clone') && slugs(r).includes('video-meeting'))
})

test('a word only in the name counts half when the listing describes itself without it', () => {
  const docs = [
    // "Clone" is in the name and the name part of the title; the description is about clips.
    doc('opusclip-clone', {
      name: 'OpusClip-Clone',
      title_human: 'OpusClip-Clone: Rapid Video Summaries',
      description_human: 'Create short clips from long videos',
      github_stars: 5000,
    }),
    // The title's tagline counts as a description.
    doc('site-copier', { title_human: 'site-copier: Clone Any Website', description_human: 'Static HTML from any URL', github_stars: 50 }),
  ]
  assert.deepEqual(slugs(rankSkills(docs, parseQuery('clone'))), ['site-copier', 'opusclip-clone'])
})

test('a listing with only labels (no description) keeps its name hits', () => {
  const docs = [
    doc('instagramautomation', { name: 'InstagramAutomation', category: 'automation', github_stars: 10 }),
    doc('poster', { description_human: 'Schedule posts to Instagram', github_stars: 1000 }),
  ]
  assert.deepEqual(slugs(rankSkills(docs, parseQuery('instagram'))), ['instagramautomation', 'poster'])
})

test('capping rarity reorders matches but never adds listings that only match a less specific word', async () => {
  const docs = [
    doc('labeler', { description: 'Gmail labels for email marketing' }),
    doc('inbox-cleaner', { description: 'Gmail inbox cleaner' }),
    ...Array.from({ length: 59 }, (_, i) => doc(`analytics-${i}`, { description: 'Marketing analytics' })),
  ]
  // With the capped weight as coverage, the 59 marketing-only listings would pass the cut.
  const r = await searchCatalog('gmail marketing', fetcherFor(docs), { catalogSize: 1000 })
  assert.deepEqual(slugs(r), ['labeler', 'inbox-cleaner'])
})

test('word-start matching: "art" does not hit "start" or "smart" in prose', () => {
  const docs = [doc('launcher', { description: 'Start fast with smart defaults' }), doc('pixel', { description: 'AI art generator' })]
  assert.deepEqual(slugs(rankSkills(docs, parseQuery('art'))), ['pixel'])
})

test('a name hit inside a word counts half ("seo" in "paseo")', () => {
  const docs = [doc('paseo', { github_stars: 50000 }), doc('claude-seo', { github_stars: 500 })]
  assert.deepEqual(slugs(rankSkills(docs, parseQuery('seo'))), ['claude-seo', 'paseo'])
})

test('exact repo, then exact name, then owner rank first', () => {
  const docs = [
    doc('playwright-mcp', { github_stars: 90000, description: 'Browser automation with browser use' }),
    doc('browser-use', { github_stars: 100, github_url: 'https://github.com/browser-use/browser-use' }),
    doc('crawl4ai', { creator: 'unclecode', github_url: 'https://github.com/unclecode/crawl4ai' }),
    doc('crawl4ai-mcp', { github_stars: 90000, description: 'MCP server for crawl4ai' }),
  ]
  assert.equal(slugs(rankSkills(docs, parseQuery('browser use')))[0], 'browser-use')
  assert.equal(slugs(rankSkills(docs, parseQuery('https://github.com/unclecode/crawl4ai')))[0], 'crawl4ai')
  assert.deepEqual(slugs(rankSkills(docs, parseQuery('unclecode'))), ['crawl4ai'])
})

test('one-edit typo tolerance when a word matches nothing', async () => {
  const docs = [doc('instagram-skills', { description: 'Grow on Instagram' }), doc('seo-kit')]
  const r = await searchCatalog('instgram', fetcherFor(docs))
  assert.equal(r.fuzzy, true)
  assert.deepEqual(slugs(r), ['instagram-skills'])
})

test('a word nothing mentions is reported, not silently fuzzed', async () => {
  const docs = [doc('score-board', { description: 'Live scores dashboard' })]
  const r = await searchCatalog('cricket scores', fetcherFor(docs))
  assert.equal(r.fuzzy, false)
  assert.equal(r.partial, true)
  assert.deepEqual(r.unmatched, ['cricket'])
  assert.deepEqual(slugs(r), ['score-board'])
})

test('explicit sort keeps the caller order among equally-matching results', () => {
  const docs = [doc('pdf-b', { github_stars: 9 }), doc('pdf-a', { github_stars: 99999 })] // caller order: b then a
  assert.deepEqual(slugs(rankSkills(docs, parseQuery('pdf'), { sortMode: 'newest' })), ['pdf-b', 'pdf-a'])
})

// ---- Per-caller field lists (/api/search-skills adds EXPLAINER_FIELDS) ----

const WITH_EXPLAINER = [...CATALOG_FIELDS, ...EXPLAINER_FIELDS]
const filterPaths = (parsed) => candidateFilter(parsed).$or.map((c) => Object.keys(c)[0])

test('default fields: the filter, projection and parsed query are what /api/skills always used', () => {
  const p = parseQuery('gmail')
  assert.equal(p.fields, CATALOG_FIELDS)
  assert.deepEqual(filterPaths(p), ['name', 'slug', 'title_human', 'creator', 'github_topics', 'category', 'description_human', 'description'])
  assert.deepEqual(
    Object.keys(SEARCH_PROJECTION).sort(),
    ['category', 'creator', 'description', 'description_human', 'github_stars', 'github_topics', 'github_url', 'name', 'slug', 'title_human']
  )
  assert.deepEqual(SEARCH_PROJECTION.description.$cond[1], { $substrCP: ['$description', 0, 400] })
})

test('extra fields join the candidate filter, the projection and the scoring', async () => {
  const p = parseQuery('invoices', { fields: WITH_EXPLAINER })
  const paths = filterPaths(p)
  const proj = candidatePipeline({ published: true }, p, []).at(-1).$project
  for (const f of EXPLAINER_FIELDS) {
    assert.ok(paths.includes(f.path), f.path)
    assert.equal(proj[f.path], 1, f.path)
  }
  // The job is only described in the explainer: found with the extra fields, not without.
  const docs = [doc('ledger', { description: 'Accounting for small teams', explainer: { use_case_example: 'A freelancer sends invoices every Friday.' } })]
  assert.deepEqual(slugs(await searchCatalog('invoices', fetcherFor(docs))), [])
  assert.deepEqual(slugs(await searchCatalog('invoices', fetcherFor(docs), { fields: WITH_EXPLAINER })), ['ledger'])
})

test('maxChars cuts a nested field in the projection and in scoring', () => {
  const fields = [...CATALOG_FIELDS, { path: 'explainer.what_it_is', weight: 1, match: 'word', maxChars: 20 }]
  assert.deepEqual(searchProjection(fields)['explainer.what_it_is'].$cond[1], { $substrCP: ['$explainer.what_it_is', 0, 20] })
  const docs = [
    doc('late', { explainer: { what_it_is: 'A long preamble first, then Gmail' } }),
    doc('early', { explainer: { what_it_is: 'Gmail helper' } }),
  ]
  assert.deepEqual(slugs(rankSkills(docs, parseQuery('gmail', { fields }))), ['early'])
})

test('explainer words fill in the rest of a job-to-be-done query', async () => {
  const docs = [
    doc('price-predictor', { github_stars: 20000, description_human: 'Predict stock prices with a GAN' }),
    doc('web-scraper', {
      description_human: 'Scrape any website into clean data',
      explainer: { use_case_example: 'A shop owner scrapes competitor product prices every morning.' },
    }),
  ]
  const fetch = fetcherFor(docs)
  assert.equal(slugs(await searchCatalog('scrape product prices', fetch))[0], 'price-predictor')
  assert.equal(slugs(await searchCatalog('scrape product prices', fetch, { fields: WITH_EXPLAINER }))[0], 'web-scraper')
})

test('an incidental explainer mention never outranks the same words in the curated description', async () => {
  // Explainers describe setup steps too: "clone the repository" is not voice cloning.
  const docs = [
    doc('hr-suite', {
      github_stars: 90000,
      description_human: 'HR platform for small teams',
      explainer: { use_case_example: 'First, clone the repository, then set up a voice channel for interviews.' },
    }),
    doc('speech-kit', { description_human: 'Voice cloning and text to speech' }),
  ]
  assert.deepEqual(slugs(await searchCatalog('voice cloning', fetcherFor(docs), { fields: WITH_EXPLAINER })), ['speech-kit', 'hr-suite'])
})

test('scores come back aligned with the results, best first', () => {
  const docs = [
    doc('merge-tool', { description: 'Merge PDF files' }),
    doc('pdf-merge', { github_stars: 10 }),
    doc('notes', { description: 'Take notes' }),
  ]
  const r = rankSkills(docs, parseQuery('merge pdf'))
  assert.deepEqual(slugs(r), ['pdf-merge', 'merge-tool'])
  assert.equal(r.scores.length, r.results.length)
  assert.ok(r.scores[0] > r.scores[1] && r.scores[1] > 0)
})

test('searchCatalog returns the parsed query it ranked with (typo-tolerant when fuzzy)', async () => {
  const docs = [doc('instagram-skills', { description: 'Grow on Instagram' })]
  const r = await searchCatalog('instgram', fetcherFor(docs), { fields: WITH_EXPLAINER })
  assert.equal(r.fuzzy, true)
  assert.equal(r.parsed.fields, WITH_EXPLAINER)
  assert.equal(r.parsed.tokens[0].text, 'instgram')
  assert.ok(r.parsed.tokens[0].wordRe.test('Instagram'))
})
