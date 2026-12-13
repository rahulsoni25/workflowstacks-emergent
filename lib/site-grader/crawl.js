// Site Grader crawler for the server route. Same reads as the command-line
// crawler (robots.txt, sitemap, llms.txt, a sample of pages, three free
// off-site sources) with three differences: every request is checked against
// private address ranges, response bodies are capped, and the whole crawl
// stops fetching when its time budget runs out.
//
// The caller (app/api/grade/route.js) opts the route out of Next's fetch
// cache; nothing here should be cached per request.
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import core from './grade-core.js'

const UA = 'Mozilla/5.0 (compatible; WorkflowStacksSiteGrader/0.2; +https://workflowstacks.com/grade)'
const MAX_BODY = 1_500_000 // bytes kept per response
const MAX_HOPS = 5

function privateV4(ip) {
  const p = ip.split('.').map(Number)
  return p[0] === 0 || p[0] === 10 || p[0] === 127 || (p[0] === 100 && p[1] >= 64 && p[1] <= 127)
    || (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31)
    || (p[0] === 192 && p[1] === 168) || (p[0] === 192 && p[1] === 0 && p[2] === 0)
    || (p[0] === 198 && (p[1] === 18 || p[1] === 19)) || p[0] >= 224
}
function privateIp(ip) {
  if (isIP(ip) === 4) return privateV4(ip)
  const v = ip.toLowerCase()
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
  if (mapped) return privateV4(mapped[1])
  return v === '::' || v === '::1' || /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith('ff') || v.startsWith('64:ff9b:')
}

// Throws unless the URL is plain http(s) on a default port and every address
// the host resolves to is public.
export async function assertPublic(url) {
  const u = new URL(url)
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('blocked: protocol')
  if (u.port && u.port !== '80' && u.port !== '443') throw new Error('blocked: port')
  if (u.username || u.password) throw new Error('blocked: credentials')
  const host = u.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host)) { if (privateIp(host)) throw new Error('blocked: private address'); return }
  if (!host.includes('.') || /\.(local|localhost|internal|lan|home|corp|test|invalid)$/i.test(host)) throw new Error('blocked: host')
  const addrs = await lookup(host, { all: true })
  if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw new Error('blocked: private address')
}

async function readCapped(res) {
  if (!res.body) return ''
  const reader = res.body.getReader()
  const chunks = []; let size = 0
  while (size < MAX_BODY) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value); size += value.length
  }
  try { await reader.cancel() } catch {}
  return Buffer.concat(chunks).toString('utf8')
}

function makeGet(deadline) {
  return async function get(url, { manual = false, timeout = 8000 } = {}) {
    const t0 = performance.now()
    const left = deadline - Date.now()
    if (left < 800) return { ok: false, status: 0, url, headers: new Headers(), text: '', ttfbMs: null, bytes: 0, error: 'budget' }
    const signal = AbortSignal.timeout(Math.min(timeout, left))
    try {
      let current = url, res
      for (let hop = 0; ; hop++) {
        await assertPublic(current)
        res = await fetch(current, {
          redirect: 'manual', signal, cache: 'no-store',
          headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5', 'accept-language': 'en' },
        })
        const loc = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null
        if (manual || !loc) break
        if (hop >= MAX_HOPS) throw new Error('too many redirects')
        current = new URL(loc, current).toString()
      }
      const ttfbMs = Math.round(performance.now() - t0)
      const text = manual ? '' : await readCapped(res)
      return { ok: true, status: res.status, url: current, headers: res.headers, text, ttfbMs, bytes: Buffer.byteLength(text) }
    } catch (e) {
      return { ok: false, status: 0, url, headers: new Headers(), text: '', ttfbMs: null, bytes: 0, error: String(e.cause?.code || e.message || e.name || e) }
    }
  }
}

const isHtml = (r) => /html/i.test(r.headers.get('content-type') || '') || /^\s*<(!doctype|html)/i.test(r.text)

async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k) } }))
  return out
}

async function readSitemap(get, origin, robotsMaps) {
  const seen = new Set(), paths = new Set(); let hasLastmod = false, isIndex = false, truncated = false, status = 0, total = 0
  const queue = robotsMaps.length ? robotsMaps.slice(0, 3) : [origin + '/sitemap.xml']
  let fetched = 0
  while (queue.length && fetched < 5) {
    const u = queue.shift(); if (seen.has(u)) continue; seen.add(u); fetched++
    if (/\.gz($|\?)/i.test(u)) { truncated = true; continue }
    const r = await get(u)
    if (!status || r.status === 200) status = r.status
    if (r.status !== 200 || !/<(urlset|sitemapindex)/i.test(r.text)) continue
    if (/<lastmod>/i.test(r.text)) hasLastmod = true
    const locs = [...r.text.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/gi)].map((m) => m[1].replace(/&amp;/g, '&'))
    if (/<sitemapindex/i.test(r.text)) { isIndex = true; queue.push(...locs); continue }
    total += locs.length
    for (const l of locs) { if (paths.size >= 20000) { truncated = true; break } try { paths.add(core.normPath(new URL(l).pathname)) } catch {} }
  }
  if (queue.length) truncated = true
  return { status, count: total, hasLastmod, isIndex, truncated, paths: [...paths] }
}

function pickPages(homeLinks, smPaths, max) {
  const picked = ['/']; const add = (p) => { if (p && !picked.includes(p) && picked.length < max) picked.push(p) }
  const usable = (p) => !/\.(pdf|jpg|jpeg|png|webp|svg|xml|zip|mp4|css|js)$/i.test(p) && !/(^|\/)(login|log-in|signin|sign-in|signup|sign-up|register|dashboard|account|cart|checkout|admin|auth|api)(\/|$)/i.test(p)
  homeLinks = homeLinks.filter(usable); smPaths = smPaths.filter(usable)
  const all = [...new Set([...homeLinks, ...smPaths])]
  const shortest = (re) => all.filter((p) => re.test(p)).sort((a, b) => a.length - b.length)[0]
  ;['about', 'contact', 'pricing', 'faq', 'blog', 'press'].forEach((k) => add(shortest(core.KEY[k])))
  const { prefixes } = core.summarizePaths(smPaths.length ? smPaths : homeLinks)
  for (const [pre] of prefixes.slice(0, 5)) add(all.find((p) => p.startsWith(pre + '/') && p.split('/').length >= 3))
  const step = Math.max(1, Math.floor(smPaths.length / max))
  for (let i = 0; i < smPaths.length; i += step) add(smPaths[i])
  for (const p of homeLinks) add(p)
  return picked
}

// Off-site signals from three free public sources. Only the domain name is sent.
async function offSite(host, deadline) {
  const json = async (url) => {
    const left = deadline - Date.now()
    if (left < 800) return null
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(Math.min(7000, left)), cache: 'no-store', headers: { 'user-agent': UA } })
      return r.ok ? await r.json() : null
    } catch { return null }
  }
  const variants = ['https://www.' + host, 'https://' + host, 'http://www.' + host, 'http://' + host].flatMap((u) => [`<${u}>`, `<${u}/>`]).join(' ')
  const sparql = `SELECT ?item ?itemLabel WHERE { VALUES ?u { ${variants} } ?item wdt:P856 ?u . SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } LIMIT 1`
  const [tr, wb, wd] = await Promise.all([
    json('https://tranco-list.eu/api/ranks/domain/' + host),
    json('https://web.archive.org/cdx/search/cdx?url=' + host + '&limit=1&fl=timestamp&output=json'),
    json('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(sparql)),
  ])
  const latest = tr?.ranks?.[0]
  const hit = wd?.results?.bindings?.[0]
  return {
    tranco: { tested: !!tr, rank: latest?.rank || null, date: latest?.date || null },
    wayback: { tested: Array.isArray(wb), first: wb?.[1]?.[0] || null },
    wikidata: { tested: !!wd, found: !!hit, id: hit?.item?.value?.split('/').pop() || null, label: hit?.itemLabel?.value || null },
  }
}

// Turns what a visitor typed into a host we are willing to crawl, or null.
export function cleanHost(input) {
  let s = String(input || '').trim().toLowerCase()
  if (!s || s.length > 200) return null
  if (!/^https?:\/\//.test(s)) s = 'https://' + s
  let u; try { u = new URL(s) } catch { return null }
  const host = u.hostname.replace(/\.$/, '')
  if (isIP(host.replace(/^\[|\]$/g, ''))) return null
  if (!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/.test(host)) return null
  return host
}

// Crawls one site and returns the signals object grade() reads.
// maxPages and budgetMs keep one run inside a serverless function's limit.
export async function crawlSite(host, { maxPages = 8, budgetMs = 40000 } = {}) {
  const deadline = Date.now() + budgetMs
  const get = makeGet(deadline)
  const homeRes = await get('https://' + host + '/', { timeout: 12000 })
  if (!homeRes.ok || homeRes.status >= 400) {
    const why = homeRes.error && /^blocked/.test(homeRes.error) ? 'That address cannot be graded.'
      : /ENOTFOUND|EAI_AGAIN/.test(homeRes.error || '') ? `We could not find ${host}. Check the spelling.`
      : homeRes.status ? `${host} answered with an error (${homeRes.status}). It may block automated requests.`
      : `${host} did not respond in time.`
    const err = new Error(why); err.userFacing = true; throw err
  }
  const origin = new URL(homeRes.url).origin
  const liveHost = core.normHost(new URL(origin).hostname)

  const [robotsRes, llmsRes, llmsFullRes, favRes, httpRes, external] = await Promise.all([
    get(origin + '/robots.txt'), get(origin + '/llms.txt'), get(origin + '/llms-full.txt'),
    get(origin + '/favicon.ico', { manual: true }), get('http://' + new URL(origin).hostname + '/', { manual: true, timeout: 6000 }),
    offSite(liveHost, deadline),
  ])
  const robotsOk = robotsRes.status === 200 && !isHtml(robotsRes)
  const robots = { status: robotsOk ? 200 : robotsRes.status === 200 ? 404 : robotsRes.status, text: robotsOk ? robotsRes.text.slice(0, 20000) : '' }
  const parsed = core.parseRobots(robots.text)
  const sm = await readSitemap(get, origin, parsed.sitemaps)
  const txt = (r) => ({ status: r.status, isHtml: isHtml(r), bytes: r.bytes, headings: (r.text.match(/^#{1,3}\s/gm) || []).length, links: (r.text.match(/\]\(https?:|^https?:\/\//gm) || []).length })

  const meta = (r, isHome) => ({
    isHome, status: r.status, ttfbMs: r.ttfbMs, bytes: r.bytes,
    cacheControl: r.headers.get('cache-control') || '',
    cdnCache: r.headers.get('cf-cache-status') || r.headers.get('x-vercel-cache') || r.headers.get('x-cache') || '',
    encoding: r.headers.get('content-encoding') || '', lastModified: !!r.headers.get('last-modified'),
    xRobots: r.headers.get('x-robots-tag') || '',
  })
  const homePage = core.extractPage(homeRes.text, origin + '/', meta(homeRes, true))
  const paths = pickPages(homePage.internal, sm.paths, maxPages).slice(1)
  const rest = await pool(paths, 4, async (p) => {
    const r = await get(origin + p)
    if (!r.ok || r.status !== 200 || !isHtml(r)) return { url: origin + p, path: p, status: r.status || 0, isHome: false }
    return core.extractPage(r.text, origin + p, meta(r, false))
  })

  // trailing-slash duplicate test on one inner page
  let slashDup = { tested: false }
  const probe = rest.find((p) => p.status === 200 && p.path.length > 1)
  if (probe) {
    const r = await get(origin + probe.path + '/', { manual: true })
    if (r.status >= 300 && r.status < 400) slashDup = { tested: true, duplicate: false, path: probe.path }
    else if (r.status === 200) {
      const full = await get(origin + probe.path + '/')
      if (full.ok) {
        const sig = core.extractPage(full.text, origin + probe.path + '/', {})
        slashDup = { tested: true, duplicate: !sig.canonical, path: probe.path }
      }
    }
  }

  const summary = core.summarizePaths(sm.paths)
  return {
    external,
    graderVersion: core.VERSION, mode: 'site', url: origin + '/', origin, host: liveHost, fetchedAt: new Date().toISOString(),
    pages: [homePage, ...rest],
    robots,
    sitemap: { status: sm.status, count: sm.count, hasLastmod: sm.hasLastmod, isIndex: sm.isIndex, truncated: sm.truncated,
      declared: parsed.sitemaps.length > 0, prefixes: summary.prefixes, key: summary.key, blogCount: summary.blogCount },
    llms: { ...txt(llmsRes), legalNames: isHtml(llmsRes) ? [] : core.legalEntities(llmsRes.text) }, llmsFull: txt(llmsFullRes), favicon: { status: favRes.status },
    httpRedirect: { tested: httpRes.ok, toHttps: httpRes.status >= 300 && httpRes.status < 400 && /^https:/i.test(httpRes.headers.get('location') || '') },
    slashDup,
  }
}

// makeGet, isHtml and pool are shared with the Customer Experience Scan (lib/cx-scan).
export { core, makeGet, isHtml, pool }
