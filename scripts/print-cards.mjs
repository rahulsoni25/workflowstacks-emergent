#!/usr/bin/env node
// Print files for the two Talking Code business cards:
//   FLUO01  Rahul Soni, FluoDigital  → plays the Digital Twin film (/ai-avatar)
//   AST01   AST Digital Print Center → plays AST's 9:16 film
//
// Each card: 90 × 55 mm trim with 3 mm bleed (96 × 61 mm pages), front and
// back, as a print PDF plus PNG previews, written to docs/cards/.
// The QR encodes https://workflowstacks.com/t/<CODE>?src=card, the same link
// /api/talk/qr/<CODE>?src=card produces (error correction H).
//
// Run (needs Playwright with Chromium, as in Claude Code cloud sessions):
//   node scripts/print-cards.mjs
// Stills are frames from the films, in docs/cards/src/ (see docs/cards/README.md).
import { readFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import QRCode from 'qrcode'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const OUT = 'docs/cards'
const SITE = 'https://workflowstacks.com'
mkdirSync(OUT, { recursive: true })

const img = (p) => `data:image/jpeg;base64,${readFileSync(p).toString('base64')}`
const qr = (code) => QRCode.toString(`${SITE}/t/${code}?src=card`, { type: 'svg', errorCorrectionLevel: 'H', margin: 0, color: { dark: '#000000', light: '#ffffff' } })

const CARDS = [
  {
    code: 'FLUO01',
    accent: '#E63279', // the underline in the film's title card
    still: img(`${OUT}/src/fluo01-still.jpg`),
    film: 'Digital Twin', filmNote: 'A FluoDigital original', dur: '0:38 film', aiLabel: true,
    // What the scan page offers (lib/talk.js BUILTIN_CODES.FLUO01).
    does: 'Watch · Save contact · WhatsApp',
    // Details from public/sites/rahul/rahul-soni.vcf
    front: `
      <div class="kicker">FLUODIGITAL</div>
      <div class="name">Rahul Soni</div>
      <div class="bar"></div>
      <div class="role">Founder &amp; Director, FluoDigital</div>
      <div class="lines">
        <div>+971 52 208 6253 <span>UAE</span></div>
        <div>+91 97697 20732 <span>India</span></div>
        <div>rahul@fluodigital.com</div>
        <div>fluodigital.com · Dubai Silicon Oasis</div>
      </div>`,
  },
  {
    code: 'AST01',
    accent: '#EAC26D', // the gold of "DREAMS" in AST's film
    still: img(`${OUT}/src/ast01-still.jpg`),
    film: 'AST Digital Print Center', filmNote: 'A film by FluoDigital', dur: '0:30 film', aiLabel: false,
    // AST01 has the video and one button (Visit astuae.com).
    does: 'Watch · Visit astuae.com',
    // Header and tagline are from AST's own film poster; no phone or email
    // is on file for AST, so none is printed.
    front: `
      <img class="hdr" src="${img(`${OUT}/src/ast01-header.jpg`)}" alt=""><div class="fade"></div>
      <div class="tag">
        <div class="t1">WE PRINT YOUR</div>
        <div class="t2">DREAMS</div>
        <div class="t3">where colors speak.</div>
      </div>
      <div class="lines ast"><div class="web">astuae.com</div><div class="cmy"><i></i><i></i><i></i></div></div>`,
  },
]

const css = (accent) => `
@page{size:96mm 61mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#000}
body{font-family:Inter,"DejaVu Sans",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.card{width:96mm;height:61mm;position:relative;overflow:hidden;background:#0b0b0d;color:#fff;page-break-after:always}
/* trim is 3 mm in; keep text 4 mm inside the trim (7 mm from the page edge) */
.kicker{position:absolute;left:7mm;top:8mm;font-size:5.6pt;letter-spacing:.42em;font-weight:600;color:rgba(255,255,255,.72)}
.name{position:absolute;left:7mm;top:12.6mm;font-size:17pt;font-weight:800;letter-spacing:-.01em}
.bar{position:absolute;left:7.2mm;top:21.4mm;width:13mm;height:.7mm;background:${accent}}
.role{position:absolute;left:7mm;top:23.6mm;font-size:7.2pt;color:rgba(255,255,255,.78)}
.lines{position:absolute;left:7mm;bottom:7.4mm;font-size:6.9pt;line-height:1.55;color:#fff}
.lines span{color:rgba(255,255,255,.55);font-size:5.8pt;margin-left:1mm}
.hint{position:absolute;right:7mm;bottom:7.4mm;display:flex;align-items:center;gap:1.4mm;font-size:5.8pt;font-weight:700;color:#0b0b0d;background:${accent};border-radius:10mm;padding:1.3mm 2.6mm 1.3mm 2mm}
.hint b{width:0;height:0;border-left:1.7mm solid #0b0b0d;border-top:1.1mm solid transparent;border-bottom:1.1mm solid transparent}
.hdr{position:absolute;left:0;top:0;width:96mm;height:25mm;object-fit:cover}
.fade{position:absolute;left:0;top:22.4mm;width:96mm;height:2.8mm;background:linear-gradient(rgba(11,11,13,0),#0b0b0d)}
.tag{position:absolute;left:7mm;top:26.5mm}
.tag .t1{font-size:7.4pt;font-weight:800;letter-spacing:.04em}
.tag .t2{font-size:19pt;font-weight:800;line-height:1;color:${accent};letter-spacing:.01em;margin-top:.3mm}
.tag .t3{font-family:"DejaVu Serif",Georgia,serif;font-style:italic;font-size:8pt;margin-top:.8mm}
.lines.ast{display:flex;align-items:center;gap:2.4mm}
.web{font-size:8.6pt;font-weight:700;letter-spacing:.01em}
.cmy{display:flex;gap:.8mm}.cmy i{display:block;width:4mm;height:.7mm}
.cmy i:nth-child(1){background:#36ABE0}.cmy i:nth-child(2){background:#DA4887}.cmy i:nth-child(3){background:#F0EB5C}
/* back */
.still{position:absolute;left:0;top:0;width:41mm;height:61mm;object-fit:cover}
.shade{position:absolute;left:0;bottom:0;width:41mm;height:30mm;background:linear-gradient(rgba(11,11,13,0),rgba(11,11,13,.92))}
.ai{position:absolute;left:7mm;top:7mm;font-size:5.2pt;font-weight:700;letter-spacing:.06em;background:rgba(0,0,0,.55);border:.2mm solid rgba(255,255,255,.5);border-radius:5mm;padding:.7mm 1.8mm}
.film{position:absolute;left:7mm;bottom:7mm;right:62mm;display:flex;align-items:center;gap:2mm}
.play{flex:0 0 auto;width:7mm;height:7mm;border-radius:50%;background:${accent};display:grid;place-items:center}
.play b{width:0;height:0;margin-left:.5mm;border-left:2.2mm solid #0b0b0d;border-top:1.4mm solid transparent;border-bottom:1.4mm solid transparent}
.film .ft{font-size:7.2pt;font-weight:800;line-height:1.15}
.film .fn{font-size:5.2pt;color:rgba(255,255,255,.78);margin-top:.4mm}
.side{position:absolute;left:41mm;right:3mm;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.scan{font-size:5.8pt;font-weight:800;letter-spacing:.38em;color:${accent};margin-left:.38em}
.talks{font-size:11pt;font-weight:800;margin-top:.8mm}
.qr{width:25mm;height:25mm;background:#fff;border-radius:2mm;padding:2.4mm;margin-top:2.6mm}
.qr svg{width:100%;height:100%;display:block}
.url{font-size:5.6pt;color:rgba(255,255,255,.8);margin-top:2mm;letter-spacing:.01em}
.does{font-size:5.2pt;color:rgba(255,255,255,.6);margin-top:.6mm}
`

function page(card, qrSvg, side) {
  const front = `<section class="card">${card.front}
    <div class="hint"><b></b>Scan the back</div></section>`
  const back = `<section class="card">
    <img class="still" src="${card.still}" alt=""><div class="shade"></div>
    ${card.aiLabel ? '<div class="ai">AI TWIN</div>' : ''}
    <div class="film"><div class="play"><b></b></div><div><div class="ft">${card.film}</div><div class="fn">${card.filmNote}<br>${card.dur}</div></div></div>
    <div class="side">
      <div class="scan">SCAN ME</div>
      <div class="talks">This card talks.</div>
      <div class="qr">${qrSvg}</div>
      <div class="url">workflowstacks.com/t/${card.code}</div>
      <div class="does">${card.does}</div>
    </div></section>`
  const body = side === 'front' ? front : side === 'back' ? back : front + back
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css(card.accent)}</style></head><body>${body}</body></html>`
}

const browser = await chromium.launch()
for (const card of CARDS) {
  const svg = await qr(card.code)
  const html = page(card, svg, 'both')
  const p = await browser.newPage()
  await p.setContent(html, { waitUntil: 'load' })
  await p.pdf({ path: `${OUT}/${card.code.toLowerCase()}-card-print.pdf`, preferCSSPageSize: true, printBackground: true, pageRanges: '1-2' })
  for (const side of ['front', 'back']) {
    // Preview at 600 dpi-ish: 96 mm ≈ 363 CSS px; scale 4 → 1452 px wide.
    const v = await browser.newPage({ viewport: { width: 363, height: 231 }, deviceScaleFactor: 4 })
    await v.setContent(page(card, svg, side), { waitUntil: 'load' })
    await v.screenshot({ path: `${OUT}/${card.code.toLowerCase()}-${side}.png`, clip: { x: 0, y: 0, width: 362.83, height: 230.55 } })
    await v.close()
  }
  await p.close()
}
await browser.close()
console.log('Wrote', CARDS.map((c) => c.code).join(', '), 'to', OUT)
