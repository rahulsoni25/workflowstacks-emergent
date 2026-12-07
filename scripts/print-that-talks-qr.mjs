#!/usr/bin/env node
// Writes the sample QR codes for /ai-avatar/print-that-talks: one SVG per
// product, each pointing at that product's sample page (/t/<slug>, rewritten
// in next.config.js to print-that-talks/sample.html). The SVGs are committed,
// so this only needs to run again when a slug or the domain changes.
//
//   npm i --no-save qrcode@1.5.4 && node scripts/print-that-talks-qr.mjs
//
// `--no-save` keeps qrcode out of package.json: the site serves the SVGs and
// never encodes a QR code at request time.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import QRCode from 'qrcode'

const BASE = 'https://workflowstacks.com/t/'
// Keep in step with SAMPLE_SLUGS in next.config.js and SAMPLES in sample.html.
const SLUGS = ['menu', 'packaging', 'ceo-gift', 'invitation', 'property', 'exhibition', 'certificate', 'seasonal']
const OUT = join(process.cwd(), 'public/sites/founder-avatar-studio/print-that-talks/qr')

mkdirSync(OUT, { recursive: true })
for (const slug of SLUGS) {
  const url = BASE + slug
  // Level M survives a scuffed print; margin 4 is the quiet zone the QR spec
  // asks for, so a code placed on a busy design still scans.
  const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 4, color: { dark: '#000000', light: '#ffffff' } })
  const titled = svg.replace('<svg ', `<svg role="img" aria-label="QR code for ${url}" `)
  writeFileSync(join(OUT, `${slug}.svg`), titled + '\n')
  console.log(`${slug}.svg  ${url}`)
}
