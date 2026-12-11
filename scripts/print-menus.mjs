#!/usr/bin/env node
// Print files for the talking-menu sample (MENU01, "Demo Kitchen", a made-up
// restaurant; every piece says it is a sample):
//   menu-a4      A4 menu, 210 × 297 mm trim, QR → /t/MENU01?src=menu-a4
//   table-card   A6 table card, 105 × 148 mm trim, QR → /t/MENU01?src=table-card
// Each has 3 mm bleed on every side, as a print PDF plus a PNG preview, in
// docs/menus/, and a JPEG plus a copy of the PDF (for download) for the sales
// page in public/sites/print-that-talks/menus/. The `src` tag lets the scan report
// tell the pieces apart.
//
// The dishes are read from MENU01 in lib/talk.js, so the print matches the
// phone page. The format is the one lib/talk.js parseMenu reads:
// "# Section" lines and "name | description | price | tags" lines.
//
// Fonts: Instrument Serif, Archivo and IBM Plex Mono from Google Fonts (the Print That Talks
// page's fonts, SIL Open Font License), loaded at build time and embedded in
// the PDF. Needs Playwright with Chromium and network access to
// fonts.googleapis.com. Run: node scripts/print-menus.mjs
import { readFileSync, mkdirSync, copyFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import QRCode from 'qrcode'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const OUT = 'docs/menus'
const WEB = 'public/sites/print-that-talks/menus'
const SITE = 'https://workflowstacks.com'
mkdirSync(OUT, { recursive: true })
mkdirSync(WEB, { recursive: true })

// MENU01's English menu, straight from lib/talk.js.
const talk = readFileSync('lib/talk.js', 'utf8')
const block = talk.slice(talk.indexOf('  MENU01: {'))
const menuText = /menu: \{\s*en: `([^`]*)`/.exec(block)?.[1]
if (!menuText) throw new Error('MENU01 menu not found in lib/talk.js')
const sections = []
for (const line of menuText.split('\n').map((l) => l.trim()).filter(Boolean)) {
  if (line.startsWith('#')) { sections.push({ name: line.replace(/^#+/, '').trim(), items: [] }); continue }
  const [name, desc = '', price = '', tags = ''] = line.split('|').map((p) => p.trim())
  sections.at(-1).items.push({ name, desc, price, tags: tags.split(',').map((t) => t.trim()).filter(Boolean) })
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const qr = (src) => QRCode.toString(`${SITE}/t/MENU01?src=${src}`, { type: 'svg', errorCorrectionLevel: 'H', margin: 0, color: { dark: '#14111C', light: '#ffffff' } })

// Printed marks for the tags (legend on the page). Popular and New are words.
const MARKS = { veg: 'V', vegan: 'VG', gf: 'GF', nuts: 'N', dairy: 'D', spicy: 'S', chef: '★' }
const mark = (t) => (MARKS[t] ? `<i class="m${t === 'chef' ? ' star' : ''}">${MARKS[t]}</i>` : '')
const word = (t) => (t === 'new' ? '<em class="w">New</em>' : t === 'popular' ? '<em class="w">Popular</em>' : '')

const FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500&family=Instrument+Serif:ital@0;1&display=block">'
const BASE = `
:root{--ground:#F4EEE6;--ink:#14111C;--muted:#4E4760;--amber:#8F4E0C;--tally:#FF4A1C;--line:rgba(20,17,28,.16)}
*{box-sizing:border-box;margin:0;padding:0}
html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Archivo,"DejaVu Sans",sans-serif;color:var(--ink)}
.serif{font-family:"Instrument Serif","DejaVu Serif",Georgia,serif;font-weight:400}
.mono{font-family:"IBM Plex Mono",ui-monospace,monospace;letter-spacing:.18em;text-transform:uppercase}
.qrbox{background:#fff;border-radius:2mm}
.qrbox svg{display:block;width:100%;height:100%}
`

// ---------------------------------------------------------------- A4 menu
const dish = (d) => `<div class="dish">
<div class="row"><span class="dn">${esc(d.name)}</span><span class="dots"></span><span class="dp">${esc(d.price)}</span></div>
<div class="dd">${esc(d.desc)}<span class="tags">${d.tags.map(mark).join('')}${d.tags.map(word).join('')}</span></div></div>`
const section = (s) => `<section><h2 class="serif">${esc(s.name)}</h2>${s.items.map(dish).join('')}</section>`
const left = sections.slice(0, 2), right = sections.slice(2)

const a4 = `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>${BASE}
@page{size:216mm 303mm;margin:0}
.page{width:216mm;height:303mm;position:relative;overflow:hidden;background:var(--ground)}
.in{position:absolute;left:17mm;right:17mm;top:16mm;bottom:15mm;display:flex;flex-direction:column}
.eyebrow{font-size:7.2pt;color:var(--amber)}
h1{font-size:58pt;line-height:.95;letter-spacing:-.015em;margin-top:3mm}
.sub{font-size:15pt;font-style:italic;color:var(--muted);margin-top:1.5mm}
.rule{height:.35mm;background:var(--ink);margin:6mm 0 1mm}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:12mm;flex:1}
.cols>div{display:flex;flex-direction:column}
section{margin-top:6.5mm}
h2{font-size:28pt;line-height:1;margin-bottom:2.4mm;color:var(--amber)}
.dish{padding:3mm 0;border-bottom:.2mm solid var(--line)}
.row{display:flex;align-items:baseline;gap:2mm}
.dn{font-weight:600;font-size:11.6pt}
.dots{flex:1;border-bottom:.3mm dotted rgba(20,17,28,.35);transform:translateY(-1mm)}
.dp{font-weight:600;font-size:11.6pt;font-variant-numeric:tabular-nums}
.dd{font-size:9.2pt;color:var(--muted);margin-top:.8mm;line-height:1.4}
.tags{display:inline-flex;gap:1mm;margin-left:1.6mm;vertical-align:.2mm}
.m{font-style:normal;font-weight:700;font-size:6.2pt;border:.25mm solid var(--ink);border-radius:1mm;padding:.1mm .8mm;color:var(--ink)}
.m.star{border-color:var(--amber);color:var(--amber)}
.w{font-style:italic;font-family:"Instrument Serif",serif;font-size:10pt;color:var(--tally)}
.talk{margin-top:auto;background:var(--ink);color:var(--ground);border-radius:3mm;padding:5mm;display:flex;gap:5mm;align-items:center}
.talk .qrbox{width:31mm;height:31mm;padding:2.2mm;flex:0 0 auto}
.talk h3{font-size:22pt;line-height:1;font-style:italic}
.talk p{font-size:8.6pt;line-height:1.45;margin-top:2mm;color:rgba(244,238,230,.82)}
.talk .mono{font-size:6.4pt;color:var(--tally);margin-top:2.4mm}
.foot{margin-top:7mm;border-top:.35mm solid var(--ink);padding-top:2.6mm;display:grid;grid-template-columns:1.7fr 1fr;gap:8mm;font-size:7pt;color:var(--muted);line-height:1.55}
.foot b{color:var(--ink)}
</style></head><body><div class="page"><div class="in">
<div class="eyebrow mono">Sample menu · Print That Talks</div>
<h1 class="serif">Demo Kitchen</h1>
<div class="sub serif">A menu that talks back</div>
<div class="rule"></div>
<div class="cols">
<div>${left.map(section).join('')}</div>
<div>${right.map(section).join('')}
<div class="talk"><div class="qrbox">${await qr('menu-a4')}</div><div>
<h3 class="serif">This menu talks.</h3>
<p>Point your phone camera here: a video welcome, dish clips, allergen filters, and ordering on WhatsApp.</p>
<div class="mono">No app needed</div></div></div></div>
</div>
<div class="foot"><div><b>V</b> vegetarian · <b>VG</b> vegan · <b>GF</b> gluten-free · <b>N</b> contains nuts · <b>D</b> contains dairy · <b>S</b> spicy · <b>★</b> chef's pick<br>Allergies? Please tell your server before you order. Prices in AED.</div>
<div style="text-align:right">Sample menu: Demo Kitchen is not a real restaurant,<br>and the dishes and prices are examples.<br><b>Print That Talks</b> by WorkflowStacks · Powered by FluoDigital</div></div>
</div></div></body></html>`

// ----------------------------------------------------------- A6 table card
const card = `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>${BASE}
@page{size:111mm 154mm;margin:0}
.page{width:111mm;height:154mm;position:relative;overflow:hidden;background:var(--ink);color:var(--ground)}
.in{position:absolute;left:10mm;right:10mm;top:11mm;bottom:9mm;display:flex;flex-direction:column;align-items:center;text-align:center}
.eyebrow{font-size:6.4pt;color:var(--tally)}
.name{font-size:13pt;font-weight:600;margin-top:2.4mm;letter-spacing:.01em}
h1{font-size:42pt;line-height:.95;font-style:italic;margin-top:4mm}
.qrbox{width:58mm;height:58mm;padding:3.8mm;margin-top:7mm}
.cam{font-size:9pt;margin-top:3.6mm;color:rgba(244,238,230,.85)}
.does{display:grid;grid-template-columns:1fr 1fr;gap:2mm 5mm;margin-top:6mm;font-size:8.4pt;font-weight:600;text-align:left}
.does span::before{content:"";display:inline-block;width:1.6mm;height:1.6mm;border-radius:50%;background:var(--tally);margin-right:1.8mm;vertical-align:.3mm}
.foot{margin-top:auto;font-size:5.8pt;line-height:1.5;color:rgba(244,238,230,.6)}
</style></head><body><div class="page"><div class="in">
<div class="eyebrow mono">Sample · Print That Talks</div>
<div class="name">Demo Kitchen</div>
<h1 class="serif">Our menu talks.</h1>
<div class="qrbox">${await qr('table-card')}</div>
<div class="cam">Point your phone camera at the code. No app needed.</div>
<div class="does"><span>Watch the welcome</span><span>See every dish</span><span>Filter allergens</span><span>Order on WhatsApp</span></div>
<div class="foot">Sample table card: Demo Kitchen is not a real restaurant.<br>Print That Talks by WorkflowStacks · Powered by FluoDigital</div>
</div></div></body></html>`

const PIECES = [
  // [file, html, page size in mm, preview px width]
  ['menu-a4', a4, [216, 303], 1400],
  ['table-card', card, [111, 154], 900],
]
const browser = await chromium.launch()
for (const [name, html, [w, h], px] of PIECES) {
  const p = await browser.newPage()
  await p.setContent(html, { waitUntil: 'networkidle' })
  await p.evaluate(() => document.fonts.ready)
  await p.pdf({ path: `${OUT}/${name}-print.pdf`, preferCSSPageSize: true, printBackground: true })
  copyFileSync(`${OUT}/${name}-print.pdf`, `${WEB}/${name}-print.pdf`)
  // Preview: the same page at `px` wide (bleed included).
  const scale = px / (w * 96 / 25.4)
  const v = await browser.newPage({ viewport: { width: Math.round(w * 96 / 25.4), height: Math.round(h * 96 / 25.4) }, deviceScaleFactor: scale })
  await v.setContent(html, { waitUntil: 'networkidle' })
  await v.evaluate(() => document.fonts.ready)
  await v.screenshot({ path: `${OUT}/${name}.png` })
  await v.screenshot({ path: `${WEB}/${name}.jpg`, type: 'jpeg', quality: 82 })
  await v.close(); await p.close()
  console.log('made', name)
}
await browser.close()
