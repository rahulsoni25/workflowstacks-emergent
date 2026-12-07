# Talking Code business cards

Two print-ready cards whose QR opens a Talking Code player
(`docs/talking-codes.md`).

| Card | Code | QR opens | Plays | Buttons on the player |
| --- | --- | --- | --- | --- |
| Rahul Soni, FluoDigital | `FLUO01` | `https://workflowstacks.com/t/FLUO01?src=card` | Digital Twin film from `/ai-avatar` (0:38) | Save contact, WhatsApp, Website, LinkedIn, details form |
| AST Digital Print Center | `AST01` | `https://workflowstacks.com/t/AST01?src=card` | AST's 9:16 film (0:30) | Save contact, WhatsApp, Website, Instagram, LinkedIn, details form |

Both codes are live on production (`FLUO01`, a built-in card in
`lib/talk.js`, since the 2026-12-07 release).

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

## Designer QR codes (`qr/`)

Six standalone QR designs (90 × 112.5 mm, also 2160 × 2700 PNG for social),
each built on what the product does: printed paper that plays a video.

| Design | Code | Line | QR opens |
| --- | --- | --- | --- |
| `mute` | `FLUO01` | "This card is on mute. Scan to unmute." A paused player, 0:00 / 0:38 | `…/t/FLUO01?src=mute` |
| `voice` | `FLUO01` | "1 new voice note … Your camera is the play button." | `…/t/FLUO01?src=voice` |
| `wave` | `FLUO01` | "This isn't a pattern. It's my voice." The QR is drawn as sound bars | `…/t/FLUO01?src=wave` |
| `bubble` | `FLUO01` | "Psst… Got 38 seconds? Scan me. I'll do the talking." | `…/t/FLUO01?src=bubble` |
| `proof` | `AST01` | "Proof approved. Now press play." A press proof: CMY off-register QR, crop and registration marks, colour bar, APPROVED stamp | `…/t/AST01?src=proof` |
| `caution` | `AST01` | "CAUTION: THIS PRINT TALKS. Exposure time: 30 seconds." | `…/t/AST01?src=caution` |

Each design has its own `?src=`, so the report's sources list shows which
design gets scanned most. Full links: `qr/links.json`.

What's real in them: durations are the films' own (38.35 s and 30.25 s);
the voice-note waveform is the twin film's audio level, one bar per 1/38 of
the film (`src/fluo01-wave.json`); the photo is the frame at 12 s of
`digital-twin-film.mp4` (`src/fluo01-talking.jpg`). The twin designs say
"AI twin", as the card does.

Files: `<design>.png`, `qr-designs.pdf` (one vector page per design, RGB,
fonts embedded, no bleed yet), `qr-designs-preview.png`.

### Final: the voice note (`qr/final/`)

The voice note was chosen as the final design, one per card:

| File | What |
| --- | --- |
| `voice-note-FLUO01-print.pdf`, `voice-note-AST01-print.pdf` | Print: 90 × 112.5 mm trim, 3 mm bleed (96 × 118.5 mm page), RGB, fonts embedded, no crop marks |
| `voice-note-<CODE>.png` | 2160 × 2700, trim size |
| `voice-note-<CODE>-1080.png` | 1080 × 1350 (4:5) for WhatsApp, Instagram, email |

Both QRs open `…/t/<CODE>?src=voice`. Changes from the concept: "now" label
removed, smallest text 26 px (about 6 pt at print size). The AST version is
in astuae.com's colours (below), with its own waveform
(`src/ast01-wave.json`, 30 bars for the 0:30 film). Both finals passed every
core check and all 24 cases of the harder tilt sweep with both readers, and
decode from the print PDF at 300 dpi.

### AST's colours (from astuae.com, read 2026-12-07)

| Colour | Hex | Where it is on astuae.com |
| --- | --- | --- |
| Indigo | `#241F59` | Top bar, search button, menu link, feature band (site CSS; same value measured on the rendered page) |
| Cyan | `#35B2E5` | Logo swoosh (median colour of `headlogo.png`) |
| Magenta | `#E64E94` | Logo swoosh |
| Yellow | `#FAEE64` | Logo swoosh |
| Font | Poppins | The site's body and headings |

Not used: `#F58220` orange and `#01A3FE` blue appear in the site's custom CSS
for brochure buttons, but those buttons aren't on the home page, and the
Elementor kit colours are Elementor's defaults. Logos: `src/ast-logo.png`
(grey letters) and `src/ast-logo-white.png` (white letters, for indigo), the
site's own files, 127 and 130 px wide: soft in print, so ask AST for a vector
logo before a run. Poppins: `src/fonts/poppins/` (SIL OFL, `OFL.txt`).

On the AST pieces the QR dots and corners are indigo and the play buttons
cyan with an indigo triangle.

The fonts are embedded as Type 3 (how Chromium writes Inter). If the printer's
preflight rejects Type 3 fonts, outline the text in the PDF before printing.

### Voice-note visiting cards (`voice/`)

The voice note as a 90 × 55 mm visiting card (3 mm bleed, 96 × 61 mm
pages, text at least 4 mm inside the trim), from `scripts/voice-cards.mjs`:

- **Front:** who and how to reach them, plus a phone-style notification
  ("Rahul Soni sent you a voice note · 0:38 · Turn over to play") bottom
  right, where the eye ends. No QR on the front: one code, one action.
  Rahul's details are from `public/sites/rahul/rahul-soni.vcf`. AST's front:
  logo; Rajasekar, Business Development Manager, with his photo
  (`src/ast01-rajasekar.jpg`, 494 px, about 600 dpi at 21 mm) and his email,
  rajasekar@astuae.com (name, title, email and photo from the owner); "We
  print your DREAMS, where colors speak." (AST's film); and the
  phone and address from astuae.com's header and footer
  (+971 55 508 3438, "Shop No : 01, Arcade Building, Near Al
  Garhoud Metro Station"). Have AST confirm these before printing.
- **Back:** the voice note: a 30 mm QR (larger than the first card's 25 mm) in
  a chat bubble with the film's own waveform, and "Your camera is the play
  button."

The QR opens `…/t/<CODE>?src=voice-card`, so the report tells these cards
apart from the first cards (`src=card`). Files: `<code>-voice-card-print.pdf`
(page 1 front, page 2 back), `<code>-front.png`, `<code>-back.png`,
`voice-cards-preview.png`. Both backs passed every core check with both
readers, missed once each in the 24-case hard tilt sweep (WeChat reader,
steepest tilt, smallest size), and decode from the print PDF at 300 dpi.

Rahul's front also carries both titles from the vCard (Founder & Director,
FluoDigital; Founder, WorkflowStacks) and its tagline, "Jo dikhta hai, woh
bikta hai.", top right. Not used, for space: LinkedIn and
workflowstacks.com/rahul (the scan page links LinkedIn).

### Scan check

`scripts/qr-check.py` decodes every design with two independent readers
(zxing-cpp, and OpenCV's WeChat reader) at full size, 1080, 540, 360 and
270 px wide, blurred, as a quality-30 JPEG, tilted, rotated 15° and in dim
light. A read counts only if it returns the exact link. On 2026-12-07 all six
passed every check with both readers, and every page of the PDF decoded at
300 dpi.

Limits: in a harder sweep (4 tilt strengths × 3 sizes, stronger than the
check), the WeChat reader missed `mute` 3 of 12, `wave` 2, `caution` 2 and
`proof` 1; `voice` and `bubble` 0. ZXing read all 72. A plain black-and-white
QR of the card link passed all 12. The check simulates a camera; it is not
one. Scan a printed proof with an iPhone and an Android phone before a run.

```bash
node scripts/qr-designs.mjs
pip install zxing-cpp opencv-contrib-python-headless pillow numpy
python3 scripts/qr-check.py
```
