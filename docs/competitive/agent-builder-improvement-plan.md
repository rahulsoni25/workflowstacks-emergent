# Improving agent building on WorkflowStacks, modelled on BuildMyAgent.io

Written 2026-11-30. Companion to `buildmyagent-vs-workflowstacks.md` (§10
scores the two builders; this file is the plan). "Today" statements come from
this repository's code. "BuildMyAgent does" statements come from indexed
snippets of buildmyagent.io and third-party reviews, as tagged in the
companion report; their pages could not be fetched from this session. Effort
labels (S ≤ 2 days, M 1–2 weeks, L 3+ weeks) are rough estimates, not data.

## 1. Where the builder is today

| Step | What exists | Gap a BuildMyAgent user would feel |
|---|---|---|
| Describe | One textarea with six example goals (`app/builder/page.js` step 1). | No conversation: nothing asks who the agent serves, which channel, which tools you already use, what "done" looks like. |
| Pick | Groq `llama-3.3-70b-versatile` (OpenRouter fallback) recommends 4–7 skills; cards show cost-to-run and setup time; totals ("Free + LLM API costs · ~3 hours"); a matching n8n template is surfaced; "Save & share" creates a public stack page with HowTo schema (`app/api/stacks`). | Good. Missing: install-readiness per pick, duplicate-purpose detection, install order. |
| Compose | `/agent-templates` concatenates skill name, category, description, README preview and four generic rules into one text block (`app/api/[[...path]]/route.js` ~L3306–3380). | The output is a reading list, not an agent. BuildMyAgent's output is a configured agent with a persona. |
| Try | None. | BuildMyAgent sells "unlimited testing" and shareable demos. |
| Deploy | Copy the blueprint; download the agent as a Claude Skill zip (`compileAgentSkillMd`, `buildAgentSkillZip` in `lib/claude-skill.js`); per-skill install panel for Claude Desktop/MCP and manual steps; MCP connector; CLI; 9 install targets (`lib/install-targets.js`). Templates import into n8n (the support template already uses n8n's Chat Trigger, agent, OpenAI chat model and window memory nodes). | Nothing faces a customer: no widget, WhatsApp, SMS or Instagram path. The n8n compiler (`lib/n8n-compiler`) can emit valid workflows but `/api/compile-workflow` is admin-only. |
| Share and sell | Publish to community (review queue), set a price (≥3 skills for paid), Stripe Checkout with HMAC unlock (`lib/agent-access.js`), 85% payout; done-for-you request with three tiers ($500–750, $750–1,500, $1,500+). | No client workspace, no branded demo, no handover document. |
| Learn | Plain-English guides per listing, `/learn`, `/docs`, `/help`, blog (stalled), Monday email. | No video, no in-product walkthrough, no community. |
| Measure | Install, copy and remix counts; creator revenue; an `/api/did-it-work` feedback route (partly admin-gated). | No funnel from goal → blueprint → tested → deployed → worked. |

## 2. The target experience

"From idea to a working agent in ten minutes, in your own tools, for free."
Six steps, each with a BuildMyAgent counterpart and our version:

| Step | BuildMyAgent | WorkflowStacks target |
|---|---|---|
| 1 Describe | Chat with AI to build | Four-question intake (who, channel, tools you use, success) that fills a spec |
| 2 Pick | Templates + 800 connectors | Recommended stack with readiness badges, conflicts resolved, template preset offered first |
| 3 Compose | Agent with persona | LLM-composed blueprint: role, objective, skill routing, steps, guardrails, examples, install order |
| 4 Try | Unlimited testing, demos | BYOK sandbox: three sample prompts, transcript, "did it work?" |
| 5 Deploy | Widget, SMS, WhatsApp, Instagram | One-click per AI tool (exists) + n8n export with a chat page or embeddable widget, Telegram and WhatsApp recipes, all on the user's n8n |
| 6 Share / sell | Sub-accounts, white-label demos, marketplace | Client workspaces, branded stack/demo page, handover export, paid agents (exists) |

## 3. Workstreams

### A. Conversational intake and presets (S–M)

- **BuildMyAgent does:** builds by chatting; three headline templates (appointment booking, lead qualification, customer support) with personas.
- **Today:** a textarea; templates live on a separate `/templates` section and are only surfaced after recommendations.
- **Build:** replace step 1 with a four-field intake (audience, channel, tools already in use, what success looks like) that produces a `spec` object stored with the agent; show six presets above the textarea built from the existing n8n templates and outcome pages ("Appointment booking", "Lead qualifier", "Support agent", "Review replier", "Inbox triage", "Weekly client report"). Presets prefill the spec and skip to step 2.
- **Files:** `app/builder/page.js`, `lib/templates.js`, `lib/outcomes.js`, `app/api/[[...path]]/route.js` (`/agent-templates` accepts `spec`).

### B. Blueprint composer v2 and per-target variants (M)

- **BuildMyAgent does:** outputs a configured agent, not a document.
- **Today:** string concatenation; one output format plus a Claude Skill zip.
- **Build:** one model call on the Groq/OpenRouter path already used by `app/api/recommend-skills/route.js`: role and persona from the spec, objective, when to use each skill, a step plan, guardrails (what not to do, when to hand off to a human), two example exchanges, an install order from `installReadiness()`. Keep README excerpts as an appendix. Then render variants from the same composed blueprint: Claude Skill zip (exists), ChatGPT Custom GPT instructions, Gemini Gem instructions, Cursor/Windsurf rules file, Claude Code `CLAUDE.md` snippet, and the n8n workflow (workstream D). Run `checkAgentSafety()` on the composed text as today.
- **Files:** `app/api/[[...path]]/route.js` (~L3306), `lib/claude-skill.js` (`compileAgentSkillMd`), new `lib/agent-variants.js`.
- **Cost rules:** the handler must export `fetchCache = 'default-no-store'` (COSTS.md rule 4); keep the existing `rateLimit(request, 5, 60_000)`.

### C. Try-it sandbox and the feedback loop (M)

- **BuildMyAgent does:** "unlimited testing"; shareable interactive demos.
- **Today:** nothing runs the produced agent.
- **Build:** a "Try it" panel after composition. The user pastes their own OpenAI, Anthropic, Groq or Gemini key (held in memory for the request, never stored, which mirrors the competitor's bring-your-own-key model), picks or edits three sample prompts, and sees the transcript. End with the existing "did it work?" question so the answer lands in the agent record and on the stack page. Offer a free tier of three runs a day on the site's own Groq key behind the rate limiter, so first-time visitors see a result before fetching a key.
- **Files:** new `app/api/try-blueprint/route.js` (`fetchCache = 'default-no-store'`, `force-dynamic`), `app/builder/page.js`, `app/api/did-it-work/route.js`, `app/s/[slug]/StackDetailClient.js` (show "N people said it worked").

### D. Deploy to a customer, on the user's own n8n (M–L)

- **BuildMyAgent does:** web widget with branding, language and layout; SMS, WhatsApp, Instagram, Messenger; custom domain on higher tiers.
- **Today:** the compiler builds valid workflows from a spec (`lib/n8n-compiler/compile.js`: manual, schedule, form and Gmail triggers; sheet, http, code, ai, set, gmail, branch ops) behind an admin-only endpoint; the AI Support Agent template already uses n8n's Chat Trigger with memory.
- **Build:** (1) add `chatTrigger`, `webhook`, `telegramTrigger` and a WhatsApp Cloud API `http` recipe to `lib/n8n-compiler/nodes.js`; (2) map the composed blueprint to a chat-agent spec (system prompt → `agent` node, memory, optional sheet logging); (3) expose a gated `/api/compile-workflow` for signed-in or rate-limited users that returns the JSON plus an import checklist; (4) on the deploy step show "Customer-facing" options: n8n hosted chat page, embeddable chat widget, Telegram bot, WhatsApp via Cloud API, each labelled "runs on your n8n (free tier available), your LLM key".
- **Files:** `lib/n8n-compiler/nodes.js`, `lib/n8n-compiler/compile.js`, `lib/n8n-compiler/validate.js`, `app/api/compile-workflow/route.js`, `app/builder/page.js`, `templates/ai-support-agent.json` as the reference.
- **Position check:** this adds the channel without WorkflowStacks hosting, metering or supporting a runtime, which is the line the companion report says not to cross.

### E. Knowledge packs (M)

- **BuildMyAgent does:** unverified; no source describes document upload, so treat as parity-unknown and build what our users ask for in the intake.
- **Today:** knowledge only inside templates.
- **Build:** an optional "What should it know?" step: pasted text or uploaded `.md`/`.txt`/`.pdf` (size-capped, scanned by `scanForInjection`). Bundle as `resources/` inside the Skill zip (Claude Skills can carry files), inject as a system-prompt section for the ChatGPT and Gemini variants, and add a pre-filled vector-store branch to the n8n chat agent spec.
- **Files:** `lib/claude-skill.js` (`buildZip` already takes a file list), `lib/content-safety.js`, `lib/n8n-compiler/nodes.js`, `app/builder/page.js`.

### F. Agency mode without hosting (M–L)

- **BuildMyAgent does:** sub-accounts (1 / 5 / unlimited), basic → advanced → white-label demos, custom domains, a share link so the client connects their own accounts, a marketplace to find clients, plans framed as "first client".
- **Today:** one anonymous library per cookie or OAuth id (`lib/library.js`); public stack pages; enterprise page promising white-label at a custom quote; done-for-you tiers including "multi-agent / white-label".
- **Build:** (1) named client workspaces inside the library (name, logo, notes, agents and stacks per client); (2) a branded demo mode on `/s/<slug>` (agency name and logo, hide WorkflowStacks chrome, the Try-it panel embedded so the prospect can talk to the demo with the agency's key); (3) a handover export: one HTML/PDF with the blueprint, the install steps per target, the n8n file and credential checklist; (4) a "client connects their own accounts" guide generated from the spec's tool list (which n8n credentials to create). Charge for (1)–(3) as the first recurring plan, which is the revenue gap the companion report ranks first.
- **Files:** `lib/library.js`, `app/my-agents/page.js`, `app/s/[slug]/StackDetailClient.js`, new `app/api/handover/route.js`, `lib/stripe.js`, `app/pricing/page.js`.

### G. Trust and readiness inside the build (S)

- **BuildMyAgent does:** nothing comparable; this is where WorkflowStacks already leads (verified installs, readiness levels, Codeflow analysis, injection scan).
- **Today:** these signals live on skill pages, not in the builder.
- **Build:** show the readiness badge and "install verified" chip on every recommended card; flag two picks with the same purpose; order the blueprint's install steps by readiness (instant → light → needs key → dev); print the total as "N minutes, M keys to add" using the existing totals code.
- **Files:** `app/builder/page.js`, `lib/install-readiness.js`, `lib/skill-relevance.js`.

### H. Education in the product (S–M, owner for video)

- **BuildMyAgent does:** multi-hour free courses, tutorial videos praised in reviews, a paid community, founder support.
- **Today:** text guides; the YouTube production skills exist in `.claude/skills/yt-*` but no channel feeds the site.
- **Build:** a 90-second clip per builder step and per preset with `VideoObject` schema (the pattern is on `/ai-avatar`); an examples rail on step 1 drawn from approved community agents (`/api/agents`) with their "did it work" counts; a five-day "first agent" email course as the step-3 follow-up for anyone who copied a blueprint; a "first client" playbook page that pairs a preset with a proposal template and a pricing suggestion, since that is the promise the competitor sells.
- **Files:** `app/builder/page.js`, `app/community/page.js`, `lib/email.js`, newsletter handlers in `app/api/[[...path]]/route.js`, new `app/playbooks/first-client/page.js`.

### I. Measurement (S)

- **Today:** `trackAgentSave`, install tracking, copy and remix counts.
- **Build:** one funnel: `goal_entered → stack_recommended → blueprint_composed → blueprint_tried → did_it_work → deployed(target) → shared/sold`. Fire from the builder and the MCP connector (`get_skill`, `install_skill` as usage), store daily counts, and add a "Builder" section to the weekly report next to Search Console.
- **Files:** `lib/analytics.js`, `app/api/mcp/route.js`, `lib/track-install-server.js`, the weekly report writer in `scripts/`.

## 4. Sequencing

| Window | Ship | Why first |
|---|---|---|
| Weeks 1–2 | G (readiness in the builder), I (funnel), A (intake + presets) | Small, no new infrastructure, and the funnel must exist before anything else is judged |
| Weeks 3–6 | B (composer v2 + variants), C (Try-it + did-it-work) | Changes what the builder produces; the two items that move the agency-buyer score most |
| Weeks 7–10 | D (n8n export with chat page, widget, Telegram, WhatsApp) | Gives a customer-facing channel without hosting |
| Weeks 11–14 | F (client workspaces, branded demo, handover, first paid plan), E (knowledge packs) | Agency mode is the recurring-revenue hook; it needs B, C and D in place to be worth paying for |
| Continuous | H (video, examples, course, first-client playbook) | Owner-led; publish alongside each shipped step |

Dependencies: a hosting plan that does not pause (Hobby paused the site 14–18
Nov 2026, `docs/COSTS.md`); every new route handler that calls a model exports
`fetchCache = 'default-no-store'`; `npm run cost-guard` must stay green; model
spend for B and the free tier of C needs a monthly cap and the existing rate
limiter.

## 5. What not to copy

- Hosting and metering agents (credits, uptime, abuse): the position is "runs in your tools".
- Refund-on-completion mechanics: the competitor's only one-star reviews.
- Inflated counts (their 600/750/800 integrations, 10k/50k/100k members): every number on the builder comes from the database.
- A single prompt editor as the whole product: the catalog plus the compiler is the moat; the builder should expose it, not hide it.

## 6. How we will know it worked

| Metric | Today | Target after sequencing |
|---|---|---|
| Blueprints composed per week | not reported | reported weekly; baseline in week 2 |
| Share of composed blueprints that are tried | 0 (no sandbox) | 40% |
| "Did it work?" yes-rate | not reported | 60% of answers |
| Deploys to a customer-facing channel | 0 | 25% of tried blueprints export an n8n chat/widget/Telegram/WhatsApp workflow |
| Agency-buyer score (companion §10 re-cut) | 4.9 | 6.8 with A–F shipped |
| Paying client workspaces | 0 | first ten within 30 days of F |
