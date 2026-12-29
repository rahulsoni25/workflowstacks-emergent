#!/usr/bin/env node
// Guards the fixes made on 2026-12-26 against Google's guidelines. No packages.
// `node scripts/quality-check.mjs` checks the code; add --npm to ask the npm
// registry whether any MCP package has been deprecated since.
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const load = (p) => import(`data:text/javascript,${encodeURIComponent(read(p))}`)
const problems = []
const need = (ok, msg) => { if (!ok) problems.push(msg) }

const { OUTCOMES, MERGED_OUTCOMES } = await load('lib/outcomes.js')
const { MCP_SERVERS } = await load('lib/mcp-servers.js')
const { WITHHELD_SLUGS, CORRECTIONS } = await load('lib/blog/withheld.js')
const { REWRITES } = await load('lib/blog/rewrites.js')
const nextConfig = read('next.config.js')

// One page per template, and every merged page redirects to a page that exists.
const templates = Object.values(OUTCOMES).map((o) => o.template)
need(new Set(templates).size === templates.length, 'two /automate pages use the same template: merge them')
for (const [from, to] of Object.entries(MERGED_OUTCOMES)) {
  need(OUTCOMES[to] && !OUTCOMES[from], `/automate/${from}: merge target missing, or the page still exists`)
  need(nextConfig.includes(`source: '/automate/${from}', destination: '/automate/${to}', permanent: true`), `/automate/${from}: no redirect in next.config.js`)
}

// MCP entries have exactly one way to install and no archived package.
const RETIRED = ['github', 'brave-search', 'puppeteer', 'slack', 'postgres', 'google-maps'].map((n) => `@modelcontextprotocol/server-${n}`)
for (const s of Object.values(MCP_SERVERS)) {
  need(!!s.config !== !!s.remote, `mcp/${s.slug}: needs either config or remote`)
  for (const a of s.config?.args || []) need(!RETIRED.includes(a), `mcp/${s.slug}: uses the retired package ${a}`)
}

// The withheld list reaches every public query, and corrections are on live articles.
const store = read('lib/blog/store.js')
need((store.match(/\.\.\.WITHHELD_SLUGS/g) || []).length === 2 && store.includes('WITHHELD_SLUGS.has(slug)'), 'lib/blog/store.js: a public query can show a withheld article')
for (const slug of Object.keys(CORRECTIONS)) need(!WITHHELD_SLUGS.has(slug), `${slug}: corrected and withheld at once`)

// A rewritten article is live, its JSON parses, and it uses the same setups as /mcp.
for (const [slug, r] of Object.entries(REWRITES)) {
  need(!WITHHELD_SLUGS.has(slug), `${slug}: rewritten and withheld at once`)
  need(r.meta_title.length <= 60 && r.meta_description.length <= 160, `${slug}: search title or description too long`)
  for (const [, code] of r.body_md.matchAll(/```json\n([\s\S]*?)```/g)) {
    let parsed
    try { parsed = JSON.parse(code.trim().startsWith('{') ? code : `{${code}}`) } catch { need(false, `${slug}: a JSON block does not parse`); continue }
    for (const [name, c] of Object.entries(parsed.mcpServers || parsed)) {
      const ours = MCP_SERVERS[name]?.config
      need(ours && ours.command === c.command && ours.args.every((a) => c.args.includes(a) || a.startsWith('/path')), `${slug}: the ${name} setup differs from lib/mcp-servers.js`)
    }
  }
  for (const [, id] of r.body_md.matchAll(/\]\(\/mcp\/([a-z0-9-]+)\)/g)) need(MCP_SERVERS[id], `${slug}: links to /mcp/${id}, which does not exist`)
}

if (process.argv.includes('--npm')) {
  for (const s of Object.values(MCP_SERVERS)) {
    if (s.config?.command !== 'npx') continue
    const pkg = s.config.args.find((a) => a.startsWith('@')).replace(/(.)@latest$/, '$1')
    const out = execFileSync('npm', ['view', pkg, 'deprecated'], { encoding: 'utf8' }).trim()
    need(!out, `mcp/${s.slug}: ${pkg} is deprecated: ${out}`)
  }
}

if (problems.length) { console.error(problems.map((p) => `- ${p}`).join('\n')); process.exit(1) }
console.log(`quality-check: ok (${templates.length} automation pages, ${Object.keys(MCP_SERVERS).length} MCP servers, ${WITHHELD_SLUGS.size} withheld articles)`)
