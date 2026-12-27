# Talking Codes (the Print That Talks and Talking Menus platform)

Print That Talks, Talking Menus, Talking Codes and Ask the Card are
WorkflowStacks products, powered by FluoDigital. Copyright (c) 2026 WorkflowStacks, all rights
reserved; see `LICENSE`. The brand line on every player comes from `BRAND` in
`lib/talk.js`: a card with a menu says "Talking Menus" and links to
`/talking-menus`, every other card says "Print That Talks" (`productFor`).

Every printed QR points at `workflowstacks.com/t/<CODE>`, never at a video
file. The code is a record that says which video plays now, so a client's
video can be swapped without reprinting. Every scan is counted (city and
device only) and can send the card's owner a WhatsApp alert. Under the video
the player can show CRM buttons (Save contact, WhatsApp, Website, social
links) and a "leave your details" form; taps, plays and leads are counted and
can be copied to a Google Sheet (see **CRM** below).

## Pages and routes

| URL | Who | What |
|---|---|---|
| `/t/<CODE>` | Anyone who scans | The player: greeting, EN/AR switch, buttons, details form, privacy line. Logs the scan. |
| `/t/<CODE>/go/<action>` | The player's buttons | Counts the tap, then opens it: `save` (vCard), `whatsapp`, `website`, `cta`, `instagram`, `linkedin`, `facebook`, `youtube`, `tiktok`, `x`, and on menus `order` (WhatsApp order). POST `play` / `watched` are the player's own beacons. |
| `/api/talk/lead` | The details form | Saves a lead (name, mobile, email, message, consent) |
| `/sites/talk/admin.html` | You (admin secret) | Create codes, swap videos, upload, batch personal greetings, download QRs |
| `/sites/talk/report.html?code=<CODE>&key=<key>` | The client | Their own report: scans, plays, taps, leads (no secret needed; the key is per code) |
| `/sites/talk/report.html` | You (admin secret) | All codes |
| `/api/talk/qr/<CODE>?src=card` | Anyone | Print QR as SVG; add `&format=png` for a 1200 px PNG |

Add `?src=<where>` to a QR (card, menu, box…) to see in the report which
printed item the scans came from. `?preview=1` plays without counting.

Not counted: link-preview bots (WhatsApp, Facebook, Slack…), admin previews,
and the language switch (it reloads with `?sw=1`).

## Data

- `talk_codes`: code, name, client, title, videos {en, ar}, poster, greeting,
  cta {label, url}, alertPhone, alertMinutes, active, reportKey, scans,
  lastAlertAt, createdAt, updatedAt. Codes are never deleted; set inactive.
- `talk_scans`: code, at, city, region, country, device, lang, src, vid.
  `vid` is a salted hash of IP + browser + day, used only to count unique
  scanners; it rotates daily and the IP is never stored.
- `talk_codes` CRM fields: contact {name, company, role, phone, email,
  website}, whatsapp, waText, socials {instagram, linkedin, facebook, youtube,
  tiktok, x}, leadForm, askDetails (`save`, `before`, `required` or `off`),
  notifyEmail, sheetUrl; counters taps, leads.
- `talk_events`: code, action, at, city, region, country, device, lang, src,
  vid. One row per tap or video beacon (`play`, `watched`). Anonymous, like
  scans.
- `talk_leads`: the same fields plus name, phone, email, message, consent,
  kind (`form`, `swap` or `scan`: where they sent it from). Only what the
  visitor typed and chose to send.

## CRM

A scan tells us only the approximate city and the device. It never reveals
who scanned: no name, number or email. A person is identified only when they
choose to:

- **WhatsApp**: opens a chat with the card owner with a first message typed in
  (`waText`). When they send it, the owner has their number in WhatsApp.
- **Leave your details**: the form (switch on with `leadForm`). Name, and a
  mobile or an email, and a consent tick are required. Stored in `talk_leads`
  and the sheet.
- **Save contact**: downloads the owner's contact card (vCard). This gives the
  visitor the owner's details, not the other way round, so cards with
  `leadForm` on ask for theirs at the same moment (below).

### Swap contacts and ask on scan

A web page can't read who scanned it, and UAE data protection law needs the
visitor's consent, so the card asks. `askDetails` sets when (admin page, "Ask
for their details"; needs `leadForm`):

- `save` (default): tapping **Save contact** opens a "Swap contacts with
  <name>" sheet first. "Just save contact" skips it; "Or send your details on
  WhatsApp" opens the card's reply or WhatsApp button. After sending, the
  vCard opens as before.
- `before`: tapping play opens the sheet ("Share your details with <name>")
  with a **Skip and watch** link. The Save contact sheet still works.
- `required`: the same, with no Skip: the video plays only after they send.
  Everything else on the page (buttons, Save contact) still works.
- `off`: only the form at the bottom of the page.

The fields, checks and consent tick are the same as the form, and the row goes
to `talk_leads` with `kind` `swap` or `scan`. The sheet's Leads tab has fixed
columns, so the kind goes in front of the message there ("[Contact swap]").
A phone that has sent its details keeps a note (`localStorage`,
`tc_lead_<CODE>`, not in preview) and isn't asked again; clearing the browser
data asks again.

**Email to the owner**: when the card has `notifyEmail`, each lead is emailed
there after the response (Resend, `sendLeadEmail` in `lib/talk.js`): name,
mobile with a WhatsApp link, email, when (Dubai time), city, device and how
they came in, with their contact card (`.vcf`) attached and Reply-To set to
their email. Built-in `FLUO01` emails rahul@fluodigital.com (the address in
its public vCard); `AST01` has none until the owner sets one. Without
`RESEND_API_KEY` nothing is sent and the lead is still stored.

The report's Leads table and Leads CSV have a "How" column (Call-back form,
Contact swap, On scan).

Each button shows only when its field is filled in. `FLUO01` and `AST01`
(built in, in `lib/talk.js`) both have every button and the form on. AST's
phone, WhatsApp, email and Instagram are the ones linked on astuae.com; its
LinkedIn button is Raja Sekar's profile (the owner's choice). A
built-in code has no report key, so AST can only see its own leads once
`AST01` is saved in the admin page and AST is given the report link.

A built-in code saved in the admin page keeps the built-in value of any field
the saved record never set (`withBuiltinDefaults`). So `FLUO01` created on
the current live admin page with only its video picks up the built-in buttons
when this code is released. A field cleared in the admin page stays cleared.

The Arabic button and form labels in `app/t/[code]/route.js` should be
checked by a native speaker before a client card goes out in Arabic.

### Voice reply and Welcome back

Both are built so they add no requests, no storage and nothing tied to one
host.

- **Voice reply** (`voiceReply`, on for `FLUO01` and `AST01`): a highlighted
  "Voice reply" button takes the WhatsApp button's place. It opens WhatsApp
  with "Hi <first name>, I watched the video on your card. Here's my voice
  note 🎙" typed in, and the visitor holds the mic to answer. The voice note
  and their number reach the owner in WhatsApp; nothing is recorded or
  stored here. The tap is counted as `reply` ("Voice reply") through the
  same `/go/` redirect the WhatsApp button used, so it costs the same.
- **Welcome back**: the page sets a cookie on the visitor's phone,
  `tc_<CODE>` = visits.first-visit-date.replied (e.g. `2.20261207.1`), path
  `/t/<CODE>`, one year, HttpOnly. It is read and rewritten in the page
  request the scan already makes (and in the `/go/reply` redirect). On a
  return scan the player says "Welcome back 👋 · First visit: 7 Dec 2026",
  plays `returnVideos.en`/`.ar` if the card has one (otherwise the first
  video), and the reply button reads "Continue chat" if they replied before.
  Scans store `visit` (1 = first); the report shows "Came back". Bots,
  previews and the language reload don't count. To see it without a cookie:
  `/t/<CODE>?preview=1&visit=2`.
- It recognises the same phone and browser only; a different app's browser
  or cleared site data starts again at visit 1. The privacy line on the page
  says the phone keeps a note of visits.
- Host a welcome-back video with the admin page's Upload (R2), not under
  `public/`, so its bytes aren't served by the site's host.

### Ask the Card

Up to six questions a visitor can tap, shown under the buttons as
"Ask <first name>" (`questions` on the card; admin page, "Ask the Card"). Each
question has a short text answer, a pre-recorded clip (e.g. the twin
answering), or both, in English and/or Arabic. A question shows only in the
language it is filled in for.

- A text answer opens under the questions. A clip plays in the card's
  player, with the text as its caption, and "Back to the main video"
  returns to the film.
- Everything is already in the page, so a tap makes no request to this site.
  Taps and clip plays are **not counted**; the `play` and `watched` beacons
  stay for the main video only, so the report's numbers mean what they did.
- Upload clips with the admin page (R2), so their bytes aren't served by the
  site's host. A clip must be a direct video file, like the main video.
- `FLUO01` has five draft questions with text answers, all copied or
  condensed from the live `/print-that-talks` page (pricing, "The Twin
  level, explained", FAQ; read 2026-12-07). Rahul to approve or replace them;
  record a twin clip for each, then add its link.
- Next step (not built): "ask anything" with a free model on a Cloudflare
  Worker, answering only from the card's own questions and facts, and handing
  over to Voice reply when it can't answer. It would run off this site's host
  and count questions there.

### Talking Menus

Talking Menus is its own product (name, page, logo and teal accent) on this
same platform. A card with a menu (`menu.en` / `menu.ar` on the card; admin
page, "Talking menu") becomes a restaurant menu page and carries the Talking
Menus brand line, emails and contact-card note. Sales page: `/talking-menus`
(`public/sites/talking-menus/`). Sample: `MENU01`, "Demo Kitchen", a made-up
restaurant; its page, print files and sales page all say so, and its
bookings, orders and sign-ups go to FluoDigital.

What it leads with, as checked 2026-12-11: QR menus with dish videos,
WhatsApp ordering and AI "ask the menu" chat each already exist elsewhere, so
the page doesn't claim any of them as new. It leads with the chef's own
digital twin (welcome and answers in English and Arabic, from the Twin plan),
"Ask the chef" (Ask the Card on a menu), print files made for the
restaurant, and the per-piece scan report. Keep "first" or "only" claims off
the page unless they're checked again.

- **Format**, one line per dish, parsed by `parseMenu` in `lib/talk.js`:
  `Name | Description | Price | tags | clip link`, and `# Section` starts a
  section. Only the name is required. Tags: `veg`, `vegan`, `gf`, `spicy`,
  `nuts`, `dairy`, `popular`, `chef`, `new`. A plain-number price is shown
  with the card's `currency` (default AED). Limits (`MENU_LIMITS`): 8,000
  characters, 10 sections and 60 dishes per language; a clip must be a direct
  `.mp4` link. The codes API refuses a menu that breaks these, with a message.
- **Guests get:** the welcome video, section links, filters (vegetarian,
  vegan, gluten-free, no nuts; shown only when a dish has that tag), dish
  clips that play in the card's player ("Back to the menu" returns to the
  film), and an order list with quantities and a total. The list is kept on
  the phone (`localStorage` `tc_order_<CODE>`). Filters, clips and the list
  make no request to this site.
- **Order on WhatsApp:** the button goes to `/t/<CODE>/go/order?items=s.i:q,…`
  (section and dish numbers, quantity up to 20). The server writes the message
  from the card's own menu and sends the guest to `wa.me/<card's number>`, so a
  link can't put other text, prices or a different number in it. The tap is
  counted as "Sent order (WhatsApp)". It's only a message: no payment and no
  POS link.
- On a menu card the WhatsApp button reads "Book a table", Ask the Card reads
  "Ask the chef", and the details form reads "Join our guest list for offers".
- Print files: `scripts/print-menus.mjs` (see `docs/menus/README.md`).

### Google Sheet

Every scan, play, tap and lead is appended to a Google Sheet by an Apps Script
web app: `public/sites/talk/crm-sheet.txt` (the admin page copies it). The
sheet gets three tabs: Activity (one row per event), Leads (with Status and
Notes columns to work the list) and Summary (counts per code and per event,
from QUERY formulas).

1. Create a Google Sheet. Extensions → Apps Script. Paste the script and put a
   long random key in `KEY`.
2. Run `setupSheet` once and allow access.
3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone.
4. Master sheet, every code: Vercel env `TALK_SHEET_URL` (the web app URL) and
   `TALK_SHEET_KEY` (the same key). The admin page shows "Google Sheet (all
   codes): ready" once both are set.
5. A client's own sheet, one code: "Copy client sheet script" on the code (its
   key is that code's report key), then paste the client's web app URL into
   "Client's own Google Sheet". Only `script.google.com/.../exec` URLs are
   accepted.

MongoDB stays the record. The sheet is a copy: if Google is slow or down, the
row is still in the report and its CSVs. Rows are sent after the response
(Vercel's `waitUntil`, `afterResponse` in `lib/talk.js`), so the sheet never
delays the video.

## Hologram mode (preview)

A card with `hologram: true` (set through the codes API; the admin page has no
switch yet) shows the video with a glow and scan lines and adds **See me in
your room**, which puts the camera picture behind it. It is a screen overlay,
not anchored AR. Film against pure black: the page blends black away with
`mix-blend-mode: screen`, so no transparent video is needed. The camera starts
only after a tap and nothing is recorded or sent. `/t/:code` allows the camera
in `next.config.js`; every other page blocks it. No extra requests to the
site. Sample: `HOLO01`, with a silent clip from the FluoDigital film, cut out onto black.

## Hosting videos on workflowstacks.com (current setup)

Until R2 is set up, client videos are files in this repo:

- Use-case videos already on the site, e.g.
  `/sites/founder-avatar-studio/use-cases/ast-digital-print-center-9x16.mp4`.
- Videos only for a card go under `public/sites/talk/media/<client>/`.
  Encode for phones first: 576×1024 (9:16), H.264, about 1 Mbps, AAC,
  `-movflags +faststart` (a 30 s film is about 2 MB).
- A new file needs a commit and a production deploy before its link works.
  Swapping a code between files that are already on the site needs no deploy.

The admin page only accepts direct video files (.mp4, .m4v, .webm, .mov).
YouTube, Google Drive, Instagram and web-page links are refused because the
player's `<video>` tag can't play them.

## Setup: video uploads (Cloudflare R2)

Without this, paste video links instead (e.g. files under `/sites/…`).

1. Cloudflare dashboard → R2 → create a bucket (e.g. `talk-media`).
2. Make it public through a custom domain (e.g. `media.workflowstacks.com`),
   or the r2.dev URL for testing.
3. Bucket → Settings → CORS policy:
   ```json
   [{ "AllowedOrigins": ["https://workflowstacks.com"],
      "AllowedMethods": ["PUT", "GET"],
      "AllowedHeaders": ["content-type"],
      "MaxAgeSeconds": 3600 }]
   ```
   Add the preview URL to AllowedOrigins while testing on a preview.
4. R2 → Manage API tokens → create a token with Object Read & Write on that
   bucket only.
5. Vercel → Project → Settings → Environment Variables:
   `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`,
   `R2_PUBLIC_BASE` (e.g. `https://media.workflowstacks.com`).

Uploads go from the browser straight to R2 with a 15-minute presigned URL;
no file passes through Vercel. The signature is computed locally
(`presignPut` in `lib/talk.js`, checked against botocore).

## Setup: WhatsApp scan alerts (Meta WhatsApp Cloud API)

1. Meta Business Manager → WhatsApp → add a dedicated business number.
2. Create a **Utility** message template, e.g. name `card_scanned`, body:
   `Your Print That Talks card {{1}} was just scanned: {{2}}.`
   ({{1}} = card name, {{2}} = place and time in Dubai time).
3. Create a permanent system-user token with `whatsapp_business_messaging`.
4. Vercel env: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_TEMPLATE`
   (`card_scanned`), optional `WHATSAPP_TEMPLATE_LANG` (default `en`).
5. In the admin page, put the owner's number on the code. Alerts are sent at
   most once per `alertMinutes` (default 10) per code.

Meta charges per template message; check current pricing for the UAE before
turning alerts on for many cards.

## Costs (docs/COSTS.md)

- `/t/<CODE>` and the admin routes are `force-dynamic` route handlers: no ISR
  output, so no ISR writes. Each scan is one short function call + 2–3 Mongo
  writes.
- Outbound calls: the WhatsApp send (2.5 s timeout) and the Google Sheet
  rows (8 s timeout, after the response), both in `lib/talk.js` with
  `cache: 'no-store'`, both from force-dynamic routes.
- A visit is now up to three short function calls (page, `play`, `watched`)
  plus one per tap or lead, each a Mongo insert. The sheet POST is mostly
  waiting on Google. Check Fluid Active CPU on the Usage page after the
  release (docs/COSTS.md).
- Video bytes are served by R2 (or the static site), never by a function.
- Voice reply and Welcome back add no calls: the reply tap replaces the
  WhatsApp tap, and the cookie is read and set inside the page request and
  the `/go/reply` redirect. The page HTML is a few hundred bytes larger.
- Ask the Card adds no calls: the answers are in the page and clips come
  from R2. Measured 2026-12-07 (gzip): FLUO01's page, with five questions,
  is 1,455 bytes larger per scan; a card without questions is 141 bytes
  larger (the new brand line). Its styles and script are sent only to cards
  that have questions.
- Swap contacts / ask on scan adds no calls per visit: a lead was already one
  call, and the sheet only changes when it's offered. One Resend email per
  lead when `notifyEmail` is set (from the same lead call, after the
  response). Measured 2026-12-10 (gzip): a card with `leadForm` on is about
  1.4 KB larger per scan (FLUO01 5,858 → 7,296 bytes; AST01 4,577 → 6,040).
  Its styles are sent only to cards with `leadForm` on.
- Talking menu adds no calls: filters, dish clips and the order list run in
  the page, and "Send order" is one `/go/order` call, like any other tap.
  Measured 2026-12-11 (gzip): MENU01's page (13 dishes, 4 questions) is
  10,314 bytes; FLUO01 7,296 and AST01 6,042, the same as before within a few
  bytes, because the menu's styles and script are sent only to cards with a
  menu. `/talking-menus` is a static page; its print PDFs and images are
  static files.
