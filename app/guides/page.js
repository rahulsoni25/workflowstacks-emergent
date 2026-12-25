import Link from 'next/link'
import { GUIDE_LIST } from '@/lib/guides'
import { SITE_URL, breadcrumbSchema, itemListSchema } from '@/lib/schema'

export const metadata = {
  title: 'Guides: AI Skills, n8n Agents and AI Video | WorkflowStacks',
  description: 'Short guides that answer one question each: fixing Claude and Antigravity skills, n8n agents that skip their tools, and what AI video costs in Dubai.',
  alternates: { canonical: '/guides' },
}

export default function GuidesPage() {
  const groups = [...new Set(GUIDE_LIST.map((g) => g.group))]
  const crumbs = breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Guides', path: '/guides' }])
  const list = itemListSchema({
    name: 'WorkflowStacks guides',
    description: metadata.description,
    url: '/guides',
    items: GUIDE_LIST.map((g) => ({ name: g.title, url: `${SITE_URL}/guides/${g.slug}` })),
  })
  return (
    <div className="min-h-screen bg-[#0A0C0D]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(list) }} />
      <div className="container mx-auto max-w-5xl px-4 py-12">
        <h1 className="text-4xl font-bold tracking-tight text-text-primary">Guides</h1>
        <p className="mt-3 max-w-2xl text-[15.5px] leading-relaxed text-text-muted">One question each, with the answer at the top and the sources at the bottom.</p>
        {groups.map((group) => (
          <section key={group} className="mt-10">
            <h2 className="text-lg font-semibold text-text-primary">{group}</h2>
            <ul className="m-0 mt-4 grid list-none gap-4 p-0 sm:grid-cols-2">
              {GUIDE_LIST.filter((g) => g.group === group).map((g) => (
                <li key={g.slug}>
                  <Link href={`/guides/${g.slug}`} className="block h-full rounded-xl border border-[#262B2D] bg-[#101314] p-5 no-underline transition-colors hover:border-[#C6F24E]/50">
                    <h3 className="m-0 text-[17px] font-semibold leading-snug text-text-primary">{g.title}</h3>
                    <p className="mb-0 mt-2 text-[13.5px] leading-relaxed text-text-muted">{g.description}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
