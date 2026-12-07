// Poppins (astuae.com's font), embedded as @font-face data URIs so Chromium
// renders and embeds it without a network call. Files: docs/cards/src/fonts/
// poppins/ (latin subsets from @fontsource/poppins 5.2.7, SIL OFL 1.1, OFL.txt).
import { readFileSync } from 'node:fs'

const DIR = 'docs/cards/src/fonts/poppins'
const face = (weight, style = 'normal') =>
  `@font-face{font-family:Poppins;font-style:${style};font-weight:${weight};src:url(data:font/woff2;base64,${
    readFileSync(`${DIR}/poppins-latin-${weight}-${style}.woff2`).toString('base64')}) format("woff2")}`

export const poppinsCss = () =>
  [[400], [500], [600], [700], [800], [400, 'italic']].map(([w, s]) => face(w, s)).join('\n')
