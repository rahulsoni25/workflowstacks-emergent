// Customer Experience Scan, free tier: reads a sample of a site's pages over
// plain HTTP (no browser) and scores what a first-time customer would meet in
// eight areas. It uses the Site Grader's guarded fetch, so every request is
// checked against private address ranges, capped in size and held to a time
// budget.
//
// What this cannot see without a real browser is listed in NOT_MEASURED and
// shown to the visitor: it belongs to the paid scan.
import { randomBytes } from 'node:crypto'
import { makeGet, isHtml, pool } from '@/lib/site-grader/crawl'

export const VERSION = 2

// Same eight areas and weights as the full scan's standard.
export const LENSES = [
  ['first', 'First impression', 10],
  ['find', 'Finding things', 20],
  ['effort', 'Low effort', 15],
  ['speed', 'Speed and reliability', 15],
  ['access', 'Accessibility and phone use', 15],
  ['content', 'Clear content', 10],
  ['trust', 'Trust', 10],
  ['help', 'Help and recovery', 5],
]

export const NOT_MEASURED = [
  'How long pages take to appear in a real browser, and whether the layout jumps while loading',
  'Text contrast and the size of buttons and links on a phone',
  'Whether a customer can actually search, add to a basket and reach checkout',
  'Pages that only appear after sign-in',
]

const normHost = (h) => String(h || '').toLowerCase().replace(/^www\./, '')
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
const textOf = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
const attr = (tag, name) => {
  const m = tag.match(new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'))
  return m ? decode(m[1] ?? m[2] ?? m[3] ?? '') : null
}
const pct = (n, d) => (d ? Math.round((100 * n) / d) : 0)
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
const short = (s, n = 70) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

const ACTION = /\b(get|start|try|buy|shop|book|sign ?up|join|contact|request|download|order|subscribe|install|browse|explore|schedule|demo|add to|find|create|build|apply|donate|quote|call)\b/i
const KEY = {
  privacy: /privacy/i, terms: /\bterms\b|conditions|legal/i,
  // A support or help centre link counts as a way to reach the business.
  contact: /contact|get in touch|talk to|support|help cent(er|re)|customer service|mailto:|tel:/i,
  about: /\babout\b|our story|who we are|company|our business|our mission|our team|this is /i,
  help: /\bhelp\b|faq|support|docs|documentation|knowledge|guides?\b/i,
}

// Pulls what the checks need out of one page's HTML.
export function readPage(html, url, meta = {}) {
  const origin = new URL(url).origin
  const host = normHost(new URL(url).hostname)
  const clean = html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<noscript\b[\s\S]*?<\/noscript>|<!--[\s\S]*?-->|<svg\b[\s\S]*?<\/svg>/gi, ' ')
  const htmlTag = (html.match(/<html\b[^>]*>/i) || [''])[0]
  const metaTag = (name) => {
    for (const m of html.matchAll(/<meta\b[^>]*>/gi)) if ((attr(m[0], 'name') || '').toLowerCase() === name) return attr(m[0], 'content') || ''
    return null
  }
  const links = []
  for (const m of clean.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = attr(m[1], 'href')
    if (href == null) continue
    const img = m[2].match(/<img\b[^>]*>/i)
    const text = textOf(m[2]) || attr(m[1], 'aria-label') || attr(m[1], 'title') || (img ? attr(img[0], 'alt') || '' : '')
    let abs = null, internal = false
    if (!/^(mailto:|tel:|javascript:|#|data:)/i.test(href.trim())) {
      try { const u = new URL(href.trim(), url); if (/^https?:$/.test(u.protocol)) { abs = u; internal = normHost(u.hostname) === host } } catch {}
    }
    links.push({ href: href.trim(), text: text.trim(), internal, path: internal ? abs.pathname.replace(/\/+$/, '') || '/' : null,
      url: abs ? abs.origin + abs.pathname + abs.search : null, blank: /_blank/i.test(attr(m[1], 'target') || '') })
  }
  const buttons = [...clean.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/gi)].map((m) => textOf(m[1])).filter(Boolean)
  const imgs = [...clean.matchAll(/<img\b[^>]*>/gi)].map((m) => ({
    alt: attr(m[0], 'alt'), sized: attr(m[0], 'width') != null && attr(m[0], 'height') != null, lazy: /lazy/i.test(attr(m[0], 'loading') || ''),
    hidden: attr(m[0], 'aria-hidden') === 'true' || attr(m[0], 'role') === 'presentation',
  }))
  // Form fields a customer fills in, and whether each has a name a screen reader can say.
  const labelFor = new Set([...clean.matchAll(/<label\b[^>]*>/gi)].map((m) => attr(m[0], 'for')).filter(Boolean))
  const wrapped = [...clean.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/gi)].map((m) => m[1]).join(' ')
  const fields = []
  for (const m of clean.matchAll(/<(input|select|textarea)\b[^>]*>/gi)) {
    const type = (attr(m[0], 'type') || (m[1].toLowerCase() === 'input' ? 'text' : m[1])).toLowerCase()
    if (['hidden', 'submit', 'button', 'image', 'reset'].includes(type)) continue
    // Fields a component keeps for itself (hidden from customers and screen readers) are not counted.
    if (attr(m[0], 'aria-hidden') === 'true' || attr(m[0], 'tabindex') === '-1' || /\shidden(\s|=|>|$)/i.test(m[0]) || /display\s*:\s*none/i.test(attr(m[0], 'style') || '')) continue
    const id = attr(m[0], 'id')
    const named = !!(attr(m[0], 'aria-label') || attr(m[0], 'aria-labelledby') || attr(m[0], 'title') || (id && labelFor.has(id)) || wrapped.includes(m[0]))
    fields.push({ type, named, what: attr(m[0], 'name') || attr(m[0], 'placeholder') || id || type })
  }
  const forms = [...clean.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/gi)].map((m) =>
    [...m[1].matchAll(/<(input|select|textarea)\b[^>]*>/gi)].filter((f) => !/type\s*=\s*["']?(hidden|submit|button|image|reset)/i.test(f[0])).length)
  const head = (clean.match(/<(header|nav)\b[\s\S]*?<\/\1>/gi) || []).join(' ')
  const body = clean.replace(/^[\s\S]*?<body\b[^>]*>/i, '')
  const viewport = metaTag('viewport')
  return {
    url, path: new URL(url).pathname.replace(/\/+$/, '') || '/', origin, ...meta,
    title: textOf((html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1]),
    desc: metaTag('description'), viewport, lang: attr(htmlTag, 'lang'),
    h1: [...clean.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => textOf(m[1])).filter(Boolean),
    words: textOf(body).split(' ').filter((w) => w.length > 1).length,
    links, buttons, imgs, fields, forms,
    navLinks: [...head.matchAll(/<a\b[^>]*href/gi)].length,
    search: /type\s*=\s*["']?search|role\s*=\s*["']?search|name\s*=\s*["']?(q|s|search|query)["'\s>]|(aria-label|placeholder|title)\s*=\s*["'][^"']*search/i.test(clean)
      || links.some((l) => (l.internal && /\/search(\/|$|\?)/.test(l.url || '')) || /^search\b/i.test(l.text)) || buttons.some((b) => /^search\b/i.test(b)),
    crumbs: /breadcrumb/i.test(html),
    scripts: (html.match(/<script\b/gi) || []).length,
  }
}

const userError = (msg) => Object.assign(new Error(msg), { userFacing: true })

// Fetches the sample: home, up to `maxPages` inner pages, a check of other
// internal links, and one address that should not exist.
export async function crawlForCx(host, { maxPages = 8, maxLinkChecks = 24, budgetMs = 40000 } = {}) {
  const get = makeGet(Date.now() + budgetMs)
  const homeRes = await get('https://' + host + '/', { timeout: 12000 })
  if (!homeRes.ok || homeRes.status >= 400) {
    throw userError(homeRes.error && /^blocked/.test(homeRes.error) ? 'That address cannot be scanned.'
      : /ENOTFOUND|EAI_AGAIN/.test(homeRes.error || '') ? `We could not find ${host}. Check the spelling.`
      : homeRes.status ? `${host} answered with an error (${homeRes.status}). It may block automated requests.`
      : `${host} did not respond in time.`)
  }
  if (!isHtml(homeRes)) throw userError(`${host} did not return a web page.`)
  const origin = new URL(homeRes.url).origin
  const meta = (r) => ({ status: r.status, ms: r.ttfbMs, bytes: r.bytes, encoding: r.headers.get('content-encoding') || '' })
  const home = readPage(homeRes.text, origin + '/', meta(homeRes))
  // Almost nothing in the source and scripts present: the page is built in the browser.
  if (home.words < 25 && home.links.length < 3 && home.scripts > 0) {
    throw userError(`${host} has almost nothing in its page source (most likely it builds its pages in the browser), so the free scan cannot read it. The full scan uses a real browser.`)
  }

  const skip = /\.(pdf|jpe?g|png|webp|gif|svg|xml|zip|mp4|css|js|ico)$/i
  const gated = /(^|\/)(login|log-in|signin|sign-in|signup|sign-up|register|dashboard|account|cart|checkout|admin|auth|api|logout)(\/|$)/i
  const seen = new Map()
  for (const l of home.links) if (l.internal && l.path !== '/' && !skip.test(l.path) && !seen.has(l.path)) seen.set(l.path, l)
  const all = [...seen.values()]
  const picked = []
  const add = (l) => { if (l && !picked.includes(l) && picked.length < maxPages - 1 && !gated.test(l.path)) picked.push(l) }
  for (const re of [KEY.contact, KEY.about, /pricing|plans/i, KEY.help, /shop|product|store|catalog|services|features/i]) add(all.find((l) => re.test(l.path) || re.test(l.text)))
  for (const l of all) add(l)

  const [inner, httpRes, lostRes, again] = await Promise.all([
    pool(picked, 4, async (l) => {
      const r = await get(origin + l.path)
      if (!r.ok || r.status !== 200 || !isHtml(r)) return { path: l.path, url: origin + l.path, status: r.status || 0, failed: true, error: r.error || null }
      return readPage(r.text, origin + l.path, meta(r))
    }),
    get('http://' + new URL(origin).hostname + '/', { manual: true, timeout: 6000 }),
    get(origin + '/cx-scan-check-' + randomBytes(5).toString('hex'), { timeout: 8000 }),
    // The first request also pays for the connection. Time the home page a
    // second time and keep the faster answer.
    get(origin + '/', { timeout: 8000 }),
  ])
  if (again.ok && again.status === 200 && again.ttfbMs != null) home.ms = Math.min(home.ms ?? again.ttfbMs, again.ttfbMs)
  const pages = [home, ...inner.filter((p) => !p.failed)]
  const failed = inner.filter((p) => p.failed && p.error !== 'budget')

  // Other internal links found on the sampled pages: does each one answer?
  const fetched = new Set(['/', ...picked.map((l) => l.path)])
  const more = new Map()
  for (const p of pages) for (const l of p.links) if (l.internal && !fetched.has(l.path) && !skip.test(l.path) && !more.has(l.path)) more.set(l.path, { path: l.path, from: p.path, text: l.text })
  const toCheck = [...more.values()].slice(0, maxLinkChecks)
  const checked = await pool(toCheck, 6, async (l) => {
    const r = await get(origin + l.path, { manual: true, timeout: 6000 })
    return { ...l, status: r.status, skipped: !r.ok }
  })
  const answered = checked.filter((c) => !c.skipped)
  const broken = [...answered.filter((c) => c.status === 404 || c.status === 410 || c.status >= 500), ...failed.filter((f) => f.status === 404 || f.status >= 500).map((f) => ({ path: f.path, from: '/', status: f.status }))]

  const lost = lostRes.ok ? { tested: true, status: lostRes.status, page: isHtml(lostRes) ? readPage(lostRes.text, origin + '/x', {}) : null } : { tested: false }
  return {
    host: normHost(new URL(origin).hostname), origin, pages, failed,
    linksChecked: answered.length + pages.length - 1, broken,
    https: { tested: httpRes.ok, redirects: httpRes.status >= 300 && httpRes.status < 400 && /^https:/i.test(httpRes.headers.get('location') || '') },
    lost,
  }
}

// Scores the crawl. Each check is { id, lens, title, weight, score 0..1 or null
// (not measured), evidence, fix, effort }.
export function assess(site) {
  const { pages } = site
  const home = pages[0]
  const inner = pages.slice(1)
  // A page with almost no text in its source and several scripts is built in
  // the browser. Its text cannot be judged from here, so content checks skip it.
  const scripted = (p) => p.words < 40 && p.scripts > 3
  const readable = pages.filter((p) => !scripted(p))
  const checks = []
  const add = (id, lens, weight, title, score, evidence, fix, effort = 'quick') => checks.push({ id, lens, weight, title, score, evidence, fix, effort })
  const where = (list) => list.slice(0, 4).map((p) => p.path).join(', ') + (list.length > 4 ? ` and ${list.length - 4} more` : '')
  const share = (bad, total) => (total ? 1 - bad / total : null)
  const homeText = (re) => home.links.find((l) => re.test(l.text) || re.test(l.href))

  // First impression
  add('first.h1', 'first', 3, 'The home page has no main heading', home.h1.length ? 1 : 0,
    home.h1.length ? `Main heading: "${short(home.h1[0])}"` : 'No H1 heading in the home page source.',
    'Add one H1 heading that says what you offer and for whom.')
  add('first.title', 'first', 2, 'The home page title is missing or the wrong length', home.title.length >= 10 && home.title.length <= 65 ? 1 : home.title ? 0.5 : 0,
    home.title ? `Title is ${home.title.length} characters: "${short(home.title)}"` : 'The home page has no title.',
    'Write a title of 10 to 65 characters: what you offer, then the brand name.')
  add('first.desc', 'first', 1, 'The home page has no description for search results', home.desc ? 1 : 0,
    home.desc ? `Description: "${short(home.desc)}"` : 'No meta description on the home page.',
    'Add a meta description of one or two sentences. Search results show it under your title.')
  const firstActions = [...home.links.slice(0, 40).map((l) => l.text), ...home.buttons.slice(0, 10)].filter((t) => t && t.length < 40 && ACTION.test(t))
  add('first.action', 'first', 3, 'No clear next step near the top of the home page', firstActions.length || home.search ? 1 : 0,
    firstActions.length ? `Action found: "${short(firstActions[0], 40)}"` : home.search ? 'The home page offers a search box as its first step.' : 'None of the first 40 links or 10 buttons names an action (get, start, shop, book, contact and similar), and there is no search box.',
    'Put one button near the top that names the next step, such as "Shop now" or "Book a call".')
  add('first.speed', 'first', 2, 'The home page is slow to answer', home.ms == null ? null : home.ms <= 800 ? 1 : home.ms <= 1800 ? 0.5 : 0,
    `The server answered the home page in ${home.ms} ms (target 800 ms or less).`,
    'Cache the home page or serve it from a CDN so the first response is under 800 ms.', 'medium')

  // Finding things
  const brokenN = site.broken.length
  add('find.broken', 'find', 4, 'Links on the site lead to missing pages', site.linksChecked ? (brokenN === 0 ? 1 : brokenN <= 1 ? 0.5 : 0) : null,
    brokenN ? `${plural(brokenN, 'link', 'links')} of ${site.linksChecked} checked did not load: ${site.broken.slice(0, 3).map((b) => `${b.path} (${b.status}, linked from ${b.from})`).join('; ')}` : `All ${site.linksChecked} internal links checked loaded.`,
    'Fix or remove each broken link, or redirect the old address to the right page.')
  // Many sites add their search box by script. When none is in the source and
  // the page runs several scripts, this cannot be told apart from "no search".
  add('find.search', 'find', 2, 'No search on the home page', home.search ? 1 : home.scripts >= 5 ? null : 0,
    home.search ? 'A search box or search link is on the home page.' : 'No search box or link to a search page in the home page source.',
    'Add a search box to the header if the site has more than a handful of pages.', 'medium')
  add('find.menu', 'find', 3, 'The menu gives customers few places to go', home.navLinks >= 4 ? 1 : home.navLinks >= 2 ? 0.5 : 0,
    `${plural(home.navLinks, 'link', 'links')} in the header and navigation of the home page.`,
    'List your main sections in the header menu: what you sell, pricing, help, contact.')
  // Breadcrumbs only matter on pages below a section (/shop/mugs), not on /pricing.
  const deep = inner.filter((p) => p.path.split('/').filter(Boolean).length >= 2)
  if (deep.length) {
    const noCrumb = deep.filter((p) => !p.crumbs)
    add('find.crumbs', 'find', 1, 'Pages inside a section do not show where the customer is', share(noCrumb.length, deep.length),
      noCrumb.length ? `${noCrumb.length} of ${deep.length} pages inside a section have no breadcrumb trail: ${where(noCrumb)}` : 'Every sampled page inside a section has a breadcrumb trail.',
      'Add a breadcrumb trail (Home > Section > Page) to inner pages.', 'medium')
  }

  // Low effort
  const dead = pages.filter((p) => p.links.filter((l) => l.internal).length < 3)
  add('effort.deadend', 'effort', 3, 'Some pages are dead ends', share(dead.length, pages.length),
    dead.length ? `${plural(dead.length, 'page has', 'pages have')} fewer than 3 links to the rest of the site: ${where(dead)}` : 'Every sampled page links onward to at least 3 other pages.',
    'Give every page a menu and a next step so customers never have to press Back.')
  const longForms = pages.filter((p) => p.forms.some((n) => n > 8))
  add('effort.forms', 'effort', 2, 'A form asks for a lot at once', pages.some((p) => p.forms.length) ? share(longForms.length, pages.length) : 1,
    longForms.length ? `A form with more than 8 fields on: ${where(longForms)} (largest has ${Math.max(...longForms.flatMap((p) => p.forms))} fields).` : 'No form on the sampled pages asks for more than 8 fields.',
    'Ask only for what you need now. Split long forms into steps.', 'medium')
  const blank = pages.reduce((n, p) => n + p.links.filter((l) => l.internal && l.blank).length, 0)
  add('effort.newtab', 'effort', 1, 'Links to your own pages open in a new tab', blank === 0 ? 1 : blank <= 2 ? 0.5 : 0,
    blank ? `${plural(blank, 'internal link opens', 'internal links open')} in a new tab, which breaks the Back button on phones.` : 'No internal link opens a new tab.',
    'Open links to your own pages in the same tab.')

  // Speed and reliability
  const times = pages.map((p) => p.ms).filter((n) => n != null).sort((a, b) => a - b)
  const median = times.length ? times[Math.floor(times.length / 2)] : null
  const worst = times.length ? times[times.length - 1] : null
  add('speed.response', 'speed', 4, 'Pages are slow to answer', median == null ? null : median <= 800 && worst <= 1800 ? 1 : median <= 1500 ? 0.5 : 0,
    `Across ${times.length} pages the server answered in ${median} ms (middle value) and ${worst} ms (slowest). Target: 800 ms.`,
    'Cache pages or serve them from a CDN. Look first at the slowest page.', 'medium')
  const heavy = pages.filter((p) => p.bytes > 500000)
  add('speed.weight', 'speed', 2, 'Some pages are very large before images load', share(heavy.length, pages.length),
    heavy.length ? `${plural(heavy.length, 'page is', 'pages are')} over 500 KB of HTML: ${heavy.slice(0, 3).map((p) => `${p.path} (${Math.round(p.bytes / 1024)} KB)`).join(', ')}` : `Largest page is ${Math.round(Math.max(...pages.map((p) => p.bytes)) / 1024)} KB of HTML.`,
    'Remove inline data and unused markup, or load long lists as the customer scrolls.', 'medium')
  const allImgs = pages.flatMap((p) => p.imgs)
  const unsized = allImgs.filter((i) => !i.sized).length
  add('speed.imgsize', 'speed', 2, 'Images load without reserved space, so the page jumps', allImgs.length ? (pct(unsized, allImgs.length) <= 20 ? 1 : pct(unsized, allImgs.length) <= 60 ? 0.5 : 0) : 1,
    allImgs.length ? `${unsized} of ${allImgs.length} images have no width and height set.` : 'No images on the sampled pages.',
    'Set width and height on every image so the layout does not shift as it loads.')
  add('speed.failed', 'speed', 3, 'Pages linked from the home page failed to load', site.failed.length === 0 ? 1 : site.failed.length === 1 ? 0.5 : 0,
    site.failed.length ? `${plural(site.failed.length, 'page', 'pages')} did not load: ${site.failed.slice(0, 3).map((f) => `${f.path} (${f.status || f.error || 'no answer'})`).join(', ')}` : 'Every sampled page loaded.',
    'Check these pages in a browser. If they need a sign-in, do not link them from public pages without saying so.')

  // Accessibility and phone use
  const noView = pages.filter((p) => !p.viewport)
  add('access.viewport', 'access', 4, 'Pages are not set up for phone screens', share(noView.length, pages.length),
    noView.length ? `${plural(noView.length, 'page has', 'pages have')} no viewport setting: ${where(noView)}` : 'Every sampled page has a viewport setting for phones.',
    'Add <meta name="viewport" content="width=device-width, initial-scale=1"> to every page.')
  const noZoom = pages.filter((p) => /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?(\D|$)/i.test(p.viewport || ''))
  add('access.zoom', 'access', 2, 'Customers cannot zoom in on a phone', share(noZoom.length, pages.length),
    noZoom.length ? `Zoom is switched off on: ${where(noZoom)} (viewport: "${noZoom[0].viewport}")` : 'Zoom is allowed on every sampled page.',
    'Remove user-scalable=no and maximum-scale=1 from the viewport setting.')
  const shown = allImgs.filter((i) => !i.hidden)
  const noAlt = shown.filter((i) => i.alt == null).length
  add('access.alt', 'access', 3, 'Images have no text description', shown.length ? (pct(noAlt, shown.length) <= 5 ? 1 : pct(noAlt, shown.length) <= 30 ? 0.5 : 0) : 1,
    shown.length ? `${noAlt} of ${shown.length} images have no alt text.` : 'No images on the sampled pages.',
    'Give every meaningful image alt text. Use alt="" for decoration.')
  const allFields = pages.flatMap((p) => p.fields.map((f) => ({ ...f, page: p.path })))
  const unnamed = allFields.filter((f) => !f.named)
  add('access.labels', 'access', 3, 'Form fields have no label', allFields.length ? (unnamed.length === 0 ? 1 : pct(unnamed.length, allFields.length) <= 30 ? 0.5 : 0) : 1,
    allFields.length ? (unnamed.length ? `${unnamed.length} of ${allFields.length} form fields have no label, for example "${short(unnamed[0].what, 30)}" on ${unnamed[0].page}.` : `All ${allFields.length} form fields have a label.`) : 'No form fields on the sampled pages.',
    'Give every field a visible <label>, or an aria-label where there is no room.')
  const noLang = pages.filter((p) => !p.lang)
  add('access.lang', 'access', 1, 'Pages do not state their language', share(noLang.length, pages.length),
    noLang.length ? `No lang attribute on: ${where(noLang)}` : `Language is set (${home.lang}).`,
    'Add lang="en" (or your language) to the <html> tag.')
  const allLinks = pages.flatMap((p) => p.links)
  const empty = allLinks.filter((l) => !l.text).length
  const vague = allLinks.filter((l) => /^(click here|here|read more|more|learn more)$/i.test(l.text)).length
  add('access.linktext', 'access', 2, 'Links do not say where they go', allLinks.length ? (pct(empty + vague, allLinks.length) <= 3 ? 1 : pct(empty + vague, allLinks.length) <= 12 ? 0.5 : 0) : 1,
    `${empty} links have no text at all and ${vague} say only "click here", "read more" or similar, out of ${allLinks.length}.`,
    'Make each link say its destination, and give icon-only links an aria-label.')

  // Clear content
  const titles = new Map()
  for (const p of readable) titles.set(p.title, (titles.get(p.title) || 0) + 1)
  const dup = readable.filter((p) => !p.title || titles.get(p.title) > 1)
  add('content.titles', 'content', 3, 'Different pages share the same title', share(dup.length, readable.length),
    dup.length ? `${plural(dup.length, 'page shares', 'pages share')} a title or have none: ${where(dup)}` : 'Every sampled page has its own title.',
    'Give each page a title that says what that page is about.')
  const noH1 = readable.filter((p) => !p.h1.length)
  add('content.h1', 'content', 2, 'Pages have no main heading', share(noH1.length, readable.length),
    noH1.length ? `No H1 heading on: ${where(noH1)}` : 'Every sampled page has a main heading.',
    'Give every page one H1 heading that names the page.')
  const thin = readable.filter((p) => p.words < 120)
  add('content.thin', 'content', 2, 'Pages have very little on them', share(thin.length, readable.length),
    thin.length ? `${plural(thin.length, 'page has', 'pages have')} fewer than 120 words in the page source: ${thin.slice(0, 3).map((p) => `${p.path} (${p.words})`).join(', ')}` : 'Every sampled page has at least 120 words.',
    'Say what the page offers in the page itself. If the text is added by script, the full scan will read it.', 'medium')
  const noDesc = readable.filter((p) => !p.desc)
  add('content.desc', 'content', 1, 'Pages have no description for search results', share(noDesc.length, readable.length),
    noDesc.length ? `No meta description on: ${where(noDesc)}` : 'Every sampled page has a description.',
    'Add a meta description to each page.')

  // Trust
  add('trust.https', 'trust', 3, 'The plain http address does not move customers to https', site.https.tested ? (site.https.redirects ? 1 : 0) : null,
    site.https.redirects ? 'http:// redirects to https://.' : 'Opening the http:// address did not redirect to https://.',
    'Redirect every http:// request to https://.')
  for (const [id, re, weight, title, fix] of [
    ['trust.privacy', KEY.privacy, 2, 'No privacy policy link on the home page', 'Link your privacy policy in the footer of every page.'],
    ['trust.terms', KEY.terms, 1, 'No terms link on the home page', 'Link your terms in the footer of every page.'],
    ['trust.contact', KEY.contact, 3, 'No way to contact you from the home page', 'Add a Contact link or an email address to the header or footer.'],
    ['trust.about', KEY.about, 1, 'The home page does not say who runs the site', 'Link an About page that names the company or person behind the site.'],
  ]) {
    const hit = homeText(re)
    add(id, 'trust', weight, title, hit ? 1 : 0, hit ? `Found: "${short(hit.text || hit.href, 40)}"` : `No link matching this among the ${home.links.length} links on the home page.`, fix)
  }

  // Help and recovery
  if (site.lost.tested) {
    const lp = site.lost.page
    const wayBack = lp ? lp.links.filter((l) => l.internal).length >= 2 : false
    // A sign-in wall (401, 403) says nothing about the "not found" page. A page
    // built by script may have links this scan cannot see, so only its status counts.
    const walled = site.lost.status === 401 || site.lost.status === 403
    const unseen = lp ? scripted(lp) : false
    const right = site.lost.status === 404 || site.lost.status === 410
    add('help.lost', 'help', 3, 'A wrong address leaves the customer stranded', walled ? null : unseen ? (right ? 1 : 0.5) : right && wayBack ? 1 : right || wayBack ? 0.5 : 0,
      `An address that does not exist answered ${site.lost.status}${site.lost.status === 200 ? ' (it should answer 404)' : ''}${unseen ? '.' : wayBack ? ' and the page links back into the site.' : ' and the page offers no links back into the site.'}`,
      'Serve a "page not found" page with status 404, your menu, and a link to the home page.')
  }
  const help = homeText(KEY.help)
  add('help.link', 'help', 2, 'No help, FAQ or support link on the home page', help ? 1 : 0,
    help ? `Found: "${short(help.text || help.href, 40)}"` : 'No link to help, FAQ, support or documentation on the home page.',
    'Link a help or FAQ page from the header or footer.', 'medium')

  // Scores
  const lenses = LENSES.map(([id, name, weight]) => {
    const own = checks.filter((c) => c.lens === id && c.score != null)
    const total = own.reduce((n, c) => n + c.weight, 0)
    return { id, name, weight, score: total ? Math.round((100 * own.reduce((n, c) => n + c.weight * c.score, 0)) / total) : null, total }
  })
  const measured = lenses.filter((l) => l.score != null)
  const score = Math.round(measured.reduce((n, l) => n + l.score * l.weight, 0) / measured.reduce((n, l) => n + l.weight, 0))
  const byId = Object.fromEntries(lenses.map((l) => [l.id, l]))
  const fixes = checks.filter((c) => c.score != null && c.score < 1).map((c) => {
    const l = byId[c.lens]
    return { id: c.id, area: l.name, title: c.title, evidence: c.evidence, fix: c.fix, effort: c.effort,
      lost: Math.round((10 * l.weight * c.weight * (1 - c.score)) / l.total) / 10 }
  }).sort((a, b) => b.lost - a.lost)
  return {
    version: VERSION, score, lenses: lenses.map(({ id, name, score }) => ({ id, name, score })), fixes,
    passed: checks.filter((c) => c.score === 1).length, checks: checks.filter((c) => c.score != null).length,
    pages: pages.length, linksChecked: site.linksChecked,
    lowText: pages.filter(scripted).length,
  }
}
