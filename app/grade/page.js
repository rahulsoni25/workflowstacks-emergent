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
  ['How do you measure AI visibility?', 'Two ways. First, readiness: five dimensions read from your site (AI crawler access, structured data and entity clarity, answer-ready content, linking and canonical hygiene, citation and proof signals). Second, the AI test: buyer questions put to a model, scored as appearance rate (the share of answers that name you) and share of voice (your mentions out of every brand mention).'],
  ['What is the AI test?', 'We work out five questions a buyer in your category would ask and put them to an open AI model that answers from its training, with no web search. You see how many answers name your brand and who is named instead. It tells you whether AI models know you; it is not a live reading of ChatGPT, Perplexity or Gemini.'],
  ['What is in the paid report?', 'Every check with the evidence found on your site, the specific fix for each with the effort it takes, ordered by points lost, plus the full AI test with every brand named instead of you. One payment per site, no subscription.'],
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
