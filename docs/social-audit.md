# Social Audit (`/social-audit`)

A free tool: a visitor enters a brand name and up to four profile links
(Instagram, TikTok, YouTube, LinkedIn). They get:

- an A–F grade per channel and overall, computed in code from verified numbers
  only (`lib/social-audit/score.js`);
- a strategy: positioning, audiences, pillars, channel roles, 90-day plan,
  campaigns, KPIs, watch-outs, lessons from their own posts;
- idea banks: 10 reels, 7 stories, 6 carousels;
- a creator (barter / influencer) plan with a DM template;
- a step-by-step implementation plan;
- a 30-day content calendar, downloadable as CSV;
- a "get this run for you" form that lands in `card_leads` with
  `source: 'social-audit'`.

Reports are shareable: `/social-audit?id=<id>`.

## How it runs

`POST /api/social-audit` validates input and starts data collection.
`GET /api/social-audit?id=` advances the audit one step per call
(`collecting → strategy → calendar → done`); the page polls every 3.5 s.
One step per call keeps every function invocation short (docs/COSTS.md).
The route exports `fetchCache = 'default-no-store'` and uses `rawFetch`.

## Where the numbers come from

| Platform | Source | Env |
| --- | --- | --- |
| YouTube | YouTube Data API v3 (free quota) | `YOUTUBE_API_KEY` |
| Instagram | Bright Data Web Scraper API | `BRIGHTDATA_API_KEY` (dataset id defaults to `gd_l1vikfch901nx3by4`, override with `BRIGHTDATA_DS_INSTAGRAM`) |
| TikTok | Bright Data | `BRIGHTDATA_API_KEY` + `BRIGHTDATA_DS_TIKTOK` (copy the id from the Bright Data Scraper Library) |
| LinkedIn | Bright Data | `BRIGHTDATA_API_KEY` + `BRIGHTDATA_DS_LINKEDIN` |
| Any | Numbers the visitor types (labelled "numbers you entered") | — |

Without a key a platform falls back to self-reported numbers. A channel with
fewer than two verified checks is shown as "not graded", never guessed.

## Spend guards

| Guard | Default | Env |
| --- | --- | --- |
| Audits per IP | 3 per 10 min | — |
| Audits per day (site-wide) | 60 | `SOCIAL_AUDIT_DAILY_CAP` |
| Bright Data profile lookups per day | 120 (≈ $0.18/day at $1.5 per 1K records) | `SOCIAL_AUDIT_BD_DAILY_CAP` |
| LLM calls per audit | 2 (strategy, calendar), up to 2 retries each | — |

LLM calls go through `lib/blog/llm.js` (`tier: 'strong'`, tag
`social-audit`), so they use whichever provider is configured (Gemini first)
and are logged to `audit_logs` like the blog pipeline.

## Data

- `social_audits`: one document per audit (input, channel data, grades,
  strategy, calendar, IP for abuse review — the IP is never returned by the API).
- `social_audit_usage`: `{ day, bd }` Bright Data lookups per day.
