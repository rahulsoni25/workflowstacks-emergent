import GradeClient from './GradeClient'
import { GRADER } from '@/lib/site-grader/service'

export const metadata = {
  title: 'Free Website Grader: SEO, AEO and GEO Score | WorkflowStacks',
  description: 'Enter your website and get a score out of 100 for search (SEO), answer engines (AEO) and AI engines like ChatGPT (GEO), with the fixes that matter most.',
  alternates: { canonical: '/grade' },
}

const FAQ = [
  ['What does the grader check?', '79 checks across three areas: SEO (can search engines crawl, understand and trust the site), AEO (can an answer engine lift a direct answer from your pages) and GEO (can AI assistants such as ChatGPT, Claude and Perplexity read the site and tell who is behind it).'],
  ['How is the score worked out?', 'Each area is scored out of 100 from what the crawl finds on your robots.txt, sitemap, llms.txt and a sample of pages. The overall grade is SEO 50%, AEO 25%, GEO 25%. Checks that could not be measured are left out.'],
  ['What can it not see?', 'Backlinks, rankings, Core Web Vitals field data, mentions on other sites, and whether an AI engine actually cites you. It reads a sample of pages, so scores can move a few points between runs.'],
  ['What is in the paid report?', 'Every check with the evidence found on your site and the specific fix for each, ordered by points lost. One payment per site, no subscription.'],
]

export default function GradePage() {
  return (
    <div className="min-h-screen bg-neptune">
      <div className="container mx-auto px-4 py-14 max-w-3xl">
        <p className="text-xs tracking-widest uppercase text-[#C6F24E] font-semibold mb-3">Free website grader</p>
        <h1 className="text-4xl font-bold text-white mb-3 leading-tight">Can Google and ChatGPT read your website?</h1>
        <p className="text-lg text-text-secondary mb-8">
          Enter your address. In under a minute you get a score out of 100 for search, answer engines and AI engines, and the fixes that would move it most.
        </p>
        <GradeClient priceUsd={GRADER.priceUsd} />

        <h2 className="text-2xl font-bold text-white mt-16 mb-6">Questions</h2>
        <div className="space-y-6">
          {FAQ.map(([q, a]) => (
            <div key={q}>
              <h3 className="text-white font-semibold mb-1">{q}</h3>
              <p className="text-text-secondary text-sm leading-relaxed">{a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
