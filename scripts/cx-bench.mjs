// Runs the free Customer Experience Scan against a list of sites, without the
// database, and prints one row per site. Used to check that scores separate
// good sites from weak ones before changing a weight or a threshold.
//
//   node scripts/cx-bench.mjs out.json site1.com site2.com ...
import { register } from 'node:module'
import { writeFileSync } from 'node:fs'
register('./cx-bench-hooks.mjs', import.meta.url)
const { crawlForCx, assess } = await import('../lib/cx-scan/scan.js')
const [out, ...hosts] = process.argv.slice(2)
const rows = []
const run = async (host) => {
  const t = Date.now()
  try {
    const r = assess(await crawlForCx(host))
    rows.push({ host, score: r.score, lenses: Object.fromEntries(r.lenses.map((l) => [l.id, l.score])), fixes: r.fixes.map((f) => f.id), pages: r.pages, links: r.linksChecked, lowText: r.lowText, ms: Date.now() - t })
  } catch (e) { rows.push({ host, error: e.message, ms: Date.now() - t }) }
}
let i = 0
await Promise.all(Array.from({ length: 4 }, async () => { while (i < hosts.length) await run(hosts[i++]) }))
rows.sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
for (const r of rows) console.log(r.error ? `ERR  ${r.host}: ${r.error}` : `${String(r.score).padStart(3)}  ${r.host.padEnd(30)} ${Object.values(r.lenses).map((n) => String(n ?? '-').padStart(3)).join(' ')}  pages ${r.pages} fixes ${r.fixes.length}${r.lowText ? ' lowText ' + r.lowText : ''}`)
const ok = rows.filter((r) => r.score != null).map((r) => r.score)
if (ok.length) console.log(`\n${ok.length} scored. min ${Math.min(...ok)} max ${Math.max(...ok)} spread ${Math.max(...ok) - Math.min(...ok)} mean ${Math.round(ok.reduce((a, b) => a + b, 0) / ok.length)}`)
const counts = {}
for (const r of rows) for (const f of r.fixes || []) counts[f] = (counts[f] || 0) + 1
console.log('fails per check:', Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '))
writeFileSync(out, JSON.stringify(rows, null, 1))
