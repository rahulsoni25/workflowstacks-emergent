# Print That Talks

QR-video products sold under Founder Avatar Studio: a QR code on a printed piece
opens a page that plays a video. Sold direct and through agency / print-shop
channel partners, who print the piece and resell the video.

| Where | What |
| --- | --- |
| `/ai-avatar/print-that-talks` | Product page: 8 products, prices, partner section, FAQ. Indexed, in both sitemaps and `llms.txt`. |
| `/t/<slug>` | Sample page opened by each sample QR code. `noindex`. |
| `/ai-avatar` | Nav link and a "Smaller budget?" panel under the pricing plans. |

Files: `public/sites/founder-avatar-studio/print-that-talks/` (`index.html`,
`sample.html`, `qr/*.svg`). Routes: `LANDING_PAGES` and `SAMPLE_SLUGS` in
`next.config.js`. Static files only: no route handler, no database, no ISR.

## Products and their samples

There is no purpose-made sample film yet. Each sample plays an existing film
from `/ai-avatar/use-cases`, and the sample page says what that film was
really made for.

| Slug | Product | Sample film | Fit |
| --- | --- | --- | --- |
| `menu` | Talking Menus | Mavericks Foody House ad film | Good: a food business |
| `packaging` | Talking Packaging | Bougie Bloom (twin presents the gift box) | Good |
| `ceo-gift` | CEO Greeting Gifts | The Digital Empire (FluoDigital) | Shows a twin, not a greeting |
| `invitation` | Video Invitations | Dr. Anil Sureen birthday greeting | Format only |
| `property` | Property Brochures | HM360° film, 9:16 | Pitch format, not a property |
| `exhibition` | Exhibition Kits | Al Meeraj car care centre | Good: a pitch with the number on screen |
| `certificate` | Talking Certificates | Dr. Anil Sureen birthday greeting | Format only |
| `seasonal` | Seasonal Greeting Cards | Bougie Bloom festive film | Festive, not a greeting |

Scripts and specs for purpose-made samples are in
`docs/print-that-talks-samples.md`.

To swap in a purpose-made sample, add the `.mp4` and `.jpg` poster, then change
`video`, `dur`, `tall` and `origin` for that slug in `SAMPLES` in
`sample.html`, and the "Sample plays" line on `index.html`. The QR codes do not
change.

## Prices (customer prices, AED, excluding VAT and printing)

Link 199 · Studio 799 · Twin Starter 2,999 (twin + 2 videos) · Extra twin
video 899. Add-ons: Arabic version +50% of that video's price, 48-hour rush
+30%, hosting renewal 149 a year per QR code. Partner prices are not on the
page; partners are asked to request the price sheet on WhatsApp.

## Regenerating the QR codes

Only needed if a slug or the domain changes. Keep the slug list in step in
three places: `SAMPLE_SLUGS` (next.config.js), `SLUGS`
(scripts/print-that-talks-qr.mjs) and `SAMPLES` (sample.html).

```bash
npm i --no-save qrcode@1.5.4 && node scripts/print-that-talks-qr.mjs
```

## Delivering an order

Customer cards use Talking Codes (`docs/talking-codes.md`): a code per order,
video swaps without reprinting, the scan report, and the CRM buttons, details
form and Google Sheet. Two printed examples are in `docs/cards/`.
Not built yet: an order form, payments and renewals.
