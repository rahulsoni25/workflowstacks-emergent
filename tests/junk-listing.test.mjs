// node --test tests/junk-listing.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { junkListingReasons, halfTypedReason, filterDiscoveryQueries } from '../lib/junk-listing.mjs'

test('junk: page dumps, long descriptions and one-letter names', () => {
  // Shapes of the stored listings found on 2026-12-07 (text shortened).
  assert.deepEqual(junkListingReasons({ name: 'xxx', description: ' #EXTM3U  #EXTINF:-1 tvg-logo=""' }), ['page-dump:m3u-playlist'])
  assert.ok(junkListingReasons({ name: 'A', description: '!DOCTYPE html> <html lang="en">' }).includes('page-dump:doctype'))
  assert.ok(junkListingReasons({ name: 'A', description: 'x' }).includes('single-char-name'))
  assert.deepEqual(junkListingReasons({ name: 'torrents', description: 'Skip to content   Search… All gists' }), ['page-dump:skip-to-content'])
  assert.deepEqual(junkListingReasons({ name: 'neurons', description: 'a'.repeat(1001) }), ['long-description'])
})

test('junk: ordinary repos pass', () => {
  assert.deepEqual(junkListingReasons({ name: 'kuwala', description: 'b'.repeat(576) }), [])
  assert.deepEqual(junkListingReasons({ name: 'd3', description: 'Bring data to life with SVG, Canvas and HTML.' }), [])
  assert.deepEqual(junkListingReasons({ name: 'claude-code', description: '' }), [])
})

test('half-typed: unfinished last word, complete short words and versions', () => {
  assert.equal(halfTypedReason('meeting sc'), 'short-final-word')
  assert.equal(halfTypedReason('Kimi k'), 'short-final-word')
  assert.equal(halfTypedReason('3'), 'too-short')
  assert.equal(halfTypedReason('kimi k2'), null)
  assert.equal(halfTypedReason('seo ai'), null)
  assert.equal(halfTypedReason('claude code'), null)
})

test('discovery queries: prefixes of a longer query and one-off queries are dropped', () => {
  const { kept, skipped } = filterDiscoveryQueries([
    { q: 'performance Mar', count: 1 },
    { q: 'performance marketing', count: 3 },
    { q: 'crewa', count: 4 },
    { q: 'crewai', count: 2 },
    { q: 'slash commans', count: 1 },
  ])
  assert.deepEqual(kept.map((k) => k.q), ['performance marketing', 'crewai'])
  const why = Object.fromEntries(skipped.map((s) => [s.q, s.reason]))
  assert.equal(why['performance mar'], 'prefix-of-longer-query')
  assert.equal(why['crewa'], 'prefix-of-longer-query')
  assert.equal(why['slash commans'], 'too-few-searches')
})
