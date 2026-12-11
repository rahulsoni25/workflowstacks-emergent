// Use-case search — "find me a skill for [job to be done]". Serves the homepage
// match card (app/HomeClient.js) and the builder's use-case box
// (app/builder/page.js).
//
// Ranked by lib/catalog-search.js, the engine behind /api/skills?search= (the
// /skills box and the MCP search_skills tool): words are stemmed and matched
// at a word start ("art" no longer hits "start"), weighted by how rare they
// are, and every match is scored rather than an arbitrary first 150.
// Descriptions count only in their first 400 characters, so the few listings
// whose description is a page dump can't match every query.
//
// This route also scores the generated explainer fields (use_case_example,
// what_you_can_make, how_it_helps, what_it_is), which describe the job a
// listing does in plain words, and returns a snippet from them showing WHY
// each result matched.

import { MongoClient } from 'mongodb'
import { TOOLS_ONLY } from '../../../lib/catalog-gates'
import { CATALOG_FIELDS, EXPLAINER_FIELDS, candidatePipeline, parseQuery, searchCatalog } from '../../../lib/catalog-search'

const client = new MongoClient(process.env.MONGO_URL)
let db

async function connectDB() {
  if (!db) {
    await client.connect()
    db = client.db(process.env.DB_NAME || 'workflowstacks')
  }
  return db
}

// The explainer fields count like the raw description; see EXPLAINER_FIELDS
// in lib/catalog-search.js for why they aren't weighted higher.
const SEARCH_FIELDS = [...CATALOG_FIELDS, ...EXPLAINER_FIELDS]

// Candidates in /api/skills' default (trending) order, so the candidate cap
// in candidatePipeline keeps the most popular matches.
const ORDER_STAGES = [{ $sort: { popularity_score: -1, github_stars: -1 } }]

const PROJECTION = {
  id: 1, slug: 1, name: 1, title_human: 1, description: 1, description_human: 1,
  category: 1, creator: 1, owner: 1, language: 1, github_stars: 1, github_forks: 1, github_url: 1,
  github_topics: 1, explainer: 1, hidden: 1,
  // Shown on the homepage match card: health score, real install clicks, price.
  rewrite_score: 1, installs: 1, is_premium: 1, price: 1,
}

const SNIPPET_FIELDS = ['use_case_example', 'what_you_can_make', 'how_it_helps', 'what_it_is']

// Pick the best matched snippet to show the user WHY this hit: the first
// explainer field (in SNIPPET_FIELDS order) where a query word starts a word,
// matched with the same stemmed patterns the ranking used, with a short
// excerpt around it.
function buildSnippet(skill, tokens) {
  const ex = skill.explainer
  if (!ex) return null
  for (const field of SNIPPET_FIELDS) {
    const text = ex[field]
    if (typeof text !== 'string' || !text) continue
    for (const t of tokens) {
      const m = t.wordRe.exec(text)
      if (m) {
        const start = Math.max(0, m.index - 60)
        const end = Math.min(text.length, m.index + 140)
        return { field, snippet: (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '') }
      }
    }
  }
  // Fallback: first 160 chars of use_case_example or what_you_can_make
  const field = typeof ex.use_case_example === 'string' && ex.use_case_example ? 'use_case_example' : 'what_you_can_make'
  const fallback = ex[field]
  return typeof fallback === 'string' && fallback
    ? { field, snippet: fallback.slice(0, 160) + (fallback.length > 160 ? '…' : '') }
    : null
}

export async function POST(request) {
  let body = {}
  try { body = await request.json() } catch {}
  const query = (body.query || '').toString().trim()
  const requested = parseInt(body.limit, 10)
  const limit = Number.isFinite(requested) ? Math.min(Math.max(requested, 1), 30) : 12

  if (!query) {
    return Response.json({ query: '', results: [], total: 0, message: 'Empty query' })
  }
  const probe = parseQuery(query)
  if (!probe.tokens.length && !probe.repo) {
    return Response.json({ query, results: [], total: 0, message: 'Query too generic — add more specific words' })
  }

  const baseQuery = { hidden: { $ne: true }, published: { $ne: false }, ...TOOLS_ONLY }
  let found
  let pageDocs
  try {
    const col = (await connectDB()).collection('skills')
    found = await searchCatalog(
      query,
      (parsed) => col.aggregate(candidatePipeline(baseQuery, parsed, ORDER_STAGES)).toArray(),
      { fields: SEARCH_FIELDS, catalogSize: col.countDocuments(baseQuery).catch(() => 0) }
    )
    const ids = found.results.slice(0, limit).map((d) => d._id)
    pageDocs = ids.length ? await col.find({ _id: { $in: ids } }, { projection: PROJECTION }).toArray() : []
  } catch (e) {
    return Response.json({ query, results: [], error: e.message }, { status: 500 })
  }

  const byId = new Map(pageDocs.map((d) => [String(d._id), d]))
  const tokens = found.parsed.tokens
  const results = []
  found.results.slice(0, limit).forEach((d, i) => {
    const doc = byId.get(String(d._id))
    if (!doc) return
    results.push({ ...doc, score: Number(found.scores[i].toFixed(3)), matched: buildSnippet(doc, tokens) })
  })

  return Response.json({
    query,
    // The query words as typed, minus any nothing in the catalog matched (the
    // homepage shows them as 'matched "…"').
    tokens: tokens.filter((t) => !found.unmatched.includes(t.text)).map((t) => t.text),
    total: results.length,
    results,
    // Same flags as /api/skills: partial = no listing contains every word;
    // fuzzy = a misspelled word was matched with one-edit tolerance.
    match: { partial: found.partial, fuzzy: found.fuzzy, unmatched: found.unmatched },
  })
}

// GET: tiny health check + sample queries the UI can prefill
export async function GET() {
  return Response.json({
    ok: true,
    sample_queries: [
      'transcribe meetings',
      'build a chatbot for my docs',
      'send personalized cold emails',
      'generate images from text',
      'automate social media posting',
      'analyze a spreadsheet with AI',
      'turn a PDF into structured data',
      'run AI agents locally without API costs',
    ],
  })
}
