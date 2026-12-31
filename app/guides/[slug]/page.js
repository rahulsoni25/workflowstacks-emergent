import Link from 'next/link'
import { notFound } from 'next/navigation'
import { GUIDE_LIST, getGuide } from '@/lib/guides'
import { renderMarkdown } from '@/lib/blog/markdown'
import { SITE_URL, articleSchema, breadcrumbSchema } from '@/lib/schema'
import AnswerBox from '@/components/blog/AnswerBox'
import Prose from '@/components/blog/Prose'
import Toc from '@/components/blog/Toc'
import SkillChecker from '@/components/guides/SkillChecker'

// Built from code at deploy time, so there is nothing to revalidate. Unknown
// slugs get a real 404 from middleware.js.
export function generateStaticParams() {
  return GUIDE_LIST.map((g) => ({ slug: g.slug }))
}

const TOOLS = { 'skill-checker': SkillChecker }

export function generateMetadata({ params }) {
  const g = getGuide(params.slug)
  if (!g) return {}
  const url = `/guides/${g.slug}`
  return {
    title: g.metaTitle,
    description: g.description,
    alternates: { canonical: url },
    openGraph: { title: g.title, description: g.description, type: 'article', url, publishedTime: g.published, modifiedTime: g.updated || g.published },
    twitter: { card: 'summary_large_image', title: g.title, description: g.description },
  }
}

const fmt = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

export default function GuidePage({ params }) {
  const g = getGuide(params.slug)
  if (!g) notFound()
  const url = `/guides/${g.slug}`
  const { html, toc } = renderMarkdown(g.body)
  const Tool = g.tool ? TOOLS[g.tool] : null
  const article = {
    ...articleSchema({ title: g.title, description: g.description, url, publishedAt: g.published, modifiedAt: g.updated, keywords: g.keywords }),
    author: { '@type': 'Organization', name: 'WorkflowStacks', url: SITE_URL },
    citation: g.sources.map((s) => s.url),
  }
  // Only for guides that publish their own data as a file.
  const dataset = g.dataset && {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: g.dataset.name,
    description: g.dataset.description,
    url: `${SITE_URL}${url}`,
    datePublished: g.published,
    isAccessibleForFree: true,
    creator: { '@type': 'Organization', name: 'WorkflowStacks', url: SITE_URL },
    distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: `${SITE_URL}${g.dataset.file}` }],
  }
  const crumbs = breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/guides' },
    { name: g.title, path: url },
  ])

  return (
    <div className="min-h-screen bg-[#0A0C0D]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(article) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }} />
      {dataset && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dataset) }} />}
      <div className="container mx-auto px-4 py-10">
        <nav aria-label="Breadcrumb" className="text-[12.5px]">
          <Link href="/guides" className="text-text-muted no-underline hover:text-text-primary">← All guides</Link>
        </nav>
        <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
          <article className="min-w-0 max-w-[760px]">
            <h1 className="text-[clamp(28px,4vw,40px)] font-bold leading-tight tracking-tight text-text-primary" style={{ textWrap: 'balance' }}>{g.title}</h1>
            <p className="mt-3 text-[13px] text-text-muted">
              By <Link href="/about" className="text-text-muted underline decoration-[#3a4144]">WorkflowStacks</Link> · Checked against the sources below on {fmt(g.updated || g.published)}
            </p>
            <AnswerBox answer={g.answer} tldr={g.tldr} />
            {Tool && <Tool />}
            <div className="mb-6 lg:hidden"><Toc toc={toc} /></div>
            <Prose html={html} />
            <section className="mt-10">
              <h2 className="text-lg font-semibold text-text-primary">Sources</h2>
              <ul className="mb-0 mt-2 list-disc space-y-1 pl-5 text-[13.5px] text-text-muted">
                {g.sources.map((s) => (
                  <li key={s.url}><a href={s.url} rel="noopener" className="text-text-muted underline decoration-[#3a4144] hover:text-[#C6F24E]">{s.title}</a></li>
                ))}
              </ul>
            </section>
          </article>
          <aside>
            <div className="space-y-6 lg:sticky lg:top-24">
              <div className="hidden lg:block"><Toc toc={toc} /></div>
              <div className="rounded-xl border border-[#262B2D] bg-[#101314] p-5">
                <h2 className="m-0 text-[13.5px] font-semibold text-text-primary">Next</h2>
                <ul className="m-0 mt-2 list-none space-y-2 p-0 text-[13.5px]">
                  {g.related.map((r) => {
                    const cls = 'text-text-secondary no-underline hover:text-[#C6F24E]'
                    return <li key={r.href}>{r.plain ? <a href={r.href} className={cls}>{r.label}</a> : <Link href={r.href} className={cls}>{r.label}</Link>}</li>
                  })}
                </ul>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
