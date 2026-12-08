// Unit tests for lib/search-tokens.js — run with `npm test` (node --test).
//
// Fixtures are trimmed from live catalog documents of 2026-12-08, the day the
// MCP's search_skills("lemo-opuscar") returned talivia, xxx and openai-tts
// and not lemo-opuscar. The token "lemo" matched by substring (the topic
// "lemonsqueezy", "Lemonfox", a movie title inside an IPTV playlist), the
// listing whose slug IS the query was unpublished, and nothing in the
// ranking preferred an exact identifier anyway.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  tokenize, queryForms, identifierPattern, isExactMatch, exactMatchFilter, rankSearchMatches,
} from '../lib/search-tokens.js'

const lemo = {
  _id: '1', slug: 'lemo-opuscar', name: 'lemo-opuscar', title_human: 'Lemo Opuscar', category: 'claude-skill',
  github_stars: 18978, github_topics: ['claude-code-skill', 'ai-short-film'],
  description: 'Claude Code skill for short films with no video model: 51 film styles, each a style prompt plus a demo film (incl. OPUSCAR 98). By Lemomo. · Opus5.5 x 51 种影片风格',
}
const talivia = {
  _id: '2', slug: 'talivia', name: 'talivia', title_human: 'talivia: Self-hosted analytics that tie every click to revenue',
  category: 'saas-starter', github_stars: 2085, github_topics: ['analytics', 'lemonsqueezy', 'stripe'],
  description: 'Web analytics, session replay and revenue attribution with native payment integrations.',
}
const openaiTts = {
  _id: '3', slug: 'openai-tts', name: 'openai_tts', title_human: 'Openai Tts', category: 'devtools', github_stars: 228,
  github_topics: ['home-assistant', 'text-to-speech'],
  description: 'Text-to-speech for Home Assistant from OpenAI, Mistral, Groq, Lemonfox, Kokoro, Chatterbox or any server that implements the OpenAI speech API.',
}
// Outranked openai-tts for the query "openai-tts" live: same single token
// "openai" in its title, and a higher trending score.
const aiCodeReviewer = {
  _id: '4', slug: 'ai-code-reviewer', name: 'ai-code-reviewer', title_human: 'ai-code-reviewer: Faster GitLab MR reviews with OpenAI',
  category: 'ai-agent', github_stars: 90, github_topics: [],
  description: '一个利用 openai api 对 gitlab 提交的 merge request 进行 code review 的小工具',
}

test('tokenize splits a hyphenated slug into its stemmed words, and can lose one', () => {
  assert.deepEqual(tokenize('lemo-opuscar'), ['lemo', 'opuscar'])
  // "tts" stems to "tt" and falls under the 3-character minimum, so the
  // token query for "openai-tts" is the same as for "openai". This is why
  // identifier matching cannot be left to the tokens.
  assert.deepEqual(tokenize('openai-tts'), ['openai'])
  assert.deepEqual(tokenize('scrape websites'), ['scrape', 'websit'])
})

test('queryForms treats hyphenated, spaced, underscored, cased and joined spellings as one identifier', () => {
  for (const q of ['lemo-opuscar', 'Lemo Opuscar', 'lemo_opuscar', 'LemoOpuscar', 'lemoopuscar', ' lemo-opuscar. ']) {
    assert.equal(queryForms(q).joined, 'lemoopuscar', q)
  }
  assert.equal(queryForms('Lemo Opuscar').slug, 'lemo-opuscar')
  assert.equal(queryForms('ai'), null, 'two letters cannot be an identifier')
  assert.equal(queryForms(''), null)
  assert.equal(queryForms('x'.repeat(65)), null, 'longer than any slug')
  assert.equal(queryForms(null), null)
})

test('identifierPattern matches every spelling of the identifier and nothing longer', () => {
  const re = new RegExp(identifierPattern(queryForms('lemo-opuscar')), 'i')
  for (const s of ['lemo-opuscar', 'Lemo Opuscar', 'lemo_opuscar', 'lemoopuscar', 'LemoOpuscar', ' lemo-opuscar.', 'Lemo · Opuscar 🎬']) {
    assert.ok(re.test(s), `should match ${JSON.stringify(s)}`)
  }
  for (const s of ['lemo-opuscar-pro', 'lemo', 'opuscar', 'lemo-opuscar2', 'xlemo-opuscar']) {
    assert.ok(!re.test(s), `should not match ${JSON.stringify(s)}`)
  }
})

test('isExactMatch reads slug, name and title_human', () => {
  assert.ok(isExactMatch(lemo, queryForms('lemoopuscar')))
  assert.ok(isExactMatch({ name: 'openai_tts' }, queryForms('openai-tts')), 'GitHub name with underscore')
  assert.ok(isExactMatch({ title_human: 'Lemo Opuscar' }, queryForms('lemo-opuscar')), 'human title')
  assert.ok(!isExactMatch(talivia, queryForms('lemo-opuscar')))
  assert.ok(!isExactMatch({ slug: 'lemo-opuscar-pro' }, queryForms('lemo-opuscar')))
  assert.ok(!isExactMatch(null, queryForms('lemo-opuscar')))
  assert.ok(!isExactMatch(lemo, null))
})

test('exactMatchFilter is a case-insensitive Mongo $or over slug, name and title_human', () => {
  const forms = queryForms('Lemo Opuscar')
  const or = exactMatchFilter(forms)
  assert.deepEqual(or.map((c) => Object.keys(c)[0]), ['slug', 'name', 'title_human'])
  for (const clause of or) {
    const [{ $regex, $options }] = Object.values(clause)
    assert.equal($regex, identifierPattern(forms))
    assert.equal($options, 'i')
  }
})

test('rankSearchMatches puts the listing whose slug is the query first, ahead of starrier partial matches', () => {
  // Trending order, as the Mongo sort returns it: lemo-opuscar last.
  const pool = [talivia, openaiTts, aiCodeReviewer, lemo]
  for (const q of ['lemo-opuscar', 'Lemo Opuscar', 'lemoopuscar']) {
    const ranked = rankSearchMatches(pool, { tokens: tokenize(q), forms: queryForms(q) })
    assert.equal(ranked[0].slug, 'lemo-opuscar', `query ${JSON.stringify(q)}`)
  }
})

test('rankSearchMatches: "openai-tts" outranks listings that merely mention OpenAI', () => {
  // Live on 2026-12-08 openai-tts came 4th for its own slug: the only token
  // is "openai", which the other listings match too, so the trending sort
  // decided. With forms, the exact identifier wins regardless of token ties.
  const pool = [aiCodeReviewer, talivia, openaiTts]
  const tokens = tokenize('openai-tts')
  assert.deepEqual(tokens, ['openai'])
  assert.equal(rankSearchMatches(pool, { tokens }).indexOf(openaiTts) > 0, true, 'without forms the exact listing is not first')
  assert.equal(rankSearchMatches(pool, { tokens, forms: queryForms('openai-tts') })[0].slug, 'openai-tts')
})

test('rankSearchMatches without an exact match still prefers the listing matching more tokens', () => {
  const dockerUpdater = { slug: 'watchtower', name: 'watchtower', category: 'automation', github_stars: 100000, description: 'Automated container image updates' }
  const n8nNodes = { slug: 'n8n-nodes-x', name: 'n8n-nodes-x', category: 'automation', github_stars: 10, description: 'Automated n8n workflow nodes' }
  const ranked = rankSearchMatches([dockerUpdater, n8nNodes], { tokens: tokenize('n8n automation'), forms: queryForms('n8n automation') })
  assert.equal(ranked[0].slug, 'n8n-nodes-x')
})

test('rankSearchMatches keeps the caller order on ties', () => {
  const a = { slug: 'a', name: 'a', description: 'scraper' }
  const b = { slug: 'b', name: 'b', description: 'scraper' }
  const ranked = rankSearchMatches([a, b], { tokens: tokenize('scraper'), forms: queryForms('scraper') })
  assert.deepEqual(ranked.map((s) => s.slug), ['a', 'b'])
  assert.deepEqual(rankSearchMatches([b, a], { tokens: tokenize('scraper') }).map((s) => s.slug), ['b', 'a'])
})
