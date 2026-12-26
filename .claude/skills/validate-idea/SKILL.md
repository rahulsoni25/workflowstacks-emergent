---
name: validate-idea
description: Use when the user says "validate this idea", "/validate-idea", or asks whether an app, website, SaaS or startup idea is worth building, asks for a go/no-go, or wants to test demand before writing code.
argument-hint: "[the idea, or results from your tests]"
---

# Validate an idea

Method and numbers from Sumit Pathak, "How to validate your startup idea before you write any code" (Dec 12, 2026):
https://sumitpathak.me/writing/how-to-validate-a-startup-idea

**Core rule:** only strangers who sign up or pay can show an idea is real. Desk research can rule out or reshape an idea. It cannot produce a "Go".

The idea: $ARGUMENTS (if empty, take it from the conversation; if there is none, ask for it).

## Which run is this?

- **Only an idea** → Part A.
- **Results from tests** (visitors, sign-ups, interviews, pre-orders) → Part B.

## Part A: first pass

### 1. Five lines

ICP (a group findable online) · pain and how often · current workaround and what it costs them · how the first 100 people find it · one price guess.

Fill what the user gave. Mark anything you inferred as **(assumed)** and ask them to confirm at the end. Carry on with the assumptions rather than stopping.

### 2. Desk research (article days 1–3)

Search live. Every fact gets a URL; what you could not find is written as "not found", never estimated. Say when a fact comes from a search summary because the page would not open. Missing the quote target does not change the verdict; it goes into the test plan.

- **Search demand:** what people type ("best alternative to…", "how to automate…"), trend direction.
- **Complaints:** word-for-word quotes from Reddit, 2–3 star app reviews, G2, Capterra. Target is 30+; report how many you actually got.
- **Money already spent:** freelancers hired for the job, rivals' prices, rivals' ads.
- **Rivals:** including a big platform that already does it. "No competitors" is a warning sign, not a gap.

### 3. Three gates

Rate each **pass / fail / untested**, one line of evidence each.

| Gate | Question |
|---|---|
| Market pain | Will strangers pay or change how they work? |
| Build feasibility | First version in weeks? Name the hardest part; kill rule: if it won't work within half a day, even partly by hand, the plan is too hopeful |
| Store and search access | Will Apple, Google or search let people find it? |

Platform rules to check for apps: Apple rejects website wrappers and copycat apps (4.2, 4.3(b)) and requires guest access and in-app account deletion; new personal Google Play accounts need a closed test with 12+ testers for 14 days. Store rules change, so confirm on the official page.

### 4. Money maths

Show the sum with the inputs labelled sourced or assumed. If the user gave no goal, margin or months kept, pick a low figure, mark it **(assumed)** and ask.

- Bottom-up: reachable buyers × paid share (plan 1–5%) × price, against the user's goal (side income, salary or venture-scale). No TAM figures.
- LTV = price × margin × months kept. CAC = cost per click ÷ share of clickers who pay. Need LTV:CAC of at least 3:1. For AI products, subtract inference cost per user from margin.

### 5. Risks

Wrapper risk (would a market leader add this free within a year?), platform/API rule or price changes, and law: India DPDP Act 2023 for personal data, GDPR, HIPAA; money features need a regulated partner.

### 6. Output, in this order

1. **Verdict**, the first that applies: `Stop` (a gate failed, show the evidence) · `Reshape` (no gate failed, but a rival or platform already does the core job; say what to change) · `Test it`. Never `Go` here. If asked "go or no-go?", answer "not yet", then the verdict and the first test to run.
2. Five lines
3. Three gates
4. What the research found, with links
5. Money maths
6. Risks
7. **Test plan**, with pass numbers fixed now: day 4, five to ten interviews (past behaviour, not "would you pay"); day 5, one-page smoke test with one button; day 6, 200–400 cold visitors (no friends or followers); day 7, score against the table below. Budget $0–$100 (₹0–₹8,000); if that will not buy 200 clicks, use free cold traffic (communities, Show HN, Indie Hackers).
8. Questions to confirm the assumed lines, then: "Send me the numbers and I'll score them."

## Part B: score real results

| Measure | Kill | Pivot | Go |
|---|---|---|---|
| Cold visitors | under 100 | 100–200 | 200–400+ |
| Waitlist conversion | under 2% | 2–5% | over 8–10% |
| Pricing / pre-order clicks | 0–0.5% | 0.5–2% | over 2–5%, or 3–5 paid pre-orders |
| 10 interviews | polite praise, no workaround | real pain, free tools solve it | 6+ already pay or hack a fix weekly |
| LTV:CAC | below 1:1 | 1:1 to 3:1 | 3:1 or better |
| B2B commitment | no follow-up | "send a deck" or spoken yes | 2+ signed LOIs or 1 paid pilot |

Score each row separately; a row with no data is "no data", not a pass.

Handling added by this skill, not from the article:
- One call from the rows, the first that applies: **Kill** if any row with data is Kill; **Not enough data** if visitors are under 100, or there is neither conversion nor interview data; **Go** (or a concierge MVP, delivering by hand) only if every row with data is Go; otherwise **Pivot**.
- A number on a shared boundary takes the lower column, except where the higher cell includes it (200 visitors and LTV:CAC of exactly 3:1 are Go). Borderline counts as not Go.
- Clicks are divided by visitors. If a checkout existed and nobody paid, the pricing row cannot be Go. A CAC with no paying customer is **(assumed)**.
- For Pivot or Kill, say which row caused it and the next cheap test. "8–10%" and "2–5%" mean: above the upper figure is Go; inside the range is borderline, not Go.
- Fewer than 100 visitors: this overrides Kill on the visitor row and the two conversion rows.
- Waitlist above 5% up to 8% falls in a gap in the article's table: report it as borderline, not Go.
- Show the raw counts. At 200 visitors, three people move the rate by 1.5 points.

For B2B, check the user, the budget holder and the other approver each said yes, not only the user.

After launch the real proof is retention that levels off, and 40%+ of active users saying they would be "very disappointed" without it.

## Common mistakes

| Mistake | Instead |
|---|---|
| Inventing your own pass numbers | Use the table |
| "Go" or "No-go" from searching alone | `Stop` needs a failed gate with a link; otherwise `Test it` |
| Treating an AI score or a friend's praise as proof | Only strangers' actions count |
| Filling gaps with plausible figures | "not found" or "(assumed)" |
