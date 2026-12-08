#!/usr/bin/env node
// Preview what the catalog trust gate's junk-description rule would hide,
// before the admin /api/cleanup pass applies it (lib/catalog-gates.js
// isJunkListing). Reads the live catalog through the public list endpoint
// (?all=true, pages of 2,000 — a one-off read, run by hand, never scheduled)
// or a JSON export given as an argument, and prints every listing the rule
// rejects, with its reason. Nothing is written anywhere.
//
//   node scripts/trust-gate-audit.mjs                # live catalog
//   node scripts/trust-gate-audit.mjs export.json    # {skills:[...]} or [...]
//   SITE_URL=https://preview.example node scripts/trust-gate-audit.mjs
import { readFileSync } from 'node:fs'
import { isJunkListing } from '../lib/catalog-gates.js'

const SITE = (process.env.SITE_URL || 'https://workflowstacks.com').replace(/\/$/, '')
const PAGE = 2000

async function loadCatalog(file) {
  if (file) {
    const data = JSON.parse(readFileSync(file, 'utf8'))
    return Array.isArray(data) ? data : data.skills || []
  }
  const docs = []
  for (let offset = 0; ; offset += PAGE) {
    const res = await fetch(`${SITE}/api/skills?all=true&limit=${PAGE}&offset=${offset}`, { signal: AbortSignal.timeout(120_000) })
    if (!res.ok) throw new Error(`${SITE}/api/skills answered ${res.status}`)
    const data = await res.json()
    docs.push(...(data.skills || []))
    if (!data.hasMore || !(data.skills || []).length) break
  }
  return docs
}

const docs = await loadCatalog(process.argv[2])
const hits = []
for (const d of docs) {
  const reason = isJunkListing(d)
  if (reason) hits.push({ reason, slug: d.slug || d.id, stars: d.github_stars || 0, published: d.published, hidden: !!d.hidden, length: (d.description || '').length, start: String(d.description || '').replace(/\s+/g, ' ').slice(0, 60) })
}
hits.sort((a, b) => a.reason.localeCompare(b.reason) || b.length - a.length)

console.log(`${docs.length} listings read; ${hits.length} fail the junk-description rule (${hits.filter((h) => !h.hidden).length} not yet hidden):\n`)
for (const h of hits) {
  console.log(`${h.reason.padEnd(42)} ${String(h.slug).padEnd(44)} ${String(h.stars).padStart(6)}★  published=${String(h.published).padEnd(5)} hidden=${h.hidden ? 'yes' : 'no '}  ${String(h.length).padStart(7)} chars  ${JSON.stringify(h.start)}`)
}
const byReason = {}
for (const h of hits) byReason[h.reason] = (byReason[h.reason] || 0) + 1
console.log('\nBy reason:', byReason)
