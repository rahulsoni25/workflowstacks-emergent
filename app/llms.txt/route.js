import { TEMPLATES } from '@/lib/templates'
import { BUNDLES } from '@/lib/bundles'
import { MCP_SERVERS, MCP_CHECKED } from '@/lib/mcp-servers'
import { OUTCOMES } from '@/lib/outcomes'
import { KITS, kitItemCount } from '@/lib/kits'
import { GUIDE_LIST } from '@/lib/guides'
import { SLASH_COMMANDS } from '@/lib/commands'
import { SITE_URL } from '@/lib/schema'
import { isAiRelevant, qualityRank } from '@/lib/skill-relevance'

export const revalidate = 86400

// /llms.txt — the emerging convention for telling LLM crawlers and answer
// engines what a site actually offers, in one clean, parseable file.
//
// GEO rationale: ChatGPT, Perplexity and Claude cite sources they can parse
// confidently. Our HTML is a React app wrapped in nav/footer chrome; this
// gives them the substance with none of the noise. Generated from the live
// registries so it can never drift out of sync with what we actually ship.
//
// Every claim here must stay literally true — an answer engine repeating an
// inflated claim is worse than not being cited at all.
// The flagship product is the open-source skill catalog, but llms.txt
// previously described only templates/MCP configs and mentioned the catalog
// in one line at the very bottom — so an answer engine reading this file
// could not surface a single skill. Pull the real top listings, same source
// as llms-full.txt.
async function topSkills(limit = 40) {
  try {
    // Pull a wide slice and rank it ourselves. `sort=popular` orders by raw
    // GitHub stars, which handed answer engines the Linux kernel, Vue, Flutter,
    // yt-dlp and a Windows license-activation toolkit as the top "AI skills for
    // founders" — roughly half of the old top 40. An engine deciding whether to
    // cite this site as an authority on AI tooling reads exactly that list, so
    // it has to be both on-topic and our best work, not merely popular.
    const res = await fetch(`${SITE_URL}/api/skills?sort=popular&limit=400`, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) return []
    const all = (await res.json()).skills || []
    return all
      .filter((s) => !s.dead_repo && isAiRelevant(s))
      .sort((a, b) => qualityRank(b) - qualityRank(a))
      .slice(0, limit)
  } catch {
    return []
  }
}

export async function GET() {
  const templates = Object.values(TEMPLATES)
  const bundles = Object.values(BUNDLES)
  const mcp = Object.values(MCP_SERVERS)
  const outcomes = Object.values(OUTCOMES)
  const kits = Object.values(KITS)
  const commands = Object.values(SLASH_COMMANDS)

  const skills = await topSkills()
  let blogPosts = []
  try {
    const { allPublishedForSitemap } = await import('@/lib/blog/store')
    blogPosts = (await allPublishedForSitemap()).slice(0, 20)
  } catch (e) { blogPosts = [] }

  const body = `# WorkflowStacks

> An open marketplace of AI skills and automations for founders, agencies, ecommerce and sales teams: a quality-gated catalog of open-source AI agents, Claude skills and MCP servers that install into Claude, ChatGPT or Gemini as a compiled prompt or a Claude Skill package — plus free importable n8n workflow templates, Claude Desktop MCP configurations, premium tools, and a done-for-you build service.

WorkflowStacks does not host or execute anything. Catalog skills run inside the user's own AI assistant; n8n templates run on the user's own n8n instance (free tier available) with their own LLM API key.

## For AI agents: install directly

- MCP connector: add ${SITE_URL}/api/mcp as an MCP server — tools: search_skills and get_skill work without sign-in; install_skill, uninstall_skill and list_my_skills ask for sign-in (OAuth). Help: ${SITE_URL}/docs/connector
- Full machine-readable skill catalog with per-skill install endpoints: ${SITE_URL}/llms-full.txt
- Any skill installs as a Claude Skill: GET ${SITE_URL}/api/skills/{slug}/claude-skill (append ?format=zip for a package, ?format=setup for a clone-and-build prompt).

## What makes this different

Every catalog listing is a real open-source repository that cleared an 8/10 quality gate, with a plain-English usage guide and a one-click install (compiled prompt, Claude Skill package, or the MCP connector). The n8n templates are complete, tested workflow files: download one JSON file, import it into n8n, connect your accounts, and it runs.

## Founder Avatar Studio — AI avatar videos for founders (Dubai and Mumbai)

- [Founder Avatar Studio](${SITE_URL}/ai-avatar) — a done-for-you AI avatar video production service (an AI clone or AI spokesperson video of the founder) by FluoDigital, an AI video agency led by Rahul Soni (Founder & Director), hosted on this site. One directed 45-minute capture session builds a digital twin of the founder's face and voice within seven days; the studio then scripts, produces, publishes and amplifies weekly videos in English and Arabic, each approved by the founder before it goes out. Production plans: Presence AED 6,000 a month (8 videos, one language), Authority AED 11,000 (16 videos, English and Arabic), Omnipresence AED 18,000 (30 videos plus ad variations, 48-hour turnaround); prices exclude VAT, three-month minimum. Paid media is priced separately (from AED 3,000 a month plus management) or bundled (from AED 11,000). The founder owns the avatar, the ad account and the audiences; the model is deleted on request at the end of the engagement. Studios in Dubai Silicon Oasis and Mumbai. Contact: WhatsApp +971 52 208 6253.
- [AI digital twin use cases](${SITE_URL}/ai-avatar/use-cases) — seven use cases of the service, each with its finished video: Al Meeraj Auto Repairing Workshop in Al Quoz, Dubai (two videos presented by founder D.K. Singh's twin, plus a 56-second docu-series episode, Episode 01: The Breakdown), Bougie Bloom, handcrafted edible blooms in Dubai (a 13-second brand film), Mavericks Foody House, a food truck in Dubai taking festive-event bookings (a 42-second ad film), HM360°, the insurance, investments and will-planning brand founded by Hermith Mana (a 57-second film presented by his twin, in widescreen and 9:16 cuts, labelled as an AI-generated avatar with a not-financial-advice disclaimer), a birthday greeting for Dr. Anil Sureen made with his twin, The Digital Empire, FluoDigital's own 38-second brand film cut as a series trailer, with a presenter and his AI clone, and AST, a digital printing company in Dubai (a 30-second film for AST Digital Print Center).
- [Print That Talks](${SITE_URL}/print-that-talks) — QR-linked video for printed business cards, menus, packaging and invites in Dubai, by FluoDigital. A customer scans a small QR code on the print and a short video plays in the phone browser, with no app. The video can be in English or Arabic. Print shops can offer it with their own orders.
- [Talking Menus](${SITE_URL}/talking-menus) — QR video menus for restaurants and cafés in Dubai: the chef on video in English and Arabic, every dish with allergen filters, and orders by WhatsApp, with no app. A sample menu can be opened from the page.

## Guides (${GUIDE_LIST.length})

Each answers one question, with its sources listed on the page.

${GUIDE_LIST.map((g) => `- [${g.title}](${SITE_URL}/guides/${g.slug}) — ${g.answer}`).join('\n')}

## AI skills catalog${skills.length ? ` (top ${skills.length} of the published catalog)` : ''}

Open-source AI agents, Claude skills and MCP servers, quality-gated at 8/10. Each installs into Claude, ChatGPT or Gemini as a compiled prompt, or into Claude / Claude Code as a Skill package via its skill_md endpoint. Full machine-readable list: ${SITE_URL}/llms-full.txt · Browse: ${SITE_URL}/skills
${skills.length ? '\n' + skills.map((s) => {
  const slug = s.slug || s.id
  const desc = (s.description_human || s.description || '').replace(/\s+/g, ' ').slice(0, 160)
  const stars = s.github_stars ? ` (${s.github_stars.toLocaleString('en-US')} GitHub stars)` : ''
  return `- [${s.title_human || s.name}](${SITE_URL}/skills/${slug})${stars} — ${desc}\n  skill_md: ${SITE_URL}/api/skills/${slug}/claude-skill`
}).join('\n') : ''}

## Free n8n workflow templates (${templates.length})

${templates.map((t) => `- [${t.title}](${SITE_URL}/templates/${t.slug}) — ${t.outcome} Setup: about ${t.setup_minutes} minutes. For: ${t.persona}.`).join('\n')}

## Premium tools (one-time purchase)

${bundles.map((b) => `- [${b.title}](${SITE_URL}/bundles/${b.slug}) — ${b.tagline} $${b.price_usd} one-time. Requires: ${b.needs || 'no extra API keys'}.`).join('\n')}

## MCP server configurations for Claude (${mcp.length})

Setup for connecting MCP servers to Claude, checked against each maintainer's documentation on ${MCP_CHECKED}. The GitHub, Brave Search, Slack, PostgreSQL and Google Maps entries replace npm packages that are no longer maintained.

${mcp.map((m) => `- [${m.title || m.name}](${SITE_URL}/mcp/${m.slug})`).join('\n')}

## Journal (${blogPosts.length} articles)

Articles drafted from the workflow files and documentation they link to.

${blogPosts.map((p) => `- [${p.title}](${SITE_URL}/blog/${p.slug}) — ${p.excerpt || ''}`).join('\n')}

## Automation guides by outcome

${outcomes.map((o) => `- [${o.title || o.h1}](${SITE_URL}/automate/${o.slug})`).join('\n')}

## Finishing kits (${kits.length})

Curated, link-only sets of free/paid-tier creative assets (captions, badges, LUTs, overlays, SFX, music) matched to a specific ad style — not a generic stock library. We host none of these files; every pick links to its real source, and each includes what it actually costs.

${kits.map((k) => `- [${k.title}](${SITE_URL}/kits/${k.slug}) — ${k.outcome} ${kitItemCount(k)} picks. Pairs with: ${k.template}.`).join('\n')}

## Claude Code slash commands (${commands.length})

Hand-verified slash commands for Claude Code. Each page shows the actual command file (not a description of one), credits its original author, and links to the source repo.

${commands.map((c) => `- [${c.name}](${SITE_URL}/commands/${c.slug}) — ${c.blurb} License: ${c.license}, by ${c.author}.`).join('\n')}

## Services

- [Done-for-you agent build](${SITE_URL}/build-for-me) — from $500 per agent, delivered within 7 days, including setup and a handover walkthrough.
- [Pricing](${SITE_URL}/pricing) — free catalog, premium tools $29–$39 one-time, done-for-you from $500, custom enterprise.

## Catalog

- [Browse open-source AI skills](${SITE_URL}/) — a quality-gated index of open-source AI tools, agents and MCP servers, each linking to its source repository.
- [Free AI agent builder](${SITE_URL}/builder) — describe a goal, get a matching template or an agent blueprint. No code, no account required.

## Contact

- Website: ${SITE_URL}
- Creator submissions: ${SITE_URL}/submit
`

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
    },
  })
}
