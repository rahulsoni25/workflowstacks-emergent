#!/usr/bin/env node
// Visiting cards in the voice-note design: front = who you are and how to
// reach you, plus a phone-style notification that makes people turn the card
// over; back = the voice note with the QR.
//
//   FLUO01  Rahul Soni, FluoDigital   details, both titles and the tagline
//           from public/sites/rahul/rahul-soni.vcf
//   AST01   AST Digital Print Center  colours, font, logo and contact details
//           from astuae.com (read 2026-12-07); tagline from AST's film
//
// 90 × 55 mm trim, 3 mm bleed (96 × 61 mm pages), text at least 4 mm inside
// the trim. The QR opens https://workflowstacks.com/t/<CODE>?src=voice-card
// (its own source, so the report can tell it from the first card's "card").
//
// Output, in docs/cards/voice/: <code>-voice-card-print.pdf (page 1 front,
// page 2 back), <code>-front.png, <code>-back.png, voice-cards-preview.png,
// links.json. Check the QRs: python3 scripts/qr-check.py
//
// Run (Playwright with Chromium, as print-cards.mjs): node scripts/voice-cards.mjs
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { qrSvg, playLogo } from './lib/qr-art.mjs'
import { poppinsCss } from './lib/fonts.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const SRC = 'docs/cards/src'
const OUT = 'docs/cards/voice'
const SITE = 'https://workflowstacks.com'
const SOURCE = 'voice-card'
mkdirSync(OUT, { recursive: true })

const img = (p) => `data:image/${p.endsWith('.png') ? 'png' : 'jpeg'};base64,${readFileSync(p).toString('base64')}`
const wave = (f) => JSON.parse(readFileSync(`${SRC}/${f}`, 'utf8')).levels
const INK = '#141116'

// AST's palette, measured from astuae.com on 2026-12-07: indigo from the
// site's top bar, search button and menu (its CSS and the rendered page);
// cyan, magenta and yellow are the median colours of the logo's three
// swooshes (wp-content/uploads/2022/11/headlogo.png). Font: Poppins, as the site.
const AST = { indigo: '#241F59', cyan: '#35B2E5', magenta: '#E64E94', yellow: '#FAEE64' }

const CARDS = [
  {
    code: 'FLUO01', accent: '#E63279', onAccent: '#fff', bars: '#E63279', eye: '#E63279',
    glow: 'rgba(230,50,121,.30)', tint: '#f5f1f3',
    avatar: img(`${SRC}/fluo01-talking.jpg`), avatarPos: '50% 38%',
    who: 'Rahul Soni', whoSub: 'AI twin', dur: '0:38', wave: wave('fluo01-wave.json'),
    // What the scan page offers (lib/talk.js BUILTIN_CODES.FLUO01).
    does: 'Watch · Save contact · WhatsApp',
    front: `
      <div class="kicker">FLUODIGITAL</div>
      <div class="motto">“Jo dikhta hai, woh bikta hai.”</div>
      <div class="name">Rahul Soni</div>
      <div class="bar"></div>
      <div class="role">Founder &amp; Director, FluoDigital<br>Founder, WorkflowStacks</div>
      <div class="lines">
        <div>+971 52 208 6253 <span>UAE</span></div>
        <div>+91 97697 20732 <span>India</span></div>
        <div>rahul@fluodigital.com</div>
        <div>fluodigital.com · Dubai Silicon Oasis</div>
      </div>`,
  },
  {
    code: 'AST01', accent: AST.cyan, onAccent: AST.indigo, bars: AST.cyan, eye: AST.indigo, ink: AST.indigo,
    glow: 'rgba(53,178,229,.26)', tint: '#eef0f7', base: AST.indigo, font: 'Poppins',
    avatar: img(`${SRC}/ast-logo.png`), avatarPos: '50% 50%', avatarFit: 'contain', avatarBg: '#fff',
    who: 'AST', whoSub: 'Dubai', dur: '0:30', wave: wave('ast01-wave.json'),
    does: 'Watch · Save contact · WhatsApp',
    // Logo: astuae.com's footer logo (white letters, made for this indigo).
    // Name, title, email and photo: from the owner (2026-12-07). Tagline:
    // AST's film. Phone and address: astuae.com header and footer
    // ("Shop No : 01, Arcade Building, Near Al Garhoud Metro Station").
    front: `
      <img class="astlogo" src="${img(`${SRC}/ast-logo-white.png`)}" alt="AST">
      <div class="face"><img src="${img(`${SRC}/ast01-rajasekar.jpg`)}" alt=""></div>
      <div class="cmy"><i></i><i></i><i></i></div>
      <div class="who">
        <div class="nm">Rajasekar</div>
        <div class="ti">Business Development Manager</div>
      </div>
      <div class="tag">
        <div class="t1">WE PRINT YOUR <span class="t2">DREAMS</span></div>
        <div class="t3">where colors speak.</div>
      </div>
      <div class="lines">
        <div>+971 55 508 3438</div>
        <div>rajasekar@astuae.com · astuae.com</div>
        <div class="addr">Shop No. 01, Arcade Building,<br>Near Al Garhoud Metro Station, Dubai</div>
      </div>`,
    extraCss: `
.astlogo{position:absolute;left:6.4mm;top:6.4mm;height:10mm}
.cmy{position:absolute;left:7mm;top:18mm;display:flex;gap:.8mm}.cmy i{display:block;width:4mm;height:.7mm}
.cmy i:nth-child(1){background:${AST.cyan}}.cmy i:nth-child(2){background:${AST.magenta}}.cmy i:nth-child(3){background:${AST.yellow}}
.face{position:absolute;right:7mm;top:6.4mm;width:21mm;height:21mm;border-radius:50%;padding:.55mm;background:conic-gradient(from 210deg,${AST.cyan},${AST.magenta},${AST.yellow},${AST.cyan})}
.face img{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover;border:.6mm solid ${AST.indigo}}
.who{position:absolute;left:7mm;top:19.4mm}
.who .nm{font-size:15pt;font-weight:800;line-height:1.1;letter-spacing:-.005em}
.who .ti{font-size:7.2pt;font-weight:600;color:${AST.cyan};letter-spacing:.03em;margin-top:.3mm}
.tag{position:absolute;left:7mm;top:30.8mm}
.tag .t1{font-size:6.6pt;font-weight:700;letter-spacing:.06em}
.tag .t2{font-weight:800;background:linear-gradient(90deg,${AST.cyan},${AST.magenta} 55%,${AST.yellow});-webkit-background-clip:text;background-clip:text;color:transparent}
.tag .t3{font-style:italic;font-size:6.2pt;color:rgba(255,255,255,.8);margin-top:.1mm}
.lines{font-size:6.6pt;line-height:1.5}
.lines .addr{font-size:6pt;color:rgba(255,255,255,.72);line-height:1.4;margin-top:.3mm}
.note{width:34mm}.note .s{white-space:nowrap;font-size:5.2pt}`,
  },
]

const link = (c) => `${SITE}/t/${c.code}?src=${SOURCE}`
const bars = (c, h) => c.wave.map((v) => `<i style="height:${(0.5 + v * h).toFixed(2)}mm"></i>`).join('')
const play = (c, size) => `<span class="pb" style="width:${size}mm;height:${size}mm"><b style="border-left-color:${c.onAccent}"></b></span>`
const turn = `<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/></svg>`

const css = (c) => `
@page{size:96mm 61mm;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
${c.font === 'Poppins' ? poppinsCss() : ''}
html,body{background:#000}
body{font-family:${c.font || 'Inter'},"DejaVu Sans",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.card{width:96mm;height:61mm;position:relative;overflow:hidden;color:#fff;page-break-after:always;
  background:radial-gradient(circle at 92% -10%,${c.glow},transparent 55%),radial-gradient(rgba(255,255,255,.07) .16mm,transparent .2mm) 0 0/2.6mm 2.6mm,${c.base || '#0f0d12'}}
.ab{position:absolute}
/* front: trim is 3 mm in; text sits at least 4 mm inside it (7 mm from the edge) */
.kicker{position:absolute;left:7mm;top:8mm;font-size:5.6pt;letter-spacing:.42em;font-weight:600;color:rgba(255,255,255,.72)}
.name{position:absolute;left:7mm;top:12.6mm;font-size:17pt;font-weight:800;letter-spacing:-.01em}
.bar{position:absolute;left:7.2mm;top:21.4mm;width:13mm;height:.7mm;background:${c.accent}}
.role{position:absolute;left:7mm;top:23.6mm;font-size:7.2pt;line-height:1.45;color:rgba(255,255,255,.78)}
.motto{position:absolute;right:7mm;top:7.6mm;font-family:"DejaVu Serif",Georgia,serif;font-style:italic;font-size:7pt;color:rgba(255,255,255,.8)}
.lines{position:absolute;left:7mm;bottom:7.4mm;font-size:6.9pt;line-height:1.55;color:#fff}
.lines span{color:rgba(255,255,255,.55);font-size:5.8pt;margin-left:1mm}
/* the notification on the front */
.note{position:absolute;right:7mm;bottom:7mm;width:31mm;background:rgba(255,255,255,.09);border:.2mm solid rgba(255,255,255,.16);border-radius:2.6mm;padding:1.8mm 2mm 1.7mm}
.note .top{display:flex;align-items:center;gap:1.5mm}
.note img,.bubble .hd img{border-radius:50%;object-fit:${c.avatarFit || 'cover'};object-position:${c.avatarPos};background:${c.avatarBg || '#111'};flex:none}
.note img{width:5mm;height:5mm}
.note b{display:block;font-size:6pt;font-weight:800;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:21mm}
.note .s{font-size:5.4pt;color:rgba(255,255,255,.66);line-height:1.2}
.note .vn{display:flex;align-items:center;gap:1.3mm;margin-top:1.4mm}
.note .w{flex:1;display:flex;align-items:center;justify-content:space-between;height:3.6mm}
.note .w i{width:.3mm;border-radius:.15mm;background:${c.accent}}
.note .d{font-size:5.4pt;font-weight:700;color:rgba(255,255,255,.75);font-variant-numeric:tabular-nums}
.note .go{display:flex;align-items:center;gap:.9mm;margin-top:1.3mm;font-size:5.8pt;font-weight:800;color:${c.accent}}
.pb{flex:none;border-radius:50%;background:${c.accent};display:grid;place-items:center}
.pb b{width:0;height:0;margin-left:.35mm;border-left:1.5mm solid #fff;border-top:.95mm solid transparent;border-bottom:.95mm solid transparent}
/* back */
.bubble{position:absolute;left:7mm;top:7mm;width:37mm;background:#fff;color:#111;border-radius:3.2mm 3.2mm 3.2mm .8mm;padding:2.2mm 2.2mm 2.2mm}
.bubble:after{content:"";position:absolute;left:-1.6mm;bottom:0;width:2.6mm;height:2.6mm;background:#fff;clip-path:polygon(100% 0,100% 100%,0 100%)}
.bubble .hd{display:flex;align-items:center;gap:1.4mm;height:4.6mm}
.bubble .hd img{width:4.6mm;height:4.6mm;${c.avatarBg ? 'border:.15mm solid #e3e3ea;' : ''}}
.bubble .hd b{font-size:6.2pt;font-weight:800;white-space:nowrap}
.bubble .hd span{font-size:5.2pt;color:#777;margin-left:auto}
.bubble .qr{width:30mm;height:30mm;margin:1.2mm auto}
.bubble .qr svg{width:100%;height:100%;display:block}
.bubble .vn{display:flex;align-items:center;gap:1.4mm;background:${c.tint};border-radius:3mm;padding:.8mm 1.8mm .8mm .8mm}
.bubble .w{flex:1;display:flex;align-items:center;justify-content:space-between;height:3.6mm}
.bubble .w i{width:.3mm;border-radius:.15mm;background:${c.bars}}
.bubble .d{font-size:5.6pt;font-weight:700;color:#555;font-variant-numeric:tabular-nums}
.side{position:absolute;left:49mm;right:7mm;top:7mm;bottom:7mm;display:flex;flex-direction:column;justify-content:center}
.pill{align-self:flex-start;display:flex;align-items:center;gap:1mm;font-size:5.8pt;font-weight:600;background:rgba(255,255,255,.1);border-radius:3mm;padding:.8mm 2mm}
.pill i{width:1.2mm;height:1.2mm;border-radius:50%;background:${c.accent}}
.h{font-size:12.5pt;font-weight:800;line-height:1.08;letter-spacing:-.02em;margin-top:2.4mm}
.h em{font-style:normal;color:${c.accent}}
.how{font-size:6pt;color:rgba(255,255,255,.72);margin-top:2mm;line-height:1.35}
.url{font-size:5.8pt;color:rgba(255,255,255,.82);margin-top:2.6mm}
.does{font-size:5.4pt;color:rgba(255,255,255,.55);margin-top:.6mm}
${c.extraCss || ''}
`

function sides(c) {
  const qr = qrSvg(link(c), {
    id: c.code, style: 'dots', ink: c.ink || INK, eye: c.eye, eyeIn: c.ink || INK, eyeShape: 'leaf', knock: 9,
    logo: playLogo(c.accent, c.onAccent), bg: '#fff', quiet: 3,
  })
  const front = `<section class="card">${c.front}
    <div class="note">
      <div class="top"><img src="${c.avatar}" alt=""><div><b>${c.who}</b><div class="s">sent you a voice note</div></div></div>
      <div class="vn">${play(c, 3.6)}<div class="w">${bars(c, 3)}</div><span class="d">${c.dur}</span></div>
      <div class="go">Turn over to play ${turn}</div>
    </div></section>`
  const back = `<section class="card">
    <div class="bubble">
      <div class="hd"><img src="${c.avatar}" alt=""><b>${c.who}</b><span>${c.whoSub}</span></div>
      <div class="qr">${qr}</div>
      <div class="vn">${play(c, 3.8)}<div class="w">${bars(c, 3)}</div><span class="d">${c.dur}</span></div>
    </div>
    <div class="side">
      <span class="pill"><i></i>1 new voice note</span>
      <div class="h">Your camera is<br>the <em>play button.</em></div>
      <div class="how">Point your phone camera at the code and tap the link.</div>
      <div class="url">workflowstacks.com/t/${c.code}</div>
      <div class="does">${c.does}</div>
    </div></section>`
  return { front, back }
}
const html = (c, body) => `<!doctype html><html><head><meta charset="utf-8"><style>${css(c)}</style></head><body>${body}</body></html>`

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 4, viewport: { width: 400, height: 260 } })
for (const c of CARDS) {
  const s = sides(c)
  const base = `${OUT}/${c.code.toLowerCase()}`
  for (const side of ['front', 'back']) {
    await page.setContent(html(c, s[side]), { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    await page.locator('.card').screenshot({ path: `${base}-${side}.png` })
  }
  await page.setContent(html(c, s.front + s.back), { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.pdf({ path: `${base}-voice-card-print.pdf`, preferCSSPageSize: true, printBackground: true })
  console.log(`${base}-voice-card-print.pdf  ${link(c)}`)
}
await browser.close()

// Preview sheet from the PNGs (front | back, one card per row).
const sheet = await chromium.launch()
const sp = await sheet.newPage({ viewport: { width: 1480, height: 960 } })
const png = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`
await sp.setContent(`<body style="margin:0;background:#e9e7e3"><div style="display:grid;grid-template-columns:720px 720px;gap:16px;padding:12px">${
  CARDS.flatMap((c) => ['front', 'back'].map((s) => `<img style="width:720px;display:block" src="${png(`${OUT}/${c.code.toLowerCase()}-${s}.png`)}">`)).join('')}</div></body>`)
await sp.screenshot({ path: `${OUT}/voice-cards-preview.png`, fullPage: true })
await sheet.close()

writeFileSync(`${OUT}/links.json`, JSON.stringify(CARDS.map((c) => ({
  design: `${c.code.toLowerCase()}-back`, code: c.code, title: 'Voice-note visiting card (back)', url: link(c), file: `${c.code.toLowerCase()}-back.png`,
})), null, 2) + '\n')
console.log('done')
