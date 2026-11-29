# Founder Avatar Studio — design system

Page: `public/sites/founder-avatar-studio/index.html`, served at
`https://workflowstacks.com/ai-avatar` (canonical) and, once the
hostname is attached in Vercel, at `founder-avatar.workflowstacks.com` too.
This document records the design system
the page follows and how it was checked against the open-source
[UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)
design-intelligence skill (its rule set, `--design-system` generator and
multi-viewport audit script).

## Classification (skill Step 1)

| Question | Answer |
| --- | --- |
| Product type | Creative / marketing agency service, personal-brand video for founders |
| Audience | Founders and directors in Dubai and Mumbai, mostly on phones via WhatsApp and LinkedIn links |
| Tone | Premium, dark, editorial, direct |
| Stack | Static HTML, inline CSS and JS, no framework, no build step |

## Style (skill Step 2, verified against `--domain style`)

The generator's top matches for the generic query ("AI-Native UI", purple)
and the agency query ("Liquid Glass", black and gold, Cormorant/Montserrat)
were checked for fit and **not adopted**: the page already commits to a
coherent aesthetic that maps onto the skill's **Exaggerated Minimalism**
entry (oversized serif display type, dark ground, one vibrant accent,
extreme negative space; listed as best for agency landing pages, luxury and
editorial). Its implementation checklist is met: typography oversized,
whitespace extreme, single action accent, minimal elements, clear statement.

Landing pattern: a hybrid of the skill's **Pricing-Focused Landing** and
**Trust & Authority + Conversion** entries: Hero with form → Problem
(arithmetic) → Proof (own founder's avatar) → How it works → Distribution →
Pricing (three tiers, recommended tier flagged, fine print) → Control →
FAQ → Final CTA with direct contact.

## Tokens

Colours (contrast measured with the WCAG formula):

| Token | Value | Role | Contrast |
| --- | --- | --- | --- |
| `--ground` | `#14111C` | page background | |
| `--surface` | `#1E1927` | cards, form | |
| `--surface2` | `#271F33` | phone frame | |
| `--text` | `#F4EEE6` | primary text | 16.2:1 on ground |
| `--muted` | `#A99DB4` | secondary text | 7.3:1 ground, 6.7:1 surface |
| `--dim` | `#8B8296` | labels, fine print (was `#7C7288`, 4.1:1) | 5.1:1 ground, 4.7:1 surface |
| `--tally` | `#FF4A1C` | action only: CTAs, brand dot, REC | 5.6:1 on ground; `#170B06` text on it 5.8:1 |
| `--amber` | `#F2A65A` | accents, eyebrows, focus ring, recommended flag | 9.2:1 on ground |
| `--mint` | `#7FD1B9` | success state | 10.4:1 on ground |
| `--line` / `--line-strong` | white at .13 / .26 | dividers, ghost borders | |
| field border | white at .40 | input boundary | 3.5:1 ground, 3.2:1 surface (non-text 3:1) |

Light sections (`section.light`: arithmetic, how it works, pricing, FAQ) re-map
the same tokens so every component rule works in both schemes; the hero,
proof, distribution, control and close sections stay dark.

| Token (light) | Value | Contrast on cream `#F4EEE6` |
| --- | --- | --- |
| `--ground` / `--surface` / `--surface2` | `#F4EEE6` / `#FFFFFF` / `#EAE3D9` | |
| `--text` | `#14111C` | 16.2:1 |
| `--muted` | `#4E4760` | 7.6:1 |
| `--dim` | `#6B6479` | 4.9:1 |
| `--amber` | `#8F4E0C` | 5.6:1, and cream on it 5.6:1 |
| `--line` / `--line-strong` | ink at .12 / .5 | |

Type: `--fd` Instrument Serif (display, h1/h2/prices), `--fb` Archivo (body,
UI), `--fm` IBM Plex Mono (labels, eyebrows, tags). Body 17px, line-height
1.6; minimum information text 12px; form controls 16px (prevents iOS zoom);
card paragraphs 16px under 720px.

Layout: `--maxw` 1180px; gutters `clamp(20px, 3.5vw, 36px)` plus safe-area
insets; breakpoints sm 560, md 720, lg 900, xl 960 (comment in `:root`).
Header height `--bar-h` 69px drives `scroll-padding-top` so anchor jumps
and focused fields never land under the sticky bar. Motion token `--t`
160ms; all motion respects `prefers-reduced-motion`.

## What the skill review changed

Findings came from five reviewers (accessibility and colour; touch, forms and
navigation; performance and layout; style and landing pattern; visual review
of six viewport screenshots), were merged, and the high-severity items were
adversarially verified by two independent agents each; the rest were
verified by hand against the source before applying.

- **Contrast**: `--dim` lightened in place to clear 4.5:1 everywhere it is
  used; field borders raised to 3:1 non-text contrast; pricing unit line
  moved off the 11px tag style to 14px `--muted`.
- **Touch targets**: every button, tab, input, FAQ row and contact link is
  at least 44px tall; tabs stretch to one row under 420px.
- **Focus**: the `outline:none` on form controls removed so the global 2px
  amber ring applies; `overflow:hidden` removed from the tab strip that was
  clipping the ring; skip link added.
- **Forms**: inline per-field errors tied with `aria-invalid` and
  `aria-describedby`; validation on blur for email and phone format; required
  and optional markers on labels; phone field is `type="tel"`; honeypot
  failure now gives a recovery message.
- **Video**: visible Pause/Play control; pauses when off-screen; honours
  reduced motion and Save-Data.
- **Tabs**: WAI-ARIA tabs contract completed with roving tabindex and
  Arrow/Home/End keys; plan names are `h3`; the recommended tier carries a
  visible "Recommended" flag, not colour alone.
- **Navigation**: anchor scrolling offset for the sticky header, smooth
  scroll under no-preference, nav appears from 720px, current section
  marked with `aria-current`.
- **Layout**: three-up grids collapse together at 900px so tablet columns
  keep readable line lengths; contact rows draw one hairline instead of
  three; footer closes the hairline system; numerals in fact cards scale
  below the section heading; phone mock-up sticks beside the form on
  desktop.
- **Performance**: Google Fonts CSS loaded non-blocking with a `noscript`
  fallback; sample images lazy-loaded with intrinsic sizes.
- **Typography**: `text-wrap:pretty` on copy, balanced eyebrow, no split
  price range.

Deliberately not applied: rem conversion, a font-size token set, a full
4/8px spacing rewrite, metric-matched font fallbacks (percentages were
unmeasured), WebP exports, and the generator's palette or font swaps.

## Later changes

- **Light sections** (see Tokens above): arithmetic, how it works, pricing
  and FAQ re-map the tokens to a cream ground.
- **Descriptive h1 line** (`.h1-kw`): a plain-words line inside the h1,
  Archivo 500 at 15–18px in `--amber` (9.2:1 on the ground), under the serif
  hook. It says what the page is for people and search engines; the hook
  keeps the display role.
- **Pricing panels in the HTML**: the three tiers of each mode are static
  markup in three `tabpanel`s toggled with the `hidden` attribute (a global
  `[hidden]{display:none !important}` beats the grid rules), instead of being
  injected by script. Same visual result, readable without JavaScript.
- **FAQ** grew from four to ten entries; the same `<details>` rows, so the
  44px summary rows and the +/– marker are unchanged.
- **How it works as a four-step timeline** (`.journey`): Discover, Capture,
  Build, Publish. Each step is an `<li>` with a lucide-style icon in a 44px
  tile, a one-sentence description and a *You give / You get* pair
  (`.give-get`, a `<dl>`), joined by hairline arrows drawn with the step's
  `::before` and `::after` (across the row from 900px, down the left below
  it). Under the steps: a four-item trust strip (`.trust`, the `.facts`
  hairline grid at 1 → 2 → 4 columns from 720 and 1100px), a result box
  (`.outcome`, amber border like the recommended plan) and one
  lower-commitment call to action, *Talk it through on WhatsApp*, whose
  `data-need` pre-selects "Not sure yet — talk it through" in the form and
  changes the first line of the prepared message. Every line restates a
  claim made elsewhere on the page (same-working-day reply, 45-minute
  capture, seven days, approval, ownership, consent and deletion); nothing
  new is promised. Checked with Playwright at 390, 820 and 1280px: no
  horizontal overflow, no console errors.

## Re-checking

```bash
git clone https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
python3 ui-ux-pro-max-skill/src/ui-ux-pro-max/scripts/search.py "<query>" --domain ux
cd ui-ux-pro-max-skill/stack && npm install && \
  node scripts/design-audit.mjs --file ../../public/sites/founder-avatar-studio/index.html
```

The audit's remaining "focus-visible" count is a tooling artefact
(programmatic `el.focus()` does not trigger `:focus-visible` on buttons in
Chromium) and its one sub-44px target is the intentionally 1px honeypot
field.
