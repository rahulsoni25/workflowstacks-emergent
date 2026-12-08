// Unit tests for lib/catalog-gates.js — run with `npm test` (node --test).
import test from 'node:test'
import assert from 'node:assert/strict'
import { isSpamRepo, isJunkListing, classifyContentType, NOT_WITHDRAWN, TOOLS_ONLY } from '../lib/catalog-gates.js'

// The shape of github.com/sugeth/xxx as the catalog stored it on 2026-08-06:
// an IPTV playlist in the description field, 79 stars, 0 forks, no topics.
const playlist = [
  '#EXTM3U',
  '#EXTINF:-1 tvg-logo="http://127.0.0.1/" group-title="LOKAL", JITV http://188.40.76.108:25461/live/mytv01/x/132.ts',
  '#EXTINF:-1 tvg-logo="http://127.0.0.1/" group-title="LOKAL", CNN INDONESIA http://188.40.76.108:25461/live/mytv01/x/135.ts',
  '#EXTINF:-1 tvg-logo="http://127.0.0.1/" group-title="LOKAL", METRO TV http://188.40.76.108:25461/live/mytv01/x/142.ts',
].join('  ')
const xxx = { name: 'xxx', description: playlist, github_stars: 79, github_forks: 0, github_topics: [], language: null }

test('isSpamRepo rejects the IPTV playlist that reached the catalog as "xxx"', () => {
  assert.equal(isSpamRepo(xxx), 'junk-description (m3u playlist)')
  // Same object shape the GitHub API gives the ingest paths.
  assert.equal(isSpamRepo({ name: 'xxx', description: playlist, stargazers_count: 79, forks_count: 0, topics: [] }), 'junk-description (m3u playlist)')
})

test('isJunkListing: one #EXTINF mention is a parser describing a format, two or more is playlist content', () => {
  assert.equal(isJunkListing({ description: 'Parses M3U playlists, including #EXTINF: attributes, into JSON.' }), null)
  assert.equal(isJunkListing({ description: '#EXTINF:-1,A http://a.example/1.ts #EXTINF:-1,B http://a.example/2.ts' }), 'junk-description (m3u playlist)')
})

test('isJunkListing: scraped pages, minified scripts and JSON blobs are markup or code dumps', () => {
  for (const d of [
    '!DOCTYPE html> <html lang="en" data-color-mode="auto">',
    '<!DOCTYPE html><html><head>',
    '(function(sttc){/* Copyright The Closure Library Authors. */',
    "/* JS */ gapi.loaded_0(function(_){var window=this;",
    ' /*Function di add Ribuan Orang */ var parent=document.getElementsByTagName("body")',
    '{"categories":[{"name":"Movies","videos":[]}]}',
  ]) {
    assert.equal(isJunkListing({ description: d }), 'junk-description (markup or code dump)', d)
  }
})

test('isJunkListing: ten or more links or addresses is a link dump; a bibliography with eight is not', () => {
  const links = Array.from({ length: 10 }, (_, i) => `https://example.com/${i}`).join(' ')
  assert.equal(isJunkListing({ description: `Channels: ${links}` }), 'junk-description (link dump)')
  const ips = Array.from({ length: 10 }, (_, i) => `10.0.0.${i}:8080`).join(', ')
  assert.equal(isJunkListing({ description: `Servers ${ips}` }), 'junk-description (link dump)')
  const eight = Array.from({ length: 8 }, (_, i) => `https://doi.example/${i}`).join(' ')
  assert.equal(isJunkListing({ description: `References: ${eight}` }), null)
})

test('isJunkListing: a description over 1,000 characters is pasted text, not a description', () => {
  const sentence = 'An ANN is a model based on a collection of connected units or nodes called artificial neurons. '
  assert.equal(isJunkListing({ description: sentence.repeat(13) }), 'junk-description (over 1000 chars)')
  assert.equal(isJunkListing({ description: sentence.repeat(6) }), null, 'under 600 characters: the longest real description in the catalog')
})

test('isJunkListing lets ordinary descriptions through, including empty and non-Latin ones', () => {
  for (const d of [
    'Claude Code skill for short films with no video model: 51 film styles, each a style prompt plus a demo film made entirely in code by Claude Opus 5.5 (incl. OPUSCAR 98). By Lemomo. · Opus5.5 x 51 种影片风格：风格提示词 + 纯代码样片 + 导演与技术指南',
    'Self-hosted analytics. Docs: https://example.com/docs, demo: https://demo.example.com',
    'No description available',
    '',
    undefined,
  ]) {
    assert.equal(isJunkListing({ description: d }), null, String(d).slice(0, 40))
  }
  assert.equal(isJunkListing({}), null)
  assert.equal(isJunkListing(null), null)
})

test('isSpamRepo keeps its earlier rules, checked before the junk rule', () => {
  assert.equal(isSpamRepo({ name: 'cool-tool', description: 'ok', github_stars: 200, github_forks: 377 }), 'fork-ratio')
  assert.equal(isSpamRepo({ name: 'discord-selfbot', description: 'ok', github_stars: 10, github_forks: 1 }), 'spam-denylist')
  assert.equal(isSpamRepo({ name: 'lemo-opuscar', description: 'Claude Code skill for short films.', github_stars: 18978, github_forks: 2386, github_topics: ['claude-code-skill'] }), null)
})

test('classifyContentType is unchanged by the junk rule', () => {
  assert.equal(classifyContentType(xxx), 'tool')
  assert.equal(classifyContentType({ name: 'awesome-mcp-servers' }), 'resource')
})

test('NOT_WITHDRAWN excludes deliberate withdrawals and nothing about rewrite drafts', () => {
  assert.deepEqual(Object.keys(NOT_WITHDRAWN).sort(), ['dead_repo', 'flagged', 'hidden', 'hidden_reason', 'rewrite_status'])
  assert.ok(!('published' in NOT_WITHDRAWN), 'published:false is the rewrite-draft state, not a withdrawal')
  assert.deepEqual(TOOLS_ONLY, { content_type: { $ne: 'resource' } })
})
