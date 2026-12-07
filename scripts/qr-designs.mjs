#!/usr/bin/env node
// Designer QR codes for Talking Codes (Print That Talks).
//
// Six concepts, each built on what the product does (paper that plays a
// video): a muted player, a voice note, a QR drawn as sound bars, a speech
// bubble, a print-shop press proof and a hazard label. Every QR encodes
// https://workflowstacks.com/t/<CODE>?src=<design> at error correction H, so
// the scan report (bySource) shows which design gets scanned most.
//
// Output, in docs/cards/qr/:
//   <design>.png      2160 × 2700 preview / social size
//   qr-designs.pdf    one 90 × 112.5 mm vector page per design, for print
//   qr-designs-preview.png  all six on one sheet
// Check every file before printing: python3 scripts/qr-check.py
//
// Run (needs Playwright with Chromium, as print-cards.mjs):
//   node scripts/qr-designs.mjs
// Inputs: docs/cards/src/fluo01-talking.jpg (frame at 12 s of
// digital-twin-film.mp4) and docs/cards/src/fluo01-wave.json (that film's
// audio level, one bar per 1/38 of its 38 s).
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import QRCode from 'qrcode'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const { getPositions } = require('qrcode/lib/core/alignment-pattern')

const SRC = 'docs/cards/src'
const OUT = 'docs/cards/qr'
const SITE = 'https://workflowstacks.com'
mkdirSync(OUT, { recursive: true })

const link = (code, src) => `${SITE}/t/${code}?src=${src}`
const img = (p) => `data:image/jpeg;base64,${readFileSync(p).toString('base64')}`
const WAVE = JSON.parse(readFileSync(`${SRC}/fluo01-wave.json`, 'utf8')).levels

const PINK = '#E63279' // FluoDigital: the underline in the film's title card
const GOLD = '#EAC26D' // AST: the gold of "DREAMS" in AST's film
const INK = '#141116'

// ---------------------------------------------------------------- QR drawing
const n3 = (v) => +v.toFixed(3)
// Rounded rectangle path; r is one radius or [tl, tr, br, bl].
function rr(x, y, w, h, r) {
  const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r]
  return `M${n3(x + a)} ${n3(y)}H${n3(x + w - b)}A${b} ${b} 0 0 1 ${n3(x + w)} ${n3(y + b)}` +
    `V${n3(y + h - c)}A${c} ${c} 0 0 1 ${n3(x + w - c)} ${n3(y + h)}H${n3(x + d)}` +
    `A${d} ${d} 0 0 1 ${n3(x)} ${n3(y + h - d)}V${n3(y + a)}A${a} ${a} 0 0 1 ${n3(x + a)} ${n3(y)}Z`
}

// Finder ("eye") shapes. k: 0 top-left, 1 top-right, 2 bottom-left. The leaf
// keeps its one sharp corner pointing at the centre of the code.
const EYES = {
  round: () => ({ o: 2.4, h: 1.6, i: 1.1 }),
  soft: () => ({ o: 1.3, h: 0.8, i: 0.55 }),
  square: () => ({ o: 0.12, h: 0.08, i: 0.08 }),
  leaf: (k) => {
    const s = (R, sharp) => { const a = [R, R, R, R]; a[[2, 3, 1][k]] = sharp; return a }
    return { o: s(2.6, 0.3), h: s(1.8, 0.2), i: s(1.2, 0.15) }
  },
}

function qrSvg(text, o) {
  const q = QRCode.create(text, { errorCorrectionLevel: 'H' })
  const n = q.modules.size
  const finders = [[0, 0], [0, n - 7], [n - 7, 0]]
  const aligns = getPositions(q.version)
  const inFinder = (r, c) => finders.some(([fr, fc]) => r >= fr && r < fr + 7 && c >= fc && c < fc + 7)
  const inAlign = (r, c) => aligns.some(([ar, ac]) => Math.abs(r - ar) <= 2 && Math.abs(c - ac) <= 2)
  // A logo sits in a k × k hole in the middle (error correction H rebuilds
  // the missing modules; qr-check.py confirms each design still reads).
  const k = o.knock || 0
  const k0 = (n - k) / 2
  const knocked = (r, c) => k && r >= k0 && r < k0 + k && c >= k0 && c < k0 + k
  const on = new Set()
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (q.modules.get(r, c) && !inFinder(r, c) && !inAlign(r, c) && !knocked(r, c)) on.add(r * n + c)
  }
  const cells = [...on].map((i) => [Math.floor(i / n), i % n])
  const id = o.id
  const ink = o.gradient ? `url(#${id}g)` : o.ink
  const eyeInk = o.eye || ink
  const eyeIn = o.eyeIn || eyeInk

  let data
  if (o.style === 'bars') {
    // Vertical runs of dark modules become one rounded bar: the code reads as
    // a sound meter.
    const parts = []
    for (let c = 0; c < n; c++) {
      for (let r = 0; r < n;) {
        if (!on.has(r * n + c)) { r++; continue }
        let e = r
        while (e + 1 < n && on.has((e + 1) * n + c)) e++
        parts.push(rr(c + 0.12, r + 0.07, 0.76, e - r + 1 - 0.14, 0.38))
        r = e + 1
      }
    }
    data = `<path d="${parts.join('')}" fill="${ink}"/>`
  } else if (o.style === 'cmy') {
    // Each module printed as cyan, magenta and yellow slightly off register.
    // Where all three overlap (most of the module) multiply makes black.
    const sq = cells.map(([r, c]) => rr(c + 0.05, r + 0.05, 0.9, 0.9, 0.16)).join('')
    data = `<g style="isolation:isolate">` +
      `<path d="${sq}" fill="#00AEEF" transform="translate(-.1 -.05)" style="mix-blend-mode:multiply"/>` +
      `<path d="${sq}" fill="#EC008C" transform="translate(.09 -.03)" style="mix-blend-mode:multiply"/>` +
      `<path d="${sq}" fill="#FFF200" transform="translate(.01 .1)" style="mix-blend-mode:multiply"/></g>`
  } else if (o.style === 'squircle') {
    data = `<path d="${cells.map(([r, c]) => rr(c + 0.07, r + 0.07, 0.86, 0.86, 0.3)).join('')}" fill="${ink}"/>`
  } else { // dots
    data = `<path d="${cells.map(([r, c]) => `M${c + 0.06} ${r + 0.5}a.44 .44 0 1 0 .88 0a.44 .44 0 1 0 -.88 0Z`).join('')}" fill="${ink}"/>`
  }

  const eyes = finders.map(([fr, fc], i) => {
    const R = EYES[o.eyeShape || 'round'](i)
    const ring = `${rr(fc, fr, 7, 7, R.o)}${rr(fc + 1, fr + 1, 5, 5, R.h)}`
    const ghost = o.eyeGhost
      ? `<g style="isolation:isolate"><path fill-rule="evenodd" d="${ring}" fill="#00AEEF" transform="translate(-.14 -.08)" style="mix-blend-mode:multiply"/>` +
        `<path fill-rule="evenodd" d="${ring}" fill="#EC008C" transform="translate(.13 .05)" style="mix-blend-mode:multiply"/></g>`
      : ''
    return `${ghost}<path fill-rule="evenodd" d="${ring}" fill="${eyeInk}"/><path d="${rr(fc + 2, fr + 2, 3, 3, R.i)}" fill="${eyeIn}"/>`
  }).join('')
  const alignInk = o.style === 'cmy' ? '#111' : ink
  const al = aligns.map(([ar, ac]) =>
    `<path fill-rule="evenodd" d="${rr(ac - 2, ar - 2, 5, 5, 1.1)}${rr(ac - 1, ar - 1, 3, 3, 0.5)}" fill="${alignInk}"/>` +
    `<circle cx="${ac + 0.5}" cy="${ar + 0.5}" r=".55" fill="${alignInk}"/>`).join('')
  const logo = o.logo ? `<g transform="translate(${n / 2} ${n / 2})">${o.logo}</g>` : ''
  const qz = o.quiet ?? 3
  const defs = o.gradient
    ? `<defs><linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${o.gradDir === 'v' ? 0 : n}" y2="${n}">` +
      `<stop offset="0" stop-color="${o.gradient[0]}"/><stop offset="1" stop-color="${o.gradient[1]}"/></linearGradient></defs>`
    : ''
  const bg = o.bg ? `<rect x="${-qz}" y="${-qz}" width="${n + 2 * qz}" height="${n + 2 * qz}" fill="${o.bg}"/>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-qz} ${-qz} ${n + 2 * qz} ${n + 2 * qz}" width="100%" height="100%">${defs}${bg}${data}${eyes}${al}${logo}</svg>`
}

// Centre logos, drawn in module units around (0, 0); the hole is 9 modules.
const playLogo = (fill, tri = '#fff') =>
  `<circle r="3.75" fill="#fff"/><circle r="3.3" fill="${fill}"/>` +
  `<path d="M-1 -1.75L1.95 0L-1 1.75Z" fill="${tri}" stroke="${tri}" stroke-width=".55" stroke-linejoin="round"/>`
const speakerLogo = (bg, fg) =>
  `<circle r="3.75" fill="#fff"/><circle r="3.3" fill="${bg}"/>` +
  `<path d="M-2.1 -.75h.95l1.35-1.15v3.8L-1.15 .75h-.95Z" fill="${fg}"/>` +
  `<path d="M.85 -.85a1.25 1.25 0 0 1 0 1.7M1.55 -1.6a2.3 2.3 0 0 1 0 3.2" stroke="${fg}" stroke-width=".42" fill="none" stroke-linecap="round"/>`
const regLogo =
  `<circle r="3.75" fill="#fff"/>` +
  `<g style="isolation:isolate" fill="none" stroke-width=".32">` +
  [['#00AEEF', -0.16, -0.1], ['#EC008C', 0.15, 0.05], ['#111', 0, 0]].map(([c, x, y]) =>
    `<g transform="translate(${x} ${y})" stroke="${c}" style="mix-blend-mode:multiply"><circle r="2.7"/><path d="M-3.5 0H-2.1M2.1 0H3.5M0 -3.5V-2.1M0 2.1V3.5"/></g>`).join('') +
  `</g><path d="M-.85 -1.45L1.65 0L-.85 1.45Z" fill="#111" stroke="#111" stroke-width=".4" stroke-linejoin="round"/>`

// ------------------------------------------------------------------- designs
const playIcon = (w, fill) => `<svg width="${w}" height="${w * 1.12}" viewBox="0 0 34 38"><path d="M4 4L30 19L4 34Z" fill="${fill}" stroke="${fill}" stroke-width="5" stroke-linejoin="round"/></svg>`
const face = img(`${SRC}/fluo01-talking.jpg`)

// The voice note: the chosen final design, one per card. Smallest text is
// 26 px (about 6 pt at 90 mm wide). Bars: one per second of the film, from
// its audio (src/*-wave.json).
const VOICE = {
  FLUO01: {
    name: 'voice', code: 'FLUO01', title: 'Rahul sent you a voice note',
    who: 'Rahul Soni', sub: 'Founder, FluoDigital · AI twin', avatar: face, avatarFit: 'cover', avatarPos: '50% 38%',
    accent: PINK, onAccent: '#fff', bars: PINK, eye: PINK, glow: 'rgba(230,50,121,.32)', tint: '#f5f1f3',
    wave: WAVE, dur: '0:38',
  },
  AST01: {
    name: 'voice-ast', src: 'voice', code: 'AST01', title: 'AST sent you a voice note',
    who: 'AST Digital Print Center', sub: 'We print your dreams · Dubai', avatar: img(`${SRC}/ast01-logo.jpg`), avatarFit: 'cover', avatarPos: '50% 50%',
    // Gold finder corners on white would weaken the code; keep them dark.
    accent: GOLD, onAccent: '#121212', bars: '#C9993A', eye: INK, glow: 'rgba(234,194,109,.26)', tint: '#f4f1ea',
    wave: JSON.parse(readFileSync(`${SRC}/ast01-wave.json`, 'utf8')).levels, dur: '0:30',
  },
}

function voiceNote(p) {
  return {
    name: p.name, src: p.src, code: p.code, title: p.title,
    qr: { style: 'dots', ink: INK, eye: p.eye, eyeIn: INK, eyeShape: 'leaf', knock: 9, logo: playLogo(p.accent, p.onAccent), bg: '#fff' },
    html: (qr) => `
      <div class="abs c"><span class="pill"><i></i>1 new voice note</span></div>
      <div class="bubble abs">
        <div class="hd"><img src="${p.avatar}" alt=""><div><b>${p.who}</b><span>${p.sub}</span></div></div>
        <div class="qr">${qr}</div>
        <div class="vn"><span class="pb">${playIcon(26, p.onAccent)}</span>
          <div class="wave">${p.wave.map((v) => `<i style="height:${Math.round(8 + v * 56)}px"></i>`).join('')}</div>
          <span class="dur">${p.dur}</span></div>
      </div>
      <div class="abs c h">Your camera is<br>the <em>play button.</em></div>
      <div class="abs c url">workflowstacks.com/t/${p.code}</div>`,
    css: `
      .cv{color:#fff;background:radial-gradient(circle at 50% -8%,${p.glow},transparent 55%),radial-gradient(rgba(255,255,255,.07) 1.6px,transparent 1.9px) 0 0/30px 30px,#0f0d12}
      .pill{position:relative;top:76px;display:inline-flex;gap:12px;align-items:center;font-size:27px;font-weight:600;background:rgba(255,255,255,.1);border-radius:40px;padding:12px 28px}
      .pill i{width:13px;height:13px;border-radius:50%;background:${p.accent}}
      .bubble{left:110px;top:158px;width:860px;background:#fff;color:#111;border-radius:46px 46px 46px 12px;padding:34px 40px 34px}
      .bubble:after{content:"";position:absolute;left:-20px;bottom:0;width:42px;height:42px;background:#fff;clip-path:polygon(100% 0,100% 100%,0 100%)}
      .hd{display:flex;align-items:center;gap:20px}
      .hd img{width:84px;height:84px;border-radius:50%;object-fit:${p.avatarFit};object-position:${p.avatarPos};background:#111}
      .hd b{display:block;font-size:34px;font-weight:800;letter-spacing:-.01em}
      .hd span{font-size:26px;color:#6f6f6f}
      .bubble .qr{width:600px;height:600px;margin:18px auto 14px}
      .vn{display:flex;align-items:center;gap:22px;background:${p.tint};border-radius:60px;padding:13px 28px 13px 13px}
      .pb{width:76px;height:76px;border-radius:50%;background:${p.accent};display:flex;align-items:center;justify-content:center;flex:none;padding-left:6px}
      .wave{flex:1;display:flex;align-items:center;justify-content:space-between;height:70px}
      .wave i{width:8px;border-radius:4px;background:${p.bars}}
      .dur{font-size:27px;font-weight:700;color:#555;font-variant-numeric:tabular-nums}
      .h{top:1096px;font-size:62px;line-height:1.04;font-weight:800;letter-spacing:-.025em}
      .h em{font-style:normal;color:${p.accent}}
      .url{top:1268px;font-size:26px;color:rgba(255,255,255,.55)}`,
  }
}

const DESIGNS = [
  {
    name: 'mute', code: 'FLUO01', title: 'This card is on mute',
    // Quiet zone 4: with 3, WeChat's reader missed it at strong tilt (the dark
    // player frame sits close to the code).
    qr: { style: 'dots', ink: INK, eye: PINK, eyeIn: INK, eyeShape: 'round', knock: 9, logo: playLogo(PINK), bg: '#fff', quiet: 4 },
    html: (qr) => `
      <div class="abs c kick">FLUODIGITAL · DIGITAL TWIN</div>
      <h1 class="abs c">This card<br>is on mute.</h1>
      <div class="player abs">
        <div class="bar"><span class="dot"></span><b>Rahul Soni</b><span class="sub">· Digital Twin</span><span class="ai">AI TWIN</span></div>
        <div class="screen"><div class="qr">${qr}</div></div>
        <div class="ctl">${playIcon(30, '#fff')}<div class="track"><i></i></div><span class="time">0:00 / 0:38</span>
          <svg width="50" height="42" viewBox="0 0 52 44"><path d="M4 15h9l12-10v34L13 29H4z" fill="${PINK}"/><path d="M35 15l13 14M48 15L35 29" stroke="${PINK}" stroke-width="4.5" stroke-linecap="round"/></svg></div>
      </div>
      <div class="abs c cta">Scan to unmute.</div>
      <div class="abs c url">workflowstacks.com/t/FLUO01</div>`,
    css: `
      .cv{background:#0b0b0d;color:#fff}
      .kick{top:92px;font-size:22px;letter-spacing:.42em;font-weight:600;color:rgba(255,255,255,.6)}
      h1{top:136px;font-size:98px;line-height:.98;font-weight:800;letter-spacing:-.03em}
      .player{left:90px;top:370px;width:900px;height:772px;background:#17171b;border-radius:40px;border:2px solid rgba(255,255,255,.08);box-shadow:0 30px 80px rgba(0,0,0,.55);overflow:hidden}
      .bar{height:80px;display:flex;align-items:center;gap:12px;padding:0 34px;font-size:26px}
      .bar .dot{width:14px;height:14px;border-radius:50%;background:${PINK}}
      .bar .sub{color:rgba(255,255,255,.6)}
      .bar .ai{margin-left:auto;font-size:17px;letter-spacing:.16em;font-weight:700;border:2px solid rgba(255,255,255,.35);border-radius:30px;padding:6px 14px}
      .screen{height:592px;background:#0d0d10;display:flex;align-items:center;justify-content:center}
      .screen .qr{width:566px;height:566px;border-radius:26px;overflow:hidden}
      .ctl{height:100px;display:flex;align-items:center;gap:26px;padding:0 36px}
      .track{flex:1;height:8px;border-radius:4px;background:rgba(255,255,255,.18);position:relative}
      .track i{position:absolute;left:-4px;top:-9px;width:26px;height:26px;border-radius:50%;background:${PINK};box-shadow:0 0 0 7px rgba(230,50,121,.25)}
      .time{font-size:24px;font-variant-numeric:tabular-nums;color:rgba(255,255,255,.75)}
      .cta{top:1172px;font-size:62px;font-weight:800;color:${PINK};letter-spacing:-.015em}
      .url{top:1270px;font-size:22px;color:rgba(255,255,255,.45)}`,
  },
  voiceNote(VOICE.FLUO01),
  {
    name: 'wave', code: 'FLUO01', title: "This isn't a pattern. It's my voice.",
    qr: { style: 'bars', gradient: [PINK, '#3A0D4E'], gradDir: 'v', eyeShape: 'round', quiet: 4 },
    html: (qr) => `
      <div class="abs c kick">RAHUL SONI · FLUODIGITAL</div>
      <h1 class="abs c">This isn't a pattern.</h1>
      <div class="qr abs">${qr}</div>
      <h2 class="abs c">It's my <em>voice.</em></h2>
      <div class="abs c sub">Scan to hear it · 0:38</div>
      <div class="abs c url">workflowstacks.com/t/FLUO01</div>`,
    css: `
      .cv{background:#F5F0E8;color:#151216}
      .kick{top:96px;font-size:22px;letter-spacing:.4em;font-weight:700;color:${PINK}}
      h1{top:140px;font-size:76px;font-weight:800;letter-spacing:-.03em}
      .qr{left:150px;top:262px;width:780px;height:780px}
      h2{top:1066px;font-size:104px;font-weight:800;letter-spacing:-.035em}
      h2 em{font-style:normal;color:${PINK}}
      .sub{top:1200px;font-size:30px;font-weight:600;color:#6d646a}
      .url{top:1272px;font-size:22px;color:#9a9196}`,
  },
  {
    name: 'bubble', code: 'FLUO01', title: 'Psst… got 38 seconds?',
    qr: { style: 'dots', ink: INK, eye: INK, eyeShape: 'round', knock: 9, logo: playLogo(PINK), bg: '#fff' },
    html: (qr) => `
      <img class="ph abs" src="${face}" alt="">
      <div class="ft abs"></div><div class="fr abs"></div><div class="fb abs"></div>
      <div class="psst abs">Psst…</div>
      <svg class="tail abs" width="1080" height="1350" viewBox="0 0 1080 1350"><path d="M596 690C590 790 580 860 548 935C620 850 652 780 676 690Z" fill="#fff"/></svg>
      <div class="bubble abs">
        <div class="t1">Got 38 seconds?</div>
        <div class="qr">${qr}</div>
        <div class="t2">Scan me. I'll do the talking.</div>
      </div>
      <div class="who abs"><span class="ai">AI TWIN</span><b>Rahul Soni</b><span class="r">Founder &amp; Director, FluoDigital</span></div>`,
    css: `
      .cv{background:#0b0b0d;color:#fff}
      .ph{left:-70px;bottom:0;width:740px;height:745px;object-fit:cover}
      .ft{left:0;top:600px;width:700px;height:150px;background:linear-gradient(#0b0b0d,rgba(11,11,13,0))}
      .fr{left:560px;top:600px;width:120px;height:750px;background:linear-gradient(90deg,rgba(11,11,13,0),#0b0b0d)}
      .fb{left:0;bottom:0;width:1080px;height:150px;background:linear-gradient(rgba(11,11,13,0),#0b0b0d)}
      .psst{left:58px;top:74px;font-size:112px;font-weight:800;letter-spacing:-.04em;color:${PINK};line-height:1}
      .tail{left:0;top:0}
      .bubble{right:52px;top:56px;width:560px;background:#fff;color:#111;border-radius:48px;padding:34px 30px 30px;text-align:center}
      .t1{font-size:40px;font-weight:800;letter-spacing:-.02em}
      .bubble .qr{width:470px;height:470px;margin:14px auto 10px}
      .t2{font-size:28px;font-weight:800;color:${PINK};letter-spacing:-.01em}
      .who{right:56px;bottom:70px;text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:8px}
      .who b{font-size:54px;font-weight:800;letter-spacing:-.02em}
      .who .r{font-size:24px;color:rgba(255,255,255,.7)}
      .who .ai{font-size:17px;letter-spacing:.16em;font-weight:700;border:2px solid rgba(255,255,255,.4);border-radius:30px;padding:6px 14px}`,
  },
  {
    name: 'proof', code: 'AST01', title: 'Proof approved. Now press play.',
    qr: { style: 'cmy', eye: '#111', eyeShape: 'square', eyeGhost: true, knock: 9, logo: regLogo, bg: '#FBFAF6' },
    html: (qr) => `
      <svg class="marks abs" width="1080" height="1350" viewBox="0 0 1080 1350" fill="none" stroke="#111" stroke-width="1.6">
        <path d="M14 64H46M64 14V46M1034 64H1066M1016 14V46M14 1286H46M64 1336V1304M1034 1286H1066M1016 1336V1304"/>
        ${[[540, 32], [540, 1318], [30, 675], [1050, 675]].map(([x, y]) => `<g style="isolation:isolate">${[['#00AEEF', -2, -1], ['#EC008C', 2, 1], ['#111', 0, 0]].map(([c, dx, dy]) => `<g transform="translate(${x + dx} ${y + dy})" stroke="${c}" style="mix-blend-mode:multiply"><circle r="11"/><path d="M-18 0H18M0 -18V18"/></g>`).join('')}</g>`).join('')}
      </svg>
      <div class="slug abs">AST01_TALKING-PRINT · PROOF 01</div><div class="slug r abs">4/0 CMYK · 90 × 112.5 MM</div>
      <h1 class="abs c">Proof approved.<br><span class="mis">Now press play.</span></h1>
      <div class="qr abs">${qr}</div>
      <div class="ast abs"><b>AST Digital Print Center</b><i>where colors speak.</i></div>
      <div class="stamp abs">APPROVED<small>BY YOUR PHONE CAMERA</small></div>
      <div class="cbar abs">${['#00AEEF', '#EC008C', '#FFF200', '#111', '#2E3192', '#00A651', '#ED1C24', '#404040', '#808080', '#BFBFBF', '#fff'].map((c) => `<i style="background:${c}"></i>`).join('')}</div>
      <div class="foot abs">astuae.com · scan with your phone camera · 0:30 film</div>`,
    css: `
      .cv{background:#FBFAF6;color:#111}
      .marks{left:0;top:0}
      .slug{left:92px;top:22px;font:500 15px "JetBrains Mono",monospace;letter-spacing:.06em;color:#666}
      .slug.r{left:auto;right:92px}
      h1{top:112px;font-size:84px;line-height:1.04;font-weight:800;letter-spacing:-.03em}
      .mis{text-shadow:-4px -2px 0 rgba(0,174,239,.9),4px 1px 0 rgba(236,0,140,.85),0 4px 0 rgba(255,242,0,.95)}
      .qr{left:215px;top:322px;width:650px;height:650px}
      .ast{left:92px;top:1010px;display:flex;flex-direction:column;gap:6px}
      .ast b{font-size:32px;font-weight:800;letter-spacing:-.01em}
      .ast i{font:italic 32px "DejaVu Serif",serif;color:#444}
      .stamp{right:96px;top:996px;transform:rotate(-11deg);border:6px solid #EC008C;color:#EC008C;border-radius:14px;padding:8px 22px 10px;font-size:50px;font-weight:900;letter-spacing:.08em;text-align:center;opacity:.92;line-height:1.05}
      .stamp small{display:block;font-size:13px;letter-spacing:.22em;font-weight:800}
      .cbar{left:92px;right:92px;top:1170px;height:46px;display:flex;border:1.5px solid #111}
      .cbar i{flex:1;border-right:1px solid rgba(0,0,0,.15)}
      .foot{left:92px;top:1236px;font:500 17px "JetBrains Mono",monospace;letter-spacing:.04em;color:#555}`,
  },
  {
    name: 'caution', code: 'AST01', title: 'Caution: this print talks',
    qr: { style: 'squircle', ink: '#121212', eyeShape: 'soft', knock: 9, logo: speakerLogo('#121212', GOLD), bg: '#fff' },
    html: (qr) => `
      <div class="panel abs"></div>
      <svg class="sign abs" width="150" height="132" viewBox="0 0 150 132"><path d="M75 8L142 124H8Z" fill="#121212" stroke="#121212" stroke-width="14" stroke-linejoin="round"/>
        <path d="M50 74h10l14-12v40L60 90H50Z" fill="${GOLD}"/><path d="M84 70a14 14 0 0 1 0 22M92 61a26 26 0 0 1 0 40" stroke="${GOLD}" stroke-width="6" fill="none" stroke-linecap="round"/></svg>
      <div class="abs c warn">CAUTION</div>
      <h1 class="abs c">THIS PRINT<br>TALKS.</h1>
      <div class="qr abs">${qr}</div>
      <div class="abs c t1">Exposure time: 30 seconds.</div>
      <div class="abs c t2">Side effects may include ordering more print.</div>
      <div class="abs c foot">AST DIGITAL PRINT CENTER · ASTUAE.COM</div>`,
    css: `
      .cv{background:repeating-linear-gradient(-45deg,#121212 0 44px,${GOLD} 44px 88px);color:#121212}
      .panel{left:54px;top:54px;right:54px;bottom:54px;background:${GOLD};border:6px solid #121212;border-radius:26px}
      .sign{left:465px;top:96px}
      .warn{top:244px;font-size:32px;font-weight:800;letter-spacing:.42em;padding-left:.42em}
      h1{top:290px;font:900 112px/.92 "Inter Display",Inter,sans-serif;letter-spacing:-.02em}
      .qr{left:270px;top:520px;width:540px;height:540px;border:6px solid #121212;border-radius:30px;overflow:hidden;background:#fff}
      .t1{top:1096px;font-size:34px;font-weight:800}
      .t2{top:1144px;font-size:27px;font-weight:500}
      .foot{top:1220px;font-size:21px;font-weight:800;letter-spacing:.18em}`,
  },
]

const BASE = `*{box-sizing:border-box;margin:0;padding:0}html,body{background:#fff}
.cv{width:1080px;height:1350px;position:relative;overflow:hidden;font-family:Inter,sans-serif;-webkit-font-smoothing:antialiased}
.abs{position:absolute}.c{left:0;right:0;text-align:center}
.cv svg{display:block}`

// Scope each design's CSS to its own canvas so they can share one PDF.
const scope = (css, name) => css.replace(/(^|})\s*([^{}]+)\{/g, (m, b, sel) =>
  `${b}\n${sel.split(',').map((s) => s.trim() === '.cv' ? `.cv.${name}` : `.cv.${name} ${s.trim()}`).join(',')}{`)

// The final print files: the voice note for each card, with 3 mm bleed.
const FINALS = [voiceNote(VOICE.FLUO01), voiceNote(VOICE.AST01)]
const BLEED = 36 // px: 3 mm at 12 px per mm (1080 px = 90 mm)

const urlOf = (d) => link(d.code, d.src || d.name)
// With bleed, the background runs 3 mm past the trim on every side and the
// artwork sits inside at its usual size.
const canvas = (d, bleed = 0) => {
  const art = d.html(qrSvg(urlOf(d), { ...d.qr, id: d.name }))
  return bleed
    ? `<div class="cv ${d.name}" style="width:${1080 + 2 * bleed}px;height:${1350 + 2 * bleed}px"><div class="abs" style="left:${bleed}px;top:${bleed}px;width:1080px;height:1350px">${art}</div></div>`
    : `<div class="cv ${d.name}">${art}</div>`
}
const ALL = [...DESIGNS, ...FINALS.filter((f) => !DESIGNS.some((d) => d.name === f.name))]
const doc = (body, extra = '') => `<!doctype html><html><head><meta charset="utf-8"><style>${BASE}${ALL.map((d) => scope(d.css, d.name)).join('\n')}${extra}</style></head><body>${body}</body></html>`

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 2 })
for (const d of DESIGNS) {
  await page.setContent(doc(canvas(d)), { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.locator('.cv').screenshot({ path: `${OUT}/${d.name}.png` })
  console.log(`${OUT}/${d.name}.png  ${urlOf(d)}`)
}

// Final files, in qr/final/: print PDF (96 × 118.5 mm page = 90 × 112.5 mm
// trim + 3 mm bleed), a 2160 × 2700 PNG and a 1080 × 1350 PNG (trim size,
// for WhatsApp, Instagram and email).
const FIN = `${OUT}/final`
mkdirSync(FIN, { recursive: true })
const kf = (90 / 25.4 * 96) / 1080
for (const d of FINALS) {
  const base = `${FIN}/voice-note-${d.code}`
  await page.setContent(doc(canvas(d)), { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.locator('.cv').screenshot({ path: `${base}.png` })
  const small = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 })
  await small.setContent(doc(canvas(d)), { waitUntil: 'load' })
  await small.evaluate(() => document.fonts.ready)
  await small.locator('.cv').screenshot({ path: `${base}-1080.png` })
  await small.close()
  await page.setContent(doc(`<div class="pg">${canvas(d, BLEED)}</div>`,
    `@page{size:96mm 118.5mm;margin:0}.pg{width:96mm;height:118.5mm;overflow:hidden}.pg>.cv{transform:scale(${kf});transform-origin:0 0}`), { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  await page.pdf({ path: `${base}-print.pdf`, preferCSSPageSize: true, printBackground: true })
  console.log(`${base}-print.pdf  ${urlOf(d)}`)
}

// Print PDF: 90 × 112.5 mm per design (1080 px canvas scaled to 90 mm).
const k = (90 / 25.4 * 96) / 1080
await page.setContent(doc(DESIGNS.map((d) => `<div class="pg">${canvas(d)}</div>`).join(''),
  `@page{size:90mm 112.5mm;margin:0}.pg{width:90mm;height:112.5mm;overflow:hidden;page-break-after:always}.pg>.cv{transform:scale(${k});transform-origin:0 0}`), { waitUntil: 'load' })
await page.evaluate(() => document.fonts.ready)
await page.pdf({ path: `${OUT}/qr-designs.pdf`, preferCSSPageSize: true, printBackground: true })

// One preview sheet, 3 × 2.
const sheet = await browser.newPage({ viewport: { width: 1640, height: 1360 }, deviceScaleFactor: 1 })
await sheet.setContent(doc(`<div class="sheet">${DESIGNS.map((d) => `<div class="cell">${canvas(d)}</div>`).join('')}</div>`,
  `body{background:#e9e7e3}.sheet{display:grid;grid-template-columns:repeat(3,520px);gap:20px;padding:20px}.cell{width:520px;height:650px;overflow:hidden;border-radius:8px}.cell>.cv{transform:scale(${520 / 1080});transform-origin:0 0}`), { waitUntil: 'load' })
await sheet.evaluate(() => document.fonts.ready)
await sheet.screenshot({ path: `${OUT}/qr-designs-preview.png`, fullPage: true })
await browser.close()
const row = (d, file) => ({ design: d.name, code: d.code, title: d.title, url: urlOf(d), file })
writeFileSync(`${OUT}/links.json`, JSON.stringify([
  ...DESIGNS.map((d) => row(d, `${d.name}.png`)),
  ...FINALS.flatMap((d) => [row(d, `final/voice-note-${d.code}.png`), row(d, `final/voice-note-${d.code}-1080.png`)]),
], null, 2) + '\n')
console.log('done')
