# Talking Code business cards

Two print-ready cards whose QR opens a Talking Code player
(`docs/talking-codes.md`).

| Card | Code | QR opens | Plays | Buttons on the player |
| --- | --- | --- | --- | --- |
| Rahul Soni, FluoDigital | `FLUO01` | `https://workflowstacks.com/t/FLUO01?src=card` | Digital Twin film from `/ai-avatar` (0:38) | Save contact, WhatsApp, Website, LinkedIn, details form |
| AST Digital Print Center | `AST01` | `https://workflowstacks.com/t/AST01?src=card` | AST's 9:16 film (0:30) | Visit astuae.com |

`AST01` is live on production today. `FLUO01` is a built-in card in
`lib/talk.js` and plays only once that code is deployed (or once a code
`FLUO01` is created in the admin page). Don't print `FLUO01` before then.

## Files

| File | What |
| --- | --- |
| `fluo01-card-print.pdf`, `ast01-card-print.pdf` | Print files: page 1 front, page 2 back |
| `*-front.png`, `*-back.png` | Previews (about 380 dpi) |
| `cards-preview.png` | All four sides on one sheet |
| `src/` | Stills used on the backs and AST's header, cut from the films |

## Print spec

- Trim 90 × 55 mm. Pages are 96 × 61 mm: 3 mm bleed on every side.
  Text sits at least 4 mm inside the trim.
- RGB, fonts embedded (Inter, DejaVu Serif). The printer converts to CMYK.
- QR: error correction H, about 20 mm square in a white box. Both decode
  correctly from the previews at full and quarter size (checked with jsQR).

## Sources for what is printed

- Rahul's details: `public/sites/rahul/rahul-soni.vcf` (name, title, both
  numbers, email, website, Dubai Silicon Oasis).
- Twin still: frame at 31.2 s of
  `public/sites/founder-avatar-studio/digital-twin-film.mp4`.
- AST header (logo, "AST Digital Print Center · Dubai", colour bars): top of
  `public/sites/founder-avatar-studio/use-cases/ast-digital-print-center-9x16.jpg`.
  Tagline "We print your dreams where colors speak." is from the same film.
  AST still: frame at 15 s of that film.
- No phone, email or address is on file for AST, so none is printed.

## Before printing

- The films are 576 px wide, so the stills are about 135 dpi (AST) and
  270 dpi (twin), and the AST logo comes from a video frame. For a sharp
  print, cut the stills from the 1080 × 1920 masters and use AST's vector
  logo.
- Have AST approve their card, and add their phone and email if they want
  them on it.
- Scan a printed proof with an iPhone and an Android phone before the full run.

## Regenerate

```bash
node scripts/print-cards.mjs
```

Needs Playwright with Chromium (preinstalled in Claude Code cloud sessions;
there, run with `NODE_PATH=$(npm root -g)`).
