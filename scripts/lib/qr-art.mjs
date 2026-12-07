// QR artwork shared by scripts/qr-designs.mjs and scripts/voice-cards.mjs.
// qrSvg() draws a Talking Code link as an SVG at error correction H, with
// styled modules, finder "eyes" and an optional centre logo.
import { createRequire } from 'node:module'
import QRCode from 'qrcode'

const require = createRequire(import.meta.url)
const { getPositions } = require('qrcode/lib/core/alignment-pattern')

// ---------------------------------------------------------------- QR drawing
const n3 = (v) => +v.toFixed(3)
// Rounded rectangle path; r is one radius or [tl, tr, br, bl].
export function rr(x, y, w, h, r) {
  const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r]
  return `M${n3(x + a)} ${n3(y)}H${n3(x + w - b)}A${b} ${b} 0 0 1 ${n3(x + w)} ${n3(y + b)}` +
    `V${n3(y + h - c)}A${c} ${c} 0 0 1 ${n3(x + w - c)} ${n3(y + h)}H${n3(x + d)}` +
    `A${d} ${d} 0 0 1 ${n3(x)} ${n3(y + h - d)}V${n3(y + a)}A${a} ${a} 0 0 1 ${n3(x + a)} ${n3(y)}Z`
}

// Finder ("eye") shapes. k: 0 top-left, 1 top-right, 2 bottom-left. The leaf
// keeps its one sharp corner pointing at the centre of the code.
export const EYES = {
  round: () => ({ o: 2.4, h: 1.6, i: 1.1 }),
  soft: () => ({ o: 1.3, h: 0.8, i: 0.55 }),
  square: () => ({ o: 0.12, h: 0.08, i: 0.08 }),
  leaf: (k) => {
    const s = (R, sharp) => { const a = [R, R, R, R]; a[[2, 3, 1][k]] = sharp; return a }
    return { o: s(2.6, 0.3), h: s(1.8, 0.2), i: s(1.2, 0.15) }
  },
}

export function qrSvg(text, o) {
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
export const playLogo = (fill, tri = '#fff') =>
  `<circle r="3.75" fill="#fff"/><circle r="3.3" fill="${fill}"/>` +
  `<path d="M-1 -1.75L1.95 0L-1 1.75Z" fill="${tri}" stroke="${tri}" stroke-width=".55" stroke-linejoin="round"/>`
export const speakerLogo = (bg, fg) =>
  `<circle r="3.75" fill="#fff"/><circle r="3.3" fill="${bg}"/>` +
  `<path d="M-2.1 -.75h.95l1.35-1.15v3.8L-1.15 .75h-.95Z" fill="${fg}"/>` +
  `<path d="M.85 -.85a1.25 1.25 0 0 1 0 1.7M1.55 -1.6a2.3 2.3 0 0 1 0 3.2" stroke="${fg}" stroke-width=".42" fill="none" stroke-linecap="round"/>`
export const regLogo =
  `<circle r="3.75" fill="#fff"/>` +
  `<g style="isolation:isolate" fill="none" stroke-width=".32">` +
  [['#00AEEF', -0.16, -0.1], ['#EC008C', 0.15, 0.05], ['#111', 0, 0]].map(([c, x, y]) =>
    `<g transform="translate(${x} ${y})" stroke="${c}" style="mix-blend-mode:multiply"><circle r="2.7"/><path d="M-3.5 0H-2.1M2.1 0H3.5M0 -3.5V-2.1M0 2.1V3.5"/></g>`).join('') +
  `</g><path d="M-.85 -1.45L1.65 0L-.85 1.45Z" fill="#111" stroke="#111" stroke-width=".4" stroke-linejoin="round"/>`
