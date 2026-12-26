import SkillsCatalogClient from './SkillsCatalogClient'
import Link from 'next/link'
import { SITE_URL as BASE } from '@/lib/site-url'
import { getGatedSkills } from '@/lib/gated-skills'

export const metadata = {
  title: 'Marketplace — AI Agents, Skills & MCP Servers | WorkflowStacks',
  description: 'Quality-gated open-source AI agents, Claude skills, MCP servers and prompts, with live GitHub stats and one-click install into Claude, ChatGPT or Gemini.',
  alternates: { canonical: '/skills' },
  openGraph: {
    title: 'Marketplace — AI Agents, Skills & MCP Servers | WorkflowStacks',
    description: 'Quality-gated open-source AI agents, skills and MCP servers with live GitHub stats and one-click install.',
    type: 'website',
    url: '/skills',
  },
}

// 6 hours (was 30 min). The catalog only changes when the daily jobs run, and
// each regeneration of this page is ~10 ISR write units — docs/COSTS.md.
export const revalidate = 21600

// One page's worth for the default SSR load. The catalog has thousands of
// published skills — fetching them all in one request took 90s+ and blew
// past the fetch timeout, silently rendering the page empty. The client
// re-fetches this same endpoint (with category/sort/search/offset) as the
// visitor interacts.
export const PAGE_SIZE = 48

async function getSkills() {
  try {
    const res = await fetch(`${BASE}/api/skills?sort=trending&limit=${PAGE_SIZE}`, {
      next: { revalidate: 21600 },
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) return { skills: [], total: 0, hasMore: false }
    const data = await res.json()
    return { skills: data.skills || [], total: data.total || 0, hasMore: !!data.hasMore }
  } catch {
    return { skills: [], total: 0, hasMore: false }
  }
}

// Heavy fields the marketplace grid never renders — the API already strips
// these from list responses, but keep the belt-and-braces trim for leftovers.
const HEAVY = ['readme_preview', 'use_guide', 'description_original', 'name_original', 'rewritten_at', 'codeflow']
function trim(s) {
  const out = {}
  for (const k in s) if (!HEAVY.includes(k)) out[k] = s[k]
  if (out.explainer) {
    out.explainer = {
      use_case_example: out.explainer.use_case_example,
      what_you_can_make: out.explainer.what_you_can_make,
      what_it_is: out.explainer.what_it_is,
      how_it_helps: out.explainer.how_it_helps,
    }
  }
  return out
}

export default async function SkillsPage() {
  const [{ skills: raw, total, hasMore }, guides] = await Promise.all([getSkills(), getGatedSkills()])
  const skills = raw.map(trim)
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'WorkflowStacks Marketplace',
    description: 'Quality-gated open-source AI agents, skills, MCP servers and prompts.',
    numberOfItems: total,
    itemListElement: skills.map((s, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: `${BASE}/skills/${s.slug || s.id}`,
      name: s.title_human || s.name,
    })),
  }
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  // A short run of page links so the paginated chain starts from the index
  // itself, not only from the "Next" link on page 2. Server-rendered on
  // purpose: the grid above is interactive, and until the card titles became
  // anchors this page's HTML linked to none of the catalog it lists.
  const pageLinks = Array.from({ length: Math.min(pages - 1, 10) }, (_, i) => i + 2)
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />
      <SkillsCatalogClient initialSkills={skills} initialTotal={total} initialHasMore={hasMore} pageSize={PAGE_SIZE} />
      {guides.length > 0 && (
        <section aria-labelledby="full-guides" className="container mx-auto max-w-6xl px-4 pb-12">
          <h2 id="full-guides" className="mb-2 text-xl font-bold text-white">Skills with a full guide</h2>
          <p className="mb-4 text-sm text-text-muted">What each one does, how to start, an example and what to watch for.</p>
          <ul className="flex list-none flex-wrap gap-2 p-0">
            {guides.map((g) => (
              <li key={g.slug}>
                <Link href={`/skills/${g.slug}`} className="inline-block rounded-md border border-[#323A3C] px-3 py-1.5 text-sm text-text-secondary hover:border-[#C6F24E] hover:text-white">{g.name}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {pages > 1 && (
        <nav aria-label="Browse the whole catalog" className="container mx-auto px-4 pb-16 max-w-6xl">
          <p className="text-sm text-text-muted mb-3">
            Browse all {total.toLocaleString('en-US')} skills, newest first — {pages} pages of {PAGE_SIZE}.
          </p>
          <div className="flex flex-wrap gap-2">
            {pageLinks.map((p) => (
              <Link key={p} href={`/skills/page/${p}`} className="rounded-md border border-[#323A3C] px-3 py-1.5 text-sm text-text-secondary hover:border-[#C6F24E] hover:text-white">
                Page {p}
              </Link>
            ))}
            {pages > 11 && (
              <Link href={`/skills/page/${pages}`} className="rounded-md border border-[#323A3C] px-3 py-1.5 text-sm text-text-secondary hover:border-[#C6F24E] hover:text-white">
                … Page {pages}
              </Link>
            )}
          </div>
        </nav>
      )}
    </>
  )
}
