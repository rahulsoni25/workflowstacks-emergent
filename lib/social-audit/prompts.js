// Social Audit — LLM prompts. Two calls, each small enough to finish inside
// one serverless invocation: (1) strategy + idea banks, (2) 30-day calendar.
// The model only ever sees numbers we verified (or the visitor typed, marked
// as such). It is told not to invent metrics, competitors, prices or
// campaigns of other brands.

const RULES = `Hard rules:
- Use ONLY the numbers in the DATA block. Never invent follower counts, views, engagement rates, prices, dates of past posts, competitor names or results of other brands' campaigns.
- Where a number is missing, say "not verified" and give the action that would verify it.
- When you cite one of the brand's own posts as an example, use only posts listed in DATA (with their URL).
- Targets you propose must be stated as relative to the brand's own baseline (e.g. "+30% on the current median of 1,593 views") or as "set after a 30-day baseline". No absolute promises.
- No medical, financial or legal claims in example copy. No made-up testimonials or quotes; use [real customer quote] placeholders.
- Write in plain, direct English for a small business owner. Be specific to THIS brand, its category and market.
- Output valid JSON only, matching the schema exactly.`

export function dataBlock(input, channels, grades) {
  const lines = [
    `Brand: ${input.brand}`,
    `Category: ${input.category || 'not given'}`,
    `Market / city: ${input.market || 'not given'}`,
    `Main goal: ${input.goal || 'not given'}`,
    `Website: ${input.website || 'not given'}`,
    '',
    `Overall grade: ${grades.grade} (${grades.overall ?? 'not enough verified data'})`,
  ]
  for (const ch of channels) {
    if (!ch.url) continue
    const g = grades.channels.find((x) => x.platform === ch.platform)
    lines.push('', `## ${ch.platform} — ${ch.url} (data source: ${ch.source}${ch.selfReported ? ', some figures self-reported by the visitor' : ''})`)
    lines.push(`grade ${g?.grade} (${g?.score ?? 'n/a'}); ${g?.dims.map((d) => `${d.label}: ${d.detail}`).join('; ')}`)
    if (ch.bio) lines.push(`bio: ${ch.bio}`)
    if (ch.totalPosts != null) lines.push(`total posts: ${ch.totalPosts}`)
    for (const p of ch.recentPosts.slice(0, 8)) {
      lines.push(`post ${p.date?.slice?.(0, 10) || ''} ${p.type || ''} views=${p.views ?? 'n/a'} likes=${p.likes ?? 'n/a'} comments=${p.comments ?? 'n/a'} url=${p.url || 'n/a'} caption="${(p.caption || '').replace(/\s+/g, ' ').slice(0, 120)}"`)
    }
  }
  return lines.join('\n')
}

export function strategyPrompt(input, channels, grades) {
  const system = `You are a senior social media strategist at a performance marketing agency. You audit a brand's social channels and write a complete, practical strategy with real examples and step-by-step implementation.\n\n${RULES}`
  const user = `DATA
${dataBlock(input, channels, grades)}

Return JSON with this schema:
{
 "verdict": "2-3 sentence plain summary of where the brand stands and the single biggest fix",
 "channel_findings": [{"platform": "", "working": ["..."], "not_working": ["..."], "fix_first": "one sentence"}],
 "positioning": {"statement": "", "line": "short brand line for bios", "proof_points": ["..."]},
 "audiences": [{"name": "", "need": "", "message": "", "where": ""}],
 "pillars": [{"name": "", "why": "", "share_pct": 0, "example_post": ""}],
 "channel_roles": [{"platform": "", "role": "", "cadence": ""}],
 "quick_wins": [{"action": "", "why": "", "time": "e.g. 30 min"}],
 "plan_90_days": [{"month": "Month 1", "focus": "", "actions": ["..."]}],
 "campaigns": [{"name": "", "mechanic": "", "example": "a concrete first post or event", "goal": "", "budget_note": ""}],
 "reel_ideas": [{"title": "", "hook": "first 2 seconds", "shots": "", "pillar": ""}],
 "story_ideas": [{"idea": "", "sticker": "", "day": ""}],
 "carousel_ideas": [{"title": "", "slides": ["slide 1", "slide 2"]}],
 "creator_plan": {"tiers": [{"tier": "", "followers": "", "offer": "", "ask": ""}], "how_to_find": ["..."], "dm_template": ""},
 "own_examples": [{"url": "", "what_worked_or_not": "", "do_next": ""}],
 "kpis": [{"metric": "", "baseline": "verified value or 'not verified'", "target": "", "how_to_measure": ""}],
 "implementation": [{"step": "", "owner": "", "tool": "", "when": ""}],
 "watch_outs": ["..."]
}
Counts: channel_findings one per channel with a URL; audiences 3-4; pillars 4-5 (share_pct sums to 100); quick_wins 5; plan_90_days 3; campaigns 4; reel_ideas 10; story_ideas 7; carousel_ideas 6; own_examples up to 3 (empty array if DATA lists no posts); kpis 5-6; implementation 8-10.`
  return { system, user }
}

export function calendarPrompt(input, channels, strategy, startDate) {
  const active = channels.filter((c) => c.url).map((c) => c.platform)
  const system = `You are a social media content planner. You turn a strategy into a 30-day posting calendar a small team can actually ship.\n\n${RULES}`
  const user = `Brand: ${input.brand} (${input.category || 'category not given'}, ${input.market || 'market not given'})
Active channels: ${active.join(', ') || 'instagram'}
Start date: ${startDate} (calendar runs 30 days from here)
Pillars: ${(strategy.pillars || []).map((p) => `${p.name} (${p.share_pct}%)`).join(', ')}
Channel roles: ${(strategy.channel_roles || []).map((r) => `${r.platform}: ${r.cadence}`).join('; ')}
Campaigns: ${(strategy.campaigns || []).map((c) => c.name).join('; ')}

Return JSON: {"calendar": [{"date": "YYYY-MM-DD", "platform": "", "format": "Reel|Carousel|Static|Story set|Short|Long video|Text post|Document", "pillar": "", "idea": "", "hook": "first line or first 2 seconds", "caption": "ready-to-post caption, max 220 chars", "cta": "", "hashtags": "3-5 hashtags"}]}
Rules: 24-30 rows, spread across the 30 days and across the active channels by their role; follow pillar shares; tie posts to real public dates in that market only if you are sure of the date, otherwise keep them evergreen. Sort by date.`
  return { system, user }
}
