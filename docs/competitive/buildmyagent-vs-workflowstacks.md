# BuildMyAgent.io vs WorkflowStacks.com — competitive analysis

Written 2026-11-30 from this repository, the live workflowstacks.com site, the
Meta Ad Library, and search-indexed public pages. Every number carries its
source. Where a figure is modelled, self-reported or conflicting, it says so.

## Scope and limits — read first

- **Spelling.** The request said "buildmyagents.io" (plural). Web search returns
  nothing for that domain; every result points to **buildmyagent.io** (singular).
  This analysis covers buildmyagent.io. If a different site was meant, the
  comparison needs redoing.
- **The competitor's own pages could not be opened from this session.** The
  cloud environment's network policy refused buildmyagent.io, trustmrr.com,
  web.archive.org, producthunt.com and trustpilot.com (proxy 403, "no rule or
  network setting allows this host"); a request to widen the policy was
  rejected by the environments service. Google's PageSpeed API answered 429
  (daily quota exhausted). So the competitor's robots.txt, sitemap, llms.txt,
  schema markup, framework and Lighthouse scores are **unverified**. What is
  reported below about their technical SEO comes from what search engines have
  indexed and from third-party pages, and is labelled as such.
- **"Recipe".** Neither site has a feature called "recipes" (searched both;
  the only hits in this repo are a HowTo-schema comment in `app/s/[slug]/page.js`
  and a folder-name pattern in `lib/codeflow.js`). The word is read here as
  "the formula that makes BuildMyAgent money", which is what §7 answers.
- **Evidence tiers** used throughout:
  - **[V]** verified directly: this repo, live fetch of workflowstacks.com, Meta Ad Library API.
  - **[I]** search-indexed snippet of the competitor's own page (their words, not fetched by us).
  - **[T]** third-party tracker, directory or review site (modelled or self-reported).
  - **[?]** conflicting or unverifiable.

## 0. Key findings

1. **They are not the same kind of business.** BuildMyAgent.io is a hosted,
   credit-metered, white-label AI-agent SaaS sold to people starting AI
   automation agencies. WorkflowStacks is a free, quality-gated directory of
   open-source skills/MCP servers with an agent builder, monetised through
   one-time tools, done-for-you builds, a creator revenue share and a video
   production service. [V]/[I]
2. **BuildMyAgent's money is subscription MRR.** TrustMRR (Stripe-connected,
   last updated 2026-08-21) shows $18,776 MRR, 376 active subscriptions,
   $710,886 all-time revenue, revenue down 28% in 30 days, and the business
   listed for sale at $289,000. [T] WorkflowStacks publishes no revenue
   figures and none exist in this repo. [V]
3. **Their growth engine is a person, not a website.** Co-founder Albert
   Olgaard's YouTube channel (~82K followers per CreatorDB, 2026-10-02 [T])
   publishes multi-hour free courses in which BuildMyAgent is "the tool I use",
   a $97/month Skool community ("The 1% in AI", 400–725 members across
   snapshots [T]) sits mid-funnel, Meta ads push a free course / refund-if-you-
   complete challenge (327 ads on the founder's page, latest batch Feb–Mar
   2026, none active today [V]), and a 40% revenue-share affiliate program on
   Rewardful [I] produces the review and coupon pages that fill their search
   results.
4. **Their SEO is thin; ours is engineered but unrewarded.** Search engines
   show roughly nine buildmyagent.io URLs: home, pricing, community,
   marketplace, integrations, terms, privacy, a chat-widget URL and an app
   workspace URL; no blog or guides; the same title on home and pricing; a meta
   description still describing the old TestMyPrompt product. [I]
   WorkflowStacks scores 8.9/10 on its own SEO/AEO/GEO audit with llms.txt,
   AI-crawler rules, schema on every page type and 1,194 sitemap URLs, yet
   Search Console shows 1 click and 16 impressions for the week of 15–21 Nov
   2026 and only the homepage confirmed indexed. [V]
5. **The gap is distribution and a recurring product, not markup.**
   WorkflowStacks has no video channel, no community, no affiliate program, no
   paid acquisition, no subscription and seven unrelated offers on one domain.
   Those are the parts of the BuildMyAgent recipe we are missing (§7–8).

## 1. What each company is

| Dimension | BuildMyAgent.io | WorkflowStacks.com |
|---|---|---|
| Category | Hosted no-code "AI automation platform": build chat agents by chatting with AI, deploy to web widget, SMS, WhatsApp, Instagram; agencies manage clients in sub-accounts. [I: buildmyagent.io home, /terms] | Free quality-gated catalog of open-source AI skills, agents and MCP servers (2,630+ scored per live homepage [I]; 1,015 skill URLs in the sitemap [V]) that install into Claude, ChatGPT or Gemini; agent builder; n8n templates; MCP connector; CLI. [V: README, llms.txt] |
| Who runs it | Shiney.ai Inc., Delaware corporation [I: /terms]. Co-founders Albert Olgaard (Copenhagen; also shown as Albert Bakhoj) and Oliver Rasmussen (Shiney.ai since Dec 2022) [T: LinkedIn, pv magazine 2024-08-15]. Tracxn names different founders [?]. | Rahul Soni / FluoDigital, Dubai and Mumbai [V: llms.txt]. |
| Lineage | Shiney.ai: AI SMS/email re-engagement for solar installers (2024) → TestMyPrompt: prompt-testing tool (DevHunt 2024-07-23; Product Hunt 2025-03-04) → BuildMyAgent "V1 is LIVE" short ≈ Oct 2025 (405 days before 2026-11-30, relative age only). [T] | Live since at least May 2026 (sitemap commit 31 May 2026 and Search Console data from July 2026 cited in `docs/INDEXING-DIAGNOSIS.md`). Repo history here starts 2026-09-25 (88 commits). [V] |
| Runs anything? | Yes: hosts and executes agents, metered in credits. [I: pricing "bulk credit deals"; T: 500/3,000/10,000 credits per tier] | No: "WorkflowStacks does not host or execute anything." [V: llms.txt] |
| Integrations claim | 600+ (integrations page), 750+ (pricing), 800+ (home). [I, inconsistent] | n/a (links to upstream repos). |
| Community claim | "10,000+ AI builders" (page title); 50,000+ and 100,000+ elsewhere on the same page. [I, inconsistent] | `/community` is a gallery of remixable agents; `/members` a LinkedIn-joined directory. No chat community. [V] |
| Reviews | Trustpilot: 45 reviews, TrustScore 4.5–4.8 depending on snapshot, listed under testmyprompt.com. [T] Scam Detector 5.8/100 and Gridinsoft 28/100 (algorithmic outliers). [T] | No Trustpilot/G2 presence found. |

## 2. Revenue streams

### BuildMyAgent.io

| Stream | Price / terms | Source |
|---|---|---|
| Starter subscription | $25/mo, 1 sub-account, basic support | [I] pricing page snippet |
| Growth subscription ("Most Popular") | $79/mo, 5 sub-accounts, advanced demos, marketplace; first month 75% off ($19.75) | [I] |
| Scale subscription | $297/mo, unlimited sub-accounts, white-label demos | [I] |
| Enterprise | $2,000+/mo, bulk credit deals, priority support | [I] |
| Annual billing | 40% off | [I]; coupon sites repeat it [T] |
| Usage credits | 500 / 3,000 / 10,000 per tier | [T] embeddable.co, topaitoolsreview — not on the official snippet |
| Skool community "The 1% in AI" | $97/mo, rising to $129/mo at 700 members; 30-day challenge refunds the first month on completion | [I] skool.com/top1percent/about; [T] SkoolCharts est. $33K MRR, 449 members 2026-10-25 |
| Courses | Free multi-hour YouTube courses; 8-hour "Build & Sell" course (mid-2026) | [T] |
| Marketplace | Businesses post projects, builders apply; operator "solely a connection tool" — no fee disclosed | [I] /terms, /marketplace |
| Affiliate program (a cost, but part of the model) | 40% of all revenue from referred paying customers, via Rewardful; `?via=` links | [I] buildmyagent.getrewardful.com; /terms |

Revenue figures (all third-party, Stripe-connected tracker; dates matter):

| Metric | Value | Source / date |
|---|---|---|
| MRR | $18,776 | TrustMRR, updated 2026-08-21 [T] |
| Active subscriptions | 376 | TrustMRR 2026-08-21 [T] |
| Last 30 days revenue | $15,208 | TrustMRR page title [T] |
| All-time revenue | $710,886 | TrustMRR [T] |
| 30-day revenue trend | −28% | TrustMRR [T] |
| Profit margin (self-reported) | 88% | TrustMRR [T] |
| Founded | 2025 (Feb 2025 per another listing) | TrustMRR [T] |
| For-sale asking price | $289,000 | TrustMRR [T] |
| Conflicting figures | $19.3K MRR / 1,012 subs / $1.1M+ lifetime (same TrustMRR page summary); ~$41K MRR / 958 subs (Surgent); ~$16K MRR / 342 subs / $14,277 last 30 days (Founders Market) | [?] different capture dates |

Reading: a real, verifiable five-figure MRR, declining through 2026, with the
founders shopping the asset. Churn is not published; the subscription count
falling from ~1,000 to 376 across snapshots is consistent with churn but is not
proof of it.

### WorkflowStacks

| Stream | Price / terms | Source |
|---|---|---|
| Catalog, builder, 12 n8n templates, MCP connector, CLI | Free | [V] `app/pricing/page.js`, llms.txt |
| Premium tools / bundles | $29–$39 one-time, token-gated download | [V] `lib/bundles.js` |
| Done-for-you agent | from $500, delivered in 7 days | [V] `app/build-for-me/page.js` |
| Enterprise / teams | custom (team access, private skills, SLA) | [V] `app/enterprise/page.js` |
| Creator marketplace | creators keep 85%, platform fee 15%, Stripe Connect payouts | [V] `lib/stripe.js` PLATFORM_FEE_PCT, `app/earnings/page.js` |
| Group-buy deals | vendor-submitted discounts, reviewed before listing | [V] `app/deals`, `app/partner` |
| Founder Avatar Studio (FluoDigital) | AED 6,000 / 11,000 / 18,000 per month, 3-month minimum, paid media from AED 3,000 | [V] llms.txt |
| Talking Codes (QR video platform) | recent commits; no public price found | [V] git log |
| Actual revenue | **Not in the provided sources.** No revenue data exists in the repo or publicly. | — |

## 3. Target audience

| | BuildMyAgent.io | WorkflowStacks |
|---|---|---|
| Stated | "AI prompt software for AI Automation Agencies" (home meta) [I]; plans framed by client count ("first client", 5 sub-accounts, unlimited) [I]; Skool: "start your own AI business" [I]; YouTube: "helped 100,000+ founders start their own AI Business" [I] | "founders, marketers and operators who want a working AI agent without writing code" [V `lib/positioning.js`]; "founders, agencies, ecommerce and sales teams" [V llms.txt]; per-tool hubs for Claude Code, Cursor, Windsurf, Antigravity users [V `/for`]; creators who want to sell skills [V `/learn/creators`]; Dubai/Mumbai founders for avatar videos [V] |
| Persona count | One: the aspiring/early AI-automation-agency owner, non-technical, paying in EUR/USD. | At least five: no-code founder, developer using an AI IDE, n8n automator, skill creator, UAE/India founder buying video. |
| Geography signal | EU founders (Copenhagen; EUR ad account); US entity (Delaware); English content. [V/T] | Global English site; services priced in AED. [V] |
| Buyer motive | "Make money selling AI agents to local businesses." | "Get a working agent / find a vetted tool for free." |

Observation: one promise lets BuildMyAgent write one ad, one course, one
community, one pricing ladder. WorkflowStacks' breadth is an asset for
coverage and a liability for message, which the Oct 2026 positioning audit
already flagged (six different one-liners across the site, `lib/positioning.js`).

## 4. Launch and growth — organic

### BuildMyAgent.io

| Channel | Evidence |
|---|---|
| Founder-led YouTube | Albert Olgaard channel, ~81.6K followers, +4K in 30 days (CreatorDB 2026-10-02) [T]; "tutorial-focused… multi-hour course videos" [T]; product videos "How To Build AI Agents in 2026 (BuildMyAgent Full Course)", "I Built E-Commerce AI Agent in 15 Minutes (BuildMyAgent + Shopify)" with referral code for 1,000 free credits [I/T]; "BuildMyAgent.io V1 is LIVE!" short ≈ Oct 2025 [T]. Second channel "BuildMyAgent" (@TryBuildMyAgent) and co-founder channel @oliverrasmussenai exist [I]. |
| Paid community | Skool "The 1% in AI": $97/mo entry, 400 (about page) → 449 (2026-10-25) → 725 (Tools4Skool) members across snapshots; price rises to $129 at 700 members; 30-day challenge refunds month 1 if completed, 90-day challenge refunds another month. [I/T] A Trustpilot 1-star review says the refund was denied because "you must post every day inside the Skool community" and a $39 charge recurred. [T] |
| Free community | "Join 10,000+ AI Builders" page on the product site. [I] |
| Affiliates | Rewardful program paying 40% of referred revenue [I]; `?via=` landing URLs indexed [I]; the SERP for the brand is dominated by affiliate/coupon/review pages (affiliateweapons, colormango, tenereteam, topaitoolsreview, toolmage) [T]. |
| Launch platforms | Product Hunt: only TestMyPrompt (2025-03-04) [T]; DevHunt (2024-07-23) [T]; no BuildMyAgent Product Hunt, Hacker News or Reddit launch found. |
| Reviews | Trustpilot 45 reviews, 96% five-star in the latest snapshot, one 1-star; founder replies personally. [T] |
| Content SEO | No blog, docs or guides indexed (`site:buildmyagent.io` returns ~9 URLs). [I] |
| Social | Instagram @buildmyagent and @albert.olgaard, Facebook page "Buildmyagent.io" and "Testmyprompt.com" page. [I] (Instagram metadata fetch returned 429.) |

### WorkflowStacks

| Channel | Evidence |
|---|---|
| Email | Monday "Hot/Top/Rising" issue and Thursday digest; GA4 peaks on Mondays (~100 views vs 25–60 on other days, Oct 2026); double opt-in since 2026-10-20. [V `docs/STRATEGY.md`, git log] |
| Developer distribution | MCP connector (`/api/mcp`, OAuth), `npx workflowstacks add`, Claude Code plugin marketplace with five UI skills, README badges for creators. [V README] |
| Creators | 85% revenue share, featured-creator email, badge markdown. [V] |
| Launch platforms | A Product Hunt product page exists under the slug "build-sell-ai-agents-get-paid" with the tagline "scans 1,500+ repos daily, keeps only what scores 8/10+" (search snippet) [I]; date and upvotes could not be fetched. `docs/STRATEGY.md` (2026-10-20) records no Product Hunt / Hacker News / Reddit launch and prescribes one. [V] |
| Content SEO | 26 blog posts, 17 outcome pages, 13 templates, 13 MCP guides, 10 `/for` hubs, 19 `/best` hubs in the sitemap [V]; blog pipeline published nothing since 2026-10-18 with 21 drafts held [V report 2026-11-23]. |
| Video / community / affiliates / reviews | None wired into the site. `grep` for affiliate/referral/skool in `app` and `lib` finds only the deals and analytics modules. [V] |

## 5. Launch and growth — paid

### BuildMyAgent.io (Meta Ad Library, queried 2026-11-30) [V]

| Fact | Value |
|---|---|
| Advertising page | "Albert Olgaard", page ID 616866394838808; the same page ran ads as "Testmyprompt.com" in July 2025 |
| Total ads ever on that page (estimated) | 327 |
| July 2025 batch | 4 ads, headline "1:1 help from me and Olli 🤯", created 2025-07-24, EUR |
| Feb–Mar 2026 batch | Dozens of near-identical ads, headlines "FREE if you complete it ➡️" and "100% Free AI Course ➡️", created 2026-02-09 through 2026-03-09, EUR |
| Active ads today | 0 |
| Ads mentioning "workflowstacks" | 0 |

Pattern: a founder-page ad account spending in EUR, launching 10–20 creative
variants per batch (creative testing), sending traffic to a free course or
the refund-if-you-complete challenge rather than to the pricing page. The
challenge converts into the $97 Skool, which converts into the SaaS. Google
Ads could not be checked from this session.

### WorkflowStacks

No ads in the Meta Ad Library [V]; no ad spend, pixel-driven campaign or
landing-page experiment in the repo beyond measurement IDs reported by
`http-check.yml` [V]. Acquisition is 100% organic.

## 6. SEO, AEO and GEO side by side

| Check | BuildMyAgent.io | WorkflowStacks |
|---|---|---|
| Pages indexed | ~9 URLs incl. `/widget/<id>` and `/agents/workspace/build_…` (app pages leaking into the index) [I] | Sitemap 1,194 URLs [V live]; Search Console sample: only `/` "Submitted and indexed"; `/skills`, `/collections`, blog post "unknown to Google"; templates/automate/mcp pages "Crawled – currently not indexed" since Jul–Aug 2026 [V report 2026-11-23] |
| Titles | "BuildMyAgent - AI Automation Platform" on home **and** pricing, and on white-label widget domains (testmyprompt.com/widget…, demo.shiney.ai) → duplicate titles across pages and domains [I] | Unique titles per page; 2 over 65 chars flagged [V audit] |
| Meta description | Home still: "AI prompt software for AI Automation Agencies. Build and test your prompts faster…" — the previous product [I] | Present everywhere; 12 over 165 chars flagged [V audit] |
| robots.txt / sitemap / llms.txt | Unverified (blocked) [?] | robots allows GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended etc.; blocks Ahrefs/Semrush-class bots at robots and Vercel firewall; sitemap + llms.txt + llms-full.txt generated from live registries [V] |
| Structured data | Unverified; FAQ headings on home suggest FAQ content [?] | Organization, WebSite+SearchAction, FAQPage (home, automate), SoftwareApplication+Offer+interactionStatistic (skills, templates, MCP), BreadcrumbList, ItemList, HowTo (stacks), Product/Offer (bundles, deals), VideoObject/Service/Person (ai-avatar) [V] |
| Core Web Vitals | Unverified (PageSpeed quota) [?] | Mobile Lighthouse perf: home 74, inner pages 91–95; LCP 2.4–2.9s; no field data (too little traffic) [V report] |
| Content depth | No blog/guides found [I] | 26 posts, 17 outcome pages, 13 template guides, 13 MCP guides, 10 tool hubs [V]; blog stopped 2026-10-18 [V] |
| Traffic | Modelled: 24.9K/mo (ToolMage, −16% MoM, 2025-11-13), 103.3K (topaitoolsreview, Nov 2025–Jan 2026), 161K (affiliateweapons, undated) — spread shows these are estimates [T] | GA4 ~25–60 views/day (Oct 2026) [V]; GSC 28-day: 1 click / 34 impressions [V] |
| GEO measurement | Unknown | `lib/ai-referrers.js` classifies ChatGPT/Perplexity/Claude/Gemini referrers and AI crawler UAs, but is consumed only by `lib/analytics.js`; the weekly report JSON has no AI-referral or AI-crawler fields [V] |
| Indexing push | Unknown | IndexNow weekly to Bing (feeds ChatGPT search/Copilot) [V `.github/workflows/indexnow.yml`] |
| Reliability | Unknown | Vercel Hobby plan; project paused 14–18 Nov 2026 (HTTP 402); weekly SEO collector did not run 2026-11-23; Hobby terms forbid commercial use [V `docs/COSTS.md`, review 2026-11-23] |

Verdict: BuildMyAgent does not grow through search. Its brand SERP is
outsourced to affiliates. WorkflowStacks has the better technical surface by a
wide margin and is still not being indexed, which `docs/INDEXING-DIAGNOSIS.md`
attributes to a site-level quality verdict on ~2,500 README-derived pages, not
to markup. More markup will not fix that; authority (links, mentions, usage)
will.

## 7. The BuildMyAgent recipe, step by step

1. **One buyer, one promise.** "Start an AI agency, land your first client."
   Pricing is denominated in clients (sub-accounts), the marketplace exists to
   hand you clients, the community sells the lifestyle. [I]
2. **Founder is the channel.** Free multi-hour courses on YouTube; the product
   is the tool used on screen; every video carries a referral code with free
   credits. ~82K followers is the top of the funnel. [T]
3. **Paid community as the mid-funnel.** $97/mo Skool with a completion
   refund that requires daily posting (engagement mechanic), a price step at
   700 members (scarcity), weekly "Tech Call with Albert". [I/T]
4. **Meta ads to a free lead magnet, never to pricing.** Batches of 10–20
   variants, EUR account, "100% Free AI Course", "FREE if you complete it". [V]
5. **Affiliate army at 40% recurring share.** Affiliates write the comparison,
   coupon and review pages, so the brand SERP is full without the company
   writing a blog. [I/T]
6. **Usage-metered recurring billing.** Credits and sub-accounts make revenue
   scale with the customer's client count; enterprise is "bulk credit deals". [I/T]
7. **Proof loops.** Trustpilot invitations (45 reviews), testimonials on the
   landing page, "10,000+ builders", founder replies to reviews. [I/T]
8. **Verifiable MRR as marketing.** A Stripe-connected TrustMRR profile turns
   revenue into a public credential, and into an exit listing at $289K. [T]

Weak points in their recipe (also sourced): MRR down 28% in 30 days [T];
refund and recurring-charge complaints [T]; trust scanners flagging the domain
[T]; inconsistent integration and member counts [I]; stale meta description
and duplicate titles [I]; two renames in 18 months (Shiney → TestMyPrompt →
BuildMyAgent) splitting reviews across domains [T]; no owned search presence [I].

## 8. What WorkflowStacks lacks, and the technical fixes

The ranking is by expected impact on the two numbers that matter here
(recurring revenue and qualified traffic), and each item names the files.
Items 1–3 are owner decisions with code implications; 4–10 are build work.

| # | Gap vs the recipe | What to build / change | Where |
|---|---|---|---|
| 1 | **No recurring revenue product.** Everything is one-time or bespoke, so there is no MRR to grow, measure or show. | Add one monthly plan to the existing Stripe wiring (e.g. "Pro": private skills, competitor-watch alerts from `lib/bundles.js`, team seats). Keep the catalog free. | `lib/stripe.js`, `app/pricing/page.js`, checkout handlers in `app/api/[[...path]]/route.js` |
| 2 | **Hosting that can go dark.** A paused project is an outage to Googlebot and to any funnel. Hobby also forbids commercial use. | Move to Vercel Pro or equivalent before any launch spend; keep `cost-guard` rules. | `docs/COSTS.md`, `vercel.json` |
| 3 | **No founder-led video.** The repo ships a full YouTube skill set (`.claude/skills/yt-*`) but no channel feeds the site. | Record the `/for/claude-code` and template walkthroughs; embed with `VideoObject` schema (pattern already exists on `/ai-avatar`). | `app/for/[tool]`, `app/templates/[slug]`, `lib/schema.js`, `app/ai-avatar` as the template |
| 4 | **No referral or affiliate program.** `/partner` is for vendors listing deals; nothing pays a referrer. Stripe Connect already exists for creators. | Add `?via=<handle>` capture in middleware (30-day cookie), pass `referrer` into Stripe Checkout metadata, credit the referrer's Connect account on webhook. Or wire Rewardful as the competitor did. | `middleware.js`, `/api/stripe/*` in `app/api/[[...path]]/route.js`, `app/earnings/page.js` |
| 5 | **No lead magnet; the hero CTA is a search box.** Email is the only channel that measurably works (Monday peaks). | A 5-day "first working agent" email course as the primary CTA on `/`, `/for/*` and template pages, using the double-opt-in list that exists; tag source `course`. | `app/HomeClient.js`, newsletter handlers (sources list at ~line 477 of the API route), `lib/email.js` |
| 6 | **Proof is recorded but hidden.** Installs, CI-verified installs and creator payouts exist in the data but not on the homepage or in snippets. | A live proof strip (installs this week, verified installs, creators paid) on `/`, and `interactionStatistic` on hub pages, not only skill pages. | `app/HomeClient.js`, `lib/schema.js`, `lib/track-install-server.js` |
| 7 | **No reviews surface.** Deals page deliberately carries no rating markup (correct), but nothing collects real reviews anywhere. | Collect post-install and post-download reviews (one question, one line), store them, and emit `Review`/`AggregateRating` only where ≥5 real reviews exist. | new collection in `lib/mongo.js`, `app/templates/[slug]`, `app/tools`, `lib/schema.js` |
| 8 | **GEO is unmeasured.** AI-referrer and AI-crawler classification exists but never reaches the weekly report. | Log `aiCrawlerFor(userAgent)` hits in middleware (counter per vendor per day) and `aiEngineFor(referrer)` in analytics; add both to `scripts/seo-report` output and the weekly markdown. | `middleware.js`, `lib/ai-referrers.js`, `lib/analytics.js`, `scripts/` report writer |
| 9 | **Sitemap still too wide for a site under a quality verdict.** 1,185–1,194 URLs, 85% catalog; audit flags >600. | Raise `minGuideRichness` in the gate as `docs/STRATEGY.md` §4 prescribes; list only pages with ≥600 chars of our own guide; keep `/for`, `/templates`, `/automate`, `/blog` at priority 0.8+. | `lib/skill-gate.js`, `app/sitemap.js` |
| 10 | **Nobody owns the comparison SERP.** The competitor's brand results are written by affiliates; ours do not exist. | Static `/vs/<slug>` pages (WorkflowStacks vs skills.sh, Smithery, BuildMyAgent, Voiceflow…) from a registry like `lib/mcp-servers.js`, each with `FAQPage` schema, honest feature tables, and links into `/for/*`. | new `lib/vs.js`, `app/vs/[slug]/page.js`, `app/sitemap.js`, `middleware.js` STATIC_LOOKUPS |
| 11 | **Pipelines are red.** Blog stopped 2026-10-18; weekly collector skipped 2026-11-23. | Re-run `weekly-seo-review.yml` by hand, fix the cron, unblock the 21 held posts (judge threshold or provider keys). | `.github/workflows/weekly-seo-review.yml`, `blog-daily.yml`, `lib/blog` |
| 12 | **Audit nits.** 2 titles >65 chars, 12 descriptions >165 chars. | Trim the description builder that appends "· N installs · install verified". | `app/skills/[id]/page.js` |
| 13 | **Launch still not done.** The owner playbook from 2026-10-20 (Product Hunt + Show HN same day, n8n forum, directory submissions, creator badges) is unexecuted apart from the PH product page. | Execute it once items 2 and 11 are green so the traffic lands on a live, indexable site. | `docs/STRATEGY.md` §3 |

What **not** to copy: credit-metered hosting (WorkflowStacks' whole position is
"we host nothing"), refund-on-completion mechanics that generated the
competitor's only 1-star reviews, and renaming the product.

## 9. Sources

Verified directly [V]
- This repository: `README.md`, `docs/STRATEGY.md`, `docs/INDEXING-DIAGNOSIS.md`, `docs/COSTS.md`, `reports/seo/2026-11-23.md`, `reports/seo/2026-11-23-review.md`, `app/pricing/page.js`, `lib/stripe.js`, `lib/bundles.js`, `app/earnings/page.js`, `app/build-for-me/page.js`, `app/enterprise/page.js`, `app/robots.js`, `app/llms.txt/route.js`, `lib/ai-referrers.js`, `lib/positioning.js`, `middleware.js`, `vercel.json`, `.github/workflows/indexnow.yml`, git log (88 commits, 2026-09-25 → 2026-11-30).
- Live fetch 2026-11-30: workflowstacks.com `/`, `/robots.txt`, `/sitemap.xml` (1,194 URLs), `/llms.txt`, `/pricing`, `/about`, `/skills/browser-use`, `/builder`, `/for/claude-code`, `/blog`, `/hot`, `/templates/ai-support-agent`.
- Meta Ad Library API, 2026-11-30: search terms "buildmyagents" (0), "workflowstacks" (0), "buildmyagent" (219 est., mixed advertisers), "testmyprompt" (4); page ID 616866394838808 all statuses (327 est.) and active (0).

Competitor's own pages as indexed [I]
- buildmyagent.io: `/`, `/pricing`, `/community`, `/marketplace`, `/integrations`, `/terms`, `/privacy-policy`, `/widget/68570c15474b5c5ca7a11cb1`, `/agents/workspace/build_31355033`, `/?via=elena`; testmyprompt.com `/terms` and `/widget/…`; buildmyagent.getrewardful.com/signup; skool.com/top1percent/about; youtube.com channel UCdrYxpEy-e8uVDWYzFK3dCA and @TryBuildMyAgent.

Third-party [T]
- trustmrr.com/startup/buildmyagent-io (updated 2026-08-21); surgent.dev/inspirations/buildmyagent-io; foundersmarket.xyz/business/buildmyagent-io; tracxn.com company profile; trustpilot.com/review/testmyprompt.com (45 reviews snapshot); skoolcharts.com/c/top1percent (2026-10-25); tools4skool.com; creatordb.app/creatorstats/albertolgaard (2026-10-02); producthunt.com/products/testmyprompt-com/launches (2025-03-04); devhunt.org/tool/testmyprompt (2024-07-23); pv-magazine.com 2024-08-15; LinkedIn profiles of both co-founders; toolmage.com (2025-11-13); topaitoolsreview.com; affiliateweapons.com; colormango.com; embeddable.co/alternatives/buildmyagent; aistartmeup.com review; scam-detector.com; gridinsoft.com; github.com/orgs/community/discussions/165628 (Jul 2025); producthunt.com/products/build-sell-ai-agents-get-paid (WorkflowStacks listing, snippet only).

Could not be verified from this session: buildmyagent.io robots.txt, sitemap,
llms.txt, schema, framework, Lighthouse; Wayback first-capture dates; Product
Hunt dates and votes for the WorkflowStacks listing; Google Ads activity;
Instagram follower counts (HTTP 429); any WorkflowStacks revenue figure.

## 10. Building features, rated out of 10

Added 2026-11-30. Scores are judgments made from the evidence named in each
row; the tier tag says how solid the evidence is ([V] verified in this repo or
live site, [I] indexed snippet of the competitor's own page, [T] third party).
Where no source describes a BuildMyAgent capability the cell says **n/e** (not
evidenced) and the row is excluded from that product's average rather than
guessed. "Building" means everything a person does to go from an idea to an
agent or automation that works somewhere.

| # | Dimension | BuildMyAgent.io | WorkflowStacks | Evidence |
|---|---|---|---|---|
| 1 | Build method and authoring UX | **8** — chat-to-build ("deploy AIs in minutes by chatting with AI"), prompt-based builder with personas and templates, hosted editor | **4** — three steps: goal → Groq `llama-3.3-70b-versatile` recommends 4–7 skills (OpenRouter fallback) → blueprint. The blueprint itself is string concatenation of skill name, category, description and README preview plus four generic rules; no model composes it | BMA [I home], [T aistartmeup]; WFS [V `app/api/recommend-skills/route.js`, `app/api/[[...path]]/route.js` ~L3306–3380] |
| 2 | Templates and starting points | **6** — pre-built templates for appointment booking, lead qualification, customer support; count unknown | **7** — 12 complete n8n workflow JSONs (5–6 min setup), 17 outcome pages, 4 packs, 4 playbooks, 4 personas, 7 verified slash commands, finishing kits | BMA [T aistartmeup]; WFS [V `lib/templates.js`, `lib/outcomes.js`, `lib/collections.js`, `lib/commands.js`] |
| 3 | Component library the builder draws from | **8** — 600+/750+/800+ hosted connectors (Gmail, Slack, Stripe, Shopify, Google Calendar; Zapier and Make per ToolMage); counts inconsistent | **7** — 2,630+ scored open-source skills, MCP servers and agents behind an 8/10 gate; the user's own AI tool runs them, the site does not | BMA [I integrations, pricing, home], [T ToolMage]; WFS [I live home], [V `lib/skill-gate.js`] |
| 4 | Deployment channels | **8** — embeddable web widget (branding, language, layout), SMS, WhatsApp, Instagram, Messenger, share link, custom domain on higher tiers | **6** — paste into Claude, ChatGPT or Gemini; SKILL.md zip for Claude apps and Claude Code; MCP connector with OAuth library; CLI; Claude Code plugin marketplace; n8n import; 9 install targets. No customer-facing channel (no widget, no WhatsApp) | BMA [T aistartmeup, ToolMage], [I integrations]; WFS [V `lib/claude-skill.js`, `app/api/mcp/route.js`, `lib/install-targets.js`, README] |
| 5 | Hosting and runtime | **8** — hosted execution metered in credits (500/3,000/10,000 per tier), bring-your-own OpenAI key | **2** — hosts and executes nothing, by design; agents run in the user's tool or n8n instance | BMA [I pricing, privacy], [T credits]; WFS [V llms.txt] |
| 6 | Testing and QA | **7** — "unlimited testing" on pricing; TestMyPrompt heritage ("test our AI prompts with 1000s of conversations at a time"); shareable interactive demos. Current depth unverified | **5** — strong on components: weekly CI-verified installs, install-readiness levels, deterministic Codeflow repo analysis, prompt-injection scan, nightly security monitor, `/api/did-it-work` feedback. Nothing tests the agent the builder produced | BMA [I pricing], [T co-founder LinkedIn post, ToolMage]; WFS [V `.github/workflows/verify-installs.yml`, `lib/install-readiness.js`, `lib/codeflow.js`, `lib/content-safety.js`, `vercel.json` crons] |
| 7 | Knowledge, memory, RAG | **n/e** — no source describes document upload, website training or memory | **3** — only inside templates (the AI Support Agent template has conversation memory) and via catalog tools the user installs | WFS [V llms.txt template list] |
| 8 | Agency and multi-client features | **9** — sub-accounts 1 / 5 / unlimited, basic → advanced → white-label demos, custom domain, client share-link to connect their own accounts, marketplace to find clients | **3** — enterprise page promises white-label agents and private skills at a custom quote; "My Library" shared between site and MCP; no sub-accounts, no branded demo | BMA [I pricing, terms, marketplace], [T aistartmeup]; WFS [V `app/enterprise/page.js`, `lib/library.js`] |
| 9 | Monetisation for the builder | **6** — marketplace where businesses post projects and builders apply (operator "solely a connection tool"); 40% affiliate share | **7** — sell agents at a set price: Stripe Checkout, HMAC unlock tokens, 300-char public preview, 85% payout via Stripe Connect; creator profiles; deals listing. No evidence of sales volume | BMA [I terms, marketplace, Rewardful]; WFS [V `lib/agent-access.js`, `lib/stripe.js`, `app/earnings/page.js`] |
| 10 | Openness and portability | **3** — closed, hosted, credit-metered, not open source (GitHub discussion, Jul 2025) | **10** — MIT repo; every output is a file the user keeps (prompt, SKILL.md zip, n8n JSON); every listing links to its upstream source | BMA [T github.com/orgs/community/discussions/165628]; WFS [V README, `lib/claude-skill.js`] |
| 11 | Curation and trust signals on components | **5** — first-party connectors, no public quality or security report found | **9** — 8/10 rewrite-score gate, live GitHub stars/forks/recency, dead-repo detection, install-verified badge, injection scan | WFS [V `lib/skill-gate.js`, `lib/skill-relevance.js`, verify-installs] |
| 12 | Developer and automation surface | **5** — API-key integration (BYOK), Zapier/Make via ToolMage, embeddable widget; no public API found; "not designed for custom API calls outside its integration library" | **9** — public MCP server (tools: search, get, install, uninstall, list, subscribe) with OAuth, REST catalog API, per-skill `claude-skill` endpoints, CLI, plugin marketplace, `llms-full.txt` | BMA [I pricing], [T ToolMage, aistartmeup]; WFS [V `app/api/mcp/route.js`, `app/llms-full.txt`, `cli/`] |
| 13 | Observability of built agents | **n/e** — an "Analytics" heading appears in a directory listing with no detail | **3** — install, copy and remix counts and creator revenue; no run data because nothing runs here | BMA [T topaitoolsreview]; WFS [V `lib/track-install-server.js`, agent_templates fields] |
| 14 | Onboarding, education, community | **9** — multi-hour free YouTube courses, tutorial videos praised in reviews, $97/mo Skool, free 10,000+ community, founder support | **5** — plain-English guide per listing, `/learn`, `/docs`, `/help`, blog (stalled since 2026-10-18), Monday newsletter; no video, no community | BMA [T CreatorDB, Trustpilot], [I community, Skool]; WFS [V sitemap, report 2026-11-23] |
| 15 | Cost to build | **5** — $25–$297/mo plus credits plus the user's model key; 75% off first month on Growth | **10** — $0; the user pays only their own LLM key or n8n instance | BMA [I pricing]; WFS [V pricing page] |

**Averages.** On the 13 dimensions both products have evidence for (1–6,
8–12, 14, 15): BuildMyAgent **6.7**, WorkflowStacks **6.5**. WorkflowStacks on
all 15: **6.0**.

**By buyer, same scores re-cut:**

| Buyer | Dimensions | BuildMyAgent | WorkflowStacks |
|---|---|---|---|
| Non-technical agency owner shipping a client-facing chat agent | 1, 2, 3, 4, 5, 6, 8, 14 | **7.9** | **4.9** |
| Operator or developer assembling an agent inside Claude, ChatGPT, Cursor or n8n | 2, 3, 4, 9, 10, 11, 12, 15 | **5.8** | **8.1** |

Reading: the totals are close, the shapes are opposite. BuildMyAgent scores
on the eight things an agency owner touches (author, channel, host, test,
demo, sub-account, learn). WorkflowStacks scores on openness, cost, curation,
developer surface and monetisation plumbing, and is weakest exactly where the
builder meets a customer: a concatenated prompt, no customer-facing channel,
no agent test, no client workspace.

## 11. Suggestions for the building features

Ordered by score gained per unit of work, and constrained by the position
WorkflowStacks already holds (free, open, hosts nothing). Dimension numbers
refer to §10. Items marked **owner** are decisions, not code.

1. **Make the blueprint a real agent spec (dim 1: 4 → 7).** Replace the
   concatenation in the `/agent-templates` handler with one model call on the
   providers already wired for recommendations (Groq, OpenRouter fallback):
   role, objective, when to use each skill, step plan, guardrails, two example
   exchanges, and a "what to install first" list from `installReadiness()`.
   Keep the raw README excerpts as an appendix so nothing is lost. Files:
   `app/api/[[...path]]/route.js` (~L3306), `app/api/recommend-skills/route.js`
   for the provider code, `lib/install-readiness.js`.
2. **Test the agent, not only the component (dim 6: 5 → 7).** A "Try it" step
   after generation that runs the blueprint against three sample prompts with
   the user's own API key (BYOK, never stored) and shows the transcript. This
   mirrors the competitor's "unlimited testing" without hosting anything
   persistent. Files: new `app/api/try-blueprint/route.js` with
   `fetchCache = 'default-no-store'` (COSTS.md rule 4), `app/builder/page.js`.
3. **Export the blueprint as an n8n workflow (dim 4: 6 → 8).** The compiler
   already builds valid workflows from a spec (`lib/n8n-compiler/compile.js`:
   form trigger, `ai`, `gmail`, `sheet*`, `http`, `ifBranch`), but
   `/api/compile-workflow` is admin-only. Expose a gated path that maps a
   blueprint to a chat-form or webhook-triggered n8n workflow the user imports
   into their own n8n, which gives a customer-facing channel (n8n Chat Trigger,
   Telegram, WhatsApp via Twilio nodes) while staying "runs on your instance".
   Files: `app/api/compile-workflow/route.js`, `lib/n8n-compiler/nodes.js`
   (add chat and messaging triggers), `app/builder/page.js`.
4. **Client workspaces and branded demos without hosting (dim 8: 3 → 6).**
   Named libraries per client in `lib/library.js` (today one anonymous
   library per cookie), a share link per stack page (`/s/<slug>` already
   exists with HowTo schema), and a white-label handover export (HTML/PDF with
   the agency's name and logo, the blueprint, install steps and the n8n file).
   Files: `lib/library.js`, `app/s/[slug]/StackDetailClient.js`, new export
   route.
5. **Knowledge packs (dim 7: 3 → 6).** Let the builder accept pasted text or
   uploaded files and bundle them as resources inside the SKILL.md zip (Claude
   Skills support bundled files) and as a pre-filled vector-store step in the
   AI Support Agent template. Files: `lib/claude-skill.js`,
   `templates/ai-support-agent.json`, `lib/n8n-compiler/nodes.js`.
6. **Grow templates with the compiler, not by hand (dim 2: 7 → 8).** The
   competitor's three headline templates are appointment booking, lead
   qualification and customer support; WorkflowStacks ships the last two
   (ICP Fit Checker, AI Support Agent) and not the first. Generate booking,
   FAQ-deflection and review-request workflows from specs through
   `scripts/compiler-demo.mjs`, keep the import check, publish under
   `/templates` and `/automate`.
7. **Education and community (dim 14: 5 → 7) — owner.** One 10-minute video
   per `/for/*` hub and per template with `VideoObject` schema (the pattern is
   on `/ai-avatar`), a five-day email course as the hero CTA, and a free
   community space linked from `/community` and `/members`. The YouTube skills
   in `.claude/skills/yt-*` are already in the repo for scripting and
   packaging.
8. **Usage observability through the MCP connector (dim 13: 3 → 5).** Count
   `get_skill` and `install_skill` calls per skill and per library as
   first-party usage, show them to creators on `/earnings` and on skill pages
   next to installs. Files: `app/api/mcp/route.js`, `lib/track-install-server.js`.
9. **Keep the 10s loud (dims 10, 11, 12, 15).** These are the dimensions the
   competitor cannot match without changing its business. Put them on the
   homepage proof strip and in the `/vs/<slug>` comparison pages proposed in
   §8, with the honest caveats (no hosting, no customer channel yet).
10. **Do not chase hosting (dim 5).** Running agents for customers means
    credits, uptime, abuse handling and a Vercel plan the site does not have.
    Items 2 and 3 cover the user's need (see it work, put it in front of a
    customer) without taking on the runtime.

If items 1–6 land, the agency-buyer re-cut in §10 moves WorkflowStacks from
4.9 to roughly 6.8 on the same evidence standard, while the developer re-cut
stays above 8. Items 1, 2 and 3 are the ones that change what the builder
produces; the rest change who can use it.
