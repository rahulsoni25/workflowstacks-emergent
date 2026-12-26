import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SITE_URL as BASE } from '@/lib/site-url'
import { breadcrumbSchema } from '@/lib/schema'
import { TYPE_CATEGORIES, FOR_CATEGORIES } from '@/lib/skill-display'
import NewsletterSignup from '@/components/NewsletterSignup'
import RankedSection from '@/components/RankedSection'
import { isAiRelevant } from '@/lib/skill-relevance'
import { getGatedSkills } from '@/lib/gated-skills'
import { getGuide } from '@/lib/guides'

// Programmatic "best of" roundups, one per catalog category. They rank for
// "best <category> …" queries, link 20+ skill pages each (the crawl found
// most skill pages hanging off a single link), and carry the signup form.
// Rendered on first request and refreshed weekly, like skill pages.
export const revalidate = 604800
export const dynamicParams = true
export function generateStaticParams() { return [] }

const ALL = [...TYPE_CATEGORIES, ...FOR_CATEGORIES]
const LABELS = Object.fromEntries(ALL)

// A category whose question one of our guides answers better than a star ranking.
const GUIDE_FOR = { marketing: 'claude-skills-for-marketing' }

async function getJson(path) {
  try {
    const res = await fetch(`${BASE}${path}`, { next: { revalidate: 604800 }, signal: AbortSignal.timeout(10_000) })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

function monthYear() {
  return new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export async function generateMetadata({ params }) {
  const label = LABELS[params.category]
  if (!label) return { title: 'Not found | WorkflowStacks' }
  return {
    title: `Best ${label} AI skills (${monthYear()}) — ranked by GitHub stars | WorkflowStacks`,
    description: `The best open-source ${label.toLowerCase()} on WorkflowStacks, ranked by GitHub stars, plus the ones gaining the most stars this week and what’s new. Star counts come from the GitHub API.`,
    alternates: { canonical: `/best/${params.category}` },
  }
}

export default async function BestCategoryPage({ params }) {
  const category = params.category
  const label = LABELS[category]
  if (!label) notFound()

  // The stored category is unreliable: the Linux kernel is filed as an agent and
  // was #3 on "Best Agents" until 2026-12-26. Fetch more than we show and keep
  // only repos that are about AI by their own topics and description.
  const [list, hotData, guides] = await Promise.all([
    getJson(`/api/skills?category=${encodeURIComponent(category)}&sort=popular&limit=60`),
    getJson(`/api/hot?category=${encodeURIComponent(category)}`),
    getGatedSkills({ category }),
  ])
  const top = (list?.skills || []).filter((s) => !s.dead_repo && isAiRelevant(s)).slice(0, 20)
  const hot = (hotData?.hot || []).filter((s) => isAiRelevant(s)).slice(0, 5)
  const rising = (hotData?.rising || []).filter((s) => isAiRelevant(s)).slice(0, 5)

  const crumbs = breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Best by category', path: '/best' },
    { name: `Best ${label}`, path: `/best/${category}` },
  ])
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `Best ${label} AI skills, ranked by GitHub stars`,
    url: `${BASE}/best/${category}`,
    itemListOrder: 'https://schema.org/ItemListOrderDescending',
    numberOfItems: top.length,
    itemListElement: top.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.title_human || s.name, url: `${BASE}/skills/${s.slug || s.id}` })),
  }
  const guide = GUIDE_FOR[category] ? getGuide(GUIDE_FOR[category]) : null
  const others = ALL.filter(([slug]) => slug !== category)

  return (
    <div className="min-h-screen bg-[#0A0C0D]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />
      <div className="container mx-auto max-w-5xl px-4 py-12">
        <header className="max-w-2xl">
          <div className="t-mono text-[11px] font-semibold uppercase tracking-widest text-[#C6F24E]">
            <Link href="/best" className="hover:underline">Best by category</Link> · {monthYear()}
          </div>
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-text-primary">Best {label} AI skills</h1>
          <p className="mt-3 text-[15.5px] leading-relaxed text-text-muted">
            Open-source {label.toLowerCase()} that are about AI by their own description, ranked by GitHub stars and refreshed weekly. The Hot section uses stars gained in the last 7 days, so newer repos can appear there before they reach the top list.
          </p>
          {guide && (
            <p className="mt-4 text-[15.5px] leading-relaxed text-text-primary">
              Not sure which one you need? Read{' '}
              <Link href={`/guides/${guide.slug}`} className="text-[#C6F24E]">{guide.title}</Link>.
            </p>
          )}
        </header>

        <div className="mt-10 grid gap-10 lg:grid-cols-[3fr_2fr]">
          <div className="space-y-10">
            <RankedSection title={`🔥 Hot in ${label} this week`} hint="Stars gained in 7 days" items={hot} rank showVelocity />
            <RankedSection
              title={`⭐ Top ${label} by stars`}
              hint="Total GitHub stars"
              items={top}
              rank
              empty="No published skills in this category yet."
            />
            {guides.length > 0 && (
              <section>
                <h2 className="m-0 text-2xl font-bold tracking-tight text-text-primary">With a full guide</h2>
                <p className="mt-2 text-sm text-text-muted">What it does, how to start, an example and what to watch for.</p>
                <ul className="mt-3 flex list-none flex-wrap gap-2 p-0">
                  {guides.map((g) => (
                    <li key={g.slug}>
                      <Link href={`/skills/${g.slug}`} className="inline-block rounded-md border border-[#323A3C] px-3 py-1.5 text-sm text-text-secondary no-underline hover:border-[#C6F24E] hover:text-white">{g.name}</Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <RankedSection title={`🌱 New in ${label}`} hint="Added in the last 30 days" items={rising} />
          </div>
          <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
            <NewsletterSignup
              source="best-page"
              headline={`New ${label.toLowerCase()} worth knowing, every Monday.`}
              sub="The five skills gaining the most GitHub stars each week, across every category. One email, unsubscribe anytime."
            />
            <div className="rounded-xl border border-[#262B2D] bg-[#101314] p-5">
              <div className="text-[13.5px] font-semibold text-text-primary">Other categories</div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {others.map(([slug, l]) => (
                  <li key={slug}>
                    <Link href={`/best/${slug}`} className="rounded-full border border-[#262B2D] px-2.5 py-1 text-xs text-text-muted no-underline hover:border-[#C6F24E]/50 hover:text-[#C6F24E]">{l}</Link>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[13px] text-text-muted">
                <Link href={`/skills?category=${encodeURIComponent(category)}`} className="text-[#C6F24E]">Browse all {label.toLowerCase()} →</Link>
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
