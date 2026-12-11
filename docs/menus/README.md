# Talking Menus print files (sample)

Print files for `MENU01`, "Demo Kitchen", the Talking Menus sample. Demo
Kitchen is not a real restaurant: the dishes and prices are examples, and
every piece says so.

| File | Trim size | Page size (with 3 mm bleed) | QR opens |
|---|---|---|---|
| `menu-a4-print.pdf` | 210 × 297 mm (A4) | 216 × 303 mm | `https://workflowstacks.com/t/MENU01?src=menu-a4` |
| `table-card-print.pdf` | 105 × 148 mm (A6) | 111 × 154 mm | `https://workflowstacks.com/t/MENU01?src=table-card` |

`menu-a4.png` and `table-card.png` are previews (bleed included). The sales
page (`/talking-menus`) uses JPEG copies and the PDFs from
`public/sites/talking-menus/`.
The `src` tag lets the scan report show which piece was scanned.

Both QR codes were read back with a QR decoder at full and half preview size
(2026-12-11). Before a real print run, scan a printed proof with a few
phones, and have the printer check bleed and colour.

## Regenerate

The dishes come from `MENU01` in `lib/talk.js`, so the print matches the
phone page. After changing them:

```bash
node scripts/print-menus.mjs
```

Needs Playwright with Chromium and network access to fonts.googleapis.com
(Instrument Serif, Archivo and IBM Plex Mono, SIL Open Font License; embedded
in the PDFs).

## For a real restaurant

Make the restaurant's own card in the admin page (menu, video, WhatsApp
number), then copy the script, point it at that card's code and menu, and
replace the name, the "sample" lines and the colours with the restaurant's.
