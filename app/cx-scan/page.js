import Link from 'next/link'
import { Check, X, Search, ShoppingCart, FileText, ShieldCheck } from 'lucide-react'
import CxScanClient from './CxScanClient'

// Customer Experience Scan. The free scan is live on this page: one per person
// (keyed by email), read over plain HTTP by lib/cx-scan, showing the score, the
// eight area scores and the top three fixes. It uses no AI and no browser, so
// it costs nothing to run beyond function time.
//
// The full scan (every fix plus the AI mystery shopper in a real browser) is
// not on sale yet: there is no checkout. The page says so wherever it is named.
const PRICE = '$9.99'

export const metadata = {
  title: 'Customer Experience Scan: An AI Mystery Shopper for Your Website | WorkflowStacks',
  description: `Free scan: a customer-experience score for your website, eight area scores and the top three fixes, in under a minute. The full scan adds an AI mystery shopper that tries to buy and shows where customers get stuck, ${PRICE} per scan.`,
  alternates: { canonical: '/cx-scan' },
}

const STEPS = [
  [Search, 'We read your site', 'The free scan reads your home page and up to seven more, checks the links between them and tries a wrong address. Over 30 checks in eight areas, in under a minute.'],
  [ShoppingCart, 'An AI shopper tries to buy', 'Full scan only. It arrives as a first-time visitor on a phone, finds your main product, checks the price, and goes as far as a customer can without an account.'],
  [FileText, 'You get the scorecard', 'A score out of 100 and what to fix first. In the full scan, every question is answered yes or no with the words it saw on screen and a screenshot.'],
]

const PLANS = [
  {
    name: 'First scan',
    price: 'Free',
    note: 'One per person · no card',
    cta: 'Run my free scan',
    primary: false,
    has: ['Customer-experience score out of 100', 'Score for each of the eight areas', 'Your top three fixes, with what was found', 'Count of everything else found'],
    hasNot: ['The rest of the fix list', 'Real-browser checks: load time, layout shift, contrast, tap size', 'AI mystery shopper and its 17 answers', 'Screenshots of each problem'],
  },
  {
    name: 'Full scan',
    price: PRICE,
    note: 'Per scan · no subscription · opening soon',
    cta: 'Start with the free scan',
    primary: true,
    has: ['Everything in the free scan', 'Every fix, ordered by what to do first', 'Measured in a real browser on a phone', 'AI mystery shopper: 17 questions answered with on-screen proof', 'A screenshot for every problem', 'Step-by-step replay of the shopper\'s visit'],
    hasNot: [],
  },
]

const QUESTIONS = [
  ['First impression', ['Does the first screen say what you sell?', 'Is the main action visible without scrolling?', 'Did the page appear within 2.5 seconds?']],
  ['Finding it', ['Can the main product be reached in three clicks?', 'Is there a search box or a menu of what is on offer?']],
  ['Price', ['Is a price shown before sign-up?', 'Is the detail-page price the same as the listing price?', 'Are delivery, tax and fees stated before checkout?']],
  ['Starting to buy', ['Can a customer start without creating an account?', 'Is the next step clear where the shopper has to stop?']],
  ['Trust', ['Is a contact route within two clicks?', 'Are returns or refund terms findable before paying?', 'Does the site say who runs it?']],
]

// Real output from our own test shop (a small demo store we built to test the
// shopper). Shown as a sample, not as a customer result.
const SAMPLE = {
  score: 72,
  band: 'Falls short',
  sections: [['Price', 100], ['Order', 100], ['Service', 67], ['Delivery and returns', 0]],
  failed: [
    ['Is a delivery time stated before the customer pays?', 'First mention is after payment: "your order ships in 2 working days".'],
    ['Can returns terms be found from the basket or checkout?', 'No Returns, Refunds or Help link in the basket or checkout.'],
    ['Is a way to contact the shop visible at checkout?', 'No phone, email, chat or Contact link on the checkout page.'],
  ],
  passed: ['Basket price matches the listed price', 'Checkout total matches the basket total', 'Declined card gets a clear message and keeps the details'],
}

const FAQ = [
  ['What is in the free scan?', 'A score out of 100 and a score for each of eight areas (first impression, finding things, effort, speed, accessibility and phone use, content, trust, help), plus your top three fixes with what was found. You see how many more issues there are, but not what they are. One free scan per person.'],
  ['How does the free scan work?', 'It reads the source of your home page and up to seven more pages, checks the links between them, and tries an address that does not exist. It does not use a browser, so it cannot measure load time on screen, layout shift, contrast or tap sizes, and it cannot read pages that are built entirely by script. Those need the full scan.'],
  ['What does the full scan add?', 'Every fix in order, and the AI mystery shopper: 17 questions a first-time buyer needs answered, each with the words it saw on screen and a screenshot, plus a replay of its visit.'],
  ['What does it cost after the free scan?', `${PRICE} for each full scan, paid one at a time. Scanning the same site again after you fix things is a new scan. Full scans are not open yet; if you ran a free scan we will email you once when they are.`],
  ['What do you do with my email?', 'We use it to keep the free scan to one per person and to tell you once when full scans open. It is not added to the newsletter.'],
  ['Does the shopper buy anything or create an account?', 'No. It never signs in, never creates an account, never types personal or payment details and never places an order. It stops at the sign-in or payment step and reports what a customer sees there.'],
  ['Is this a real person?', 'No. It is an AI agent driving a real browser. It shows what can go wrong for a first-time visitor on one visit. It does not tell you how often real customers hit the same problem, so use it next to your analytics, not instead of them.'],
  ['Which sites can it scan?', 'Sites you own or have permission to test. A site that blocks automated requests cannot be scanned; the scan tells you so and your free scan is not used up.'],
  ['How long does it take?', 'The free scan takes up to 40 seconds and shows on this page. The full scan runs in a real browser and will arrive as a link by email.'],
  ['Is it a subscription?', 'No. You pay per full scan.'],
]

const bar = (n) => (n >= 80 ? 'bg-[#C6F24E]' : n >= 60 ? 'bg-amber-300' : 'bg-rose-400')
const BTN = 'transition-opacity duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6F24E]'

export default function CxScanPage() {
  return (
    <div className="min-h-screen bg-neptune">
      <div className="container mx-auto px-4 py-14 max-w-5xl">
        <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-10 items-center">
          <div>
            <p className="text-xs tracking-widest uppercase text-[#C6F24E] font-semibold mb-3">Customer experience scan · free</p>
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 leading-tight">Find out where customers get stuck on your website.</h1>
            <p className="text-lg text-text-secondary mb-6 max-w-2xl">
              An AI mystery shopper visits your site as a first-time customer on a phone, tries to buy, and reports every point where a buyer would hesitate or leave, with a screenshot for each.
            </p>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-6">
              <span className="text-3xl md:text-4xl font-bold text-white">First scan free</span>
              <span className="text-text-secondary">then {PRICE} per full scan · no subscription</span>
            </div>
            <a href="#scan" className={`inline-flex items-center justify-center min-h-[48px] px-7 rounded-lg bg-[#C6F24E] text-[#0B1220] font-semibold hover:opacity-90 ${BTN}`}>
              Run my free scan
            </a>
            <p className="text-sm text-text-muted mt-3">No card. Nothing is charged from this page.</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl shadow-black/40" role="img" aria-label={`Sample scorecard from our test shop: ${SAMPLE.score} percent, ${SAMPLE.band}. ${SAMPLE.sections.map(([n, v]) => `${n} ${v} percent`).join(', ')}.`}>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs uppercase tracking-widest text-text-muted">Sample scorecard</span>
              <span className="text-xs text-text-muted">our test shop</span>
            </div>
            <div className="flex items-end gap-3 mb-4">
              <span className="text-6xl font-bold text-white leading-none tabular-nums">{SAMPLE.score}<span className="text-2xl text-text-muted">%</span></span>
              <span className="text-amber-300 font-semibold pb-1">{SAMPLE.band}</span>
            </div>
            <div className="space-y-2.5">
              {SAMPLE.sections.map(([name, n]) => (
                <div key={name} className="grid grid-cols-[1fr_44px] gap-x-3 gap-y-1 items-center text-sm">
                  <span className="text-text-secondary">{name}</span>
                  <span className="text-white font-semibold text-right tabular-nums">{n}%</span>
                  <span className="col-span-2 h-2 rounded-full bg-white/10 overflow-hidden"><span className={`block h-full ${bar(n)}`} style={{ width: `${n}%` }} /></span>
                </div>
              ))}
            </div>
            <div className="mt-5 pt-4 border-t border-white/10 flex gap-2 text-sm">
              <X className="h-4 w-4 mt-0.5 shrink-0 text-rose-400" aria-hidden="true" />
              <span className="text-text-secondary">{SAMPLE.failed[0][0]} <span className="text-text-muted">No.</span></span>
            </div>
          </div>
        </div>

        <h2 className="text-2xl font-bold text-white mt-14 mb-4">Scan your website</h2>
        <CxScanClient price={PRICE} />

        <h2 className="text-2xl font-bold text-white mt-16 mb-2">Start free, pay when you want the detail</h2>
        <p className="text-text-secondary mb-6">See your score and top three fixes first. Upgrade only if you want the rest.</p>
        <div className="grid md:grid-cols-2 gap-4">
          {PLANS.map((p) => (
            <div key={p.name} className={`rounded-xl border p-6 flex flex-col ${p.primary ? 'border-[#C6F24E]/60 bg-[#C6F24E]/[0.05]' : 'border-white/10 bg-white/[0.03]'}`}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-white font-semibold">{p.name}</h3>
                {p.primary && <span className="rounded-full bg-[#C6F24E] px-2.5 py-0.5 text-xs font-semibold text-[#0B1220]">Full detail</span>}
              </div>
              <div className="text-4xl font-bold text-white mt-2 tabular-nums">{p.price}</div>
              <p className="text-sm text-text-muted mt-1 mb-5">{p.note}</p>
              <ul className="space-y-2 mb-6">
                {p.has.map((x) => (
                  <li key={x} className="flex gap-2 text-sm text-text-secondary">
                    <Check className="h-4 w-4 mt-0.5 shrink-0 text-[#C6F24E]" aria-hidden="true" />
                    <span>{x}</span>
                  </li>
                ))}
                {p.hasNot.map((x) => (
                  <li key={x} className="flex gap-2 text-sm text-text-muted">
                    <X className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span><span className="sr-only">Not included: </span>{x}</span>
                  </li>
                ))}
              </ul>
              <a href="#scan" className={`mt-auto inline-flex items-center justify-center min-h-[44px] px-6 rounded-lg font-semibold hover:opacity-90 ${BTN} ${p.primary ? 'bg-[#C6F24E] text-[#0B1220]' : 'border border-white/20 text-white'}`}>
                {p.cta}
              </a>
            </div>
          ))}
        </div>

        <h2 className="text-2xl font-bold text-white mt-16 mb-6">How it works</h2>
        <div className="grid md:grid-cols-3 gap-4">
          {STEPS.map(([Icon, title, text], i) => (
            <div key={title} className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex items-center gap-3 mb-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#C6F24E]/15 text-[#C6F24E] text-sm font-bold">{i + 1}</span>
                <Icon className="h-5 w-5 text-[#C6F24E]" aria-hidden="true" />
              </div>
              <h3 className="text-white font-semibold mb-1">{title}</h3>
              <p className="text-text-secondary text-sm leading-relaxed">{text}</p>
            </div>
          ))}
        </div>

        <h2 className="text-2xl font-bold text-white mt-16 mb-2">What the shopper checks</h2>
        <p className="text-text-secondary mb-6">In the full scan: 17 questions a first-time buyer needs answered. A sample of them:</p>
        <div className="grid md:grid-cols-2 gap-4">
          {QUESTIONS.map(([section, items]) => (
            <div key={section} className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
              <h3 className="text-white font-semibold mb-3">{section}</h3>
              <ul className="space-y-2">
                {items.map((q) => (
                  <li key={q} className="flex gap-2 text-sm text-text-secondary">
                    <Check className="h-4 w-4 mt-0.5 shrink-0 text-[#C6F24E]" aria-hidden="true" />
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <h2 className="text-2xl font-bold text-white mt-16 mb-2">What a full report looks like</h2>
        <p className="text-text-secondary mb-6">From a run on our own test shop, a small demo store we built to try the shopper on. Not a customer result.</p>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-6">
          <div className="grid md:grid-cols-[180px_1fr] gap-6 items-center">
            <div>
              <div className="text-6xl font-bold text-white leading-none">{SAMPLE.score}<span className="text-2xl text-text-muted">%</span></div>
              <div className="text-amber-300 font-semibold mt-1">{SAMPLE.band}</div>
            </div>
            <div className="space-y-2">
              {SAMPLE.sections.map(([name, n]) => (
                <div key={name} className="grid grid-cols-[130px_1fr_44px] md:grid-cols-[170px_1fr_44px] gap-3 items-center text-sm">
                  <span className="text-text-secondary">{name}</span>
                  <span className="h-2.5 rounded-full bg-white/10 overflow-hidden"><span className={`block h-full ${bar(n)}`} style={{ width: `${n}%` }} /></span>
                  <span className="text-white font-semibold text-right">{n}%</span>
                </div>
              ))}
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-6 mt-6 pt-6 border-t border-white/10">
            <div>
              <h3 className="text-white font-semibold mb-3">Not delivered</h3>
              <ul className="space-y-3">
                {SAMPLE.failed.map(([q, proof]) => (
                  <li key={q} className="flex gap-2 text-sm">
                    <X className="h-4 w-4 mt-0.5 shrink-0 text-rose-400" aria-hidden="true" />
                    <span><span className="text-white">{q}</span><br /><span className="text-text-muted">{proof}</span></span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-white font-semibold mb-3">Delivered</h3>
              <ul className="space-y-3">
                {SAMPLE.passed.map((p) => (
                  <li key={p} className="flex gap-2 text-sm text-text-secondary">
                    <Check className="h-4 w-4 mt-0.5 shrink-0 text-[#C6F24E]" aria-hidden="true" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="flex gap-3 mt-8 rounded-xl border border-white/10 bg-white/[0.03] p-5">
          <ShieldCheck className="h-5 w-5 mt-0.5 shrink-0 text-[#C6F24E]" aria-hidden="true" />
          <p className="text-sm text-text-secondary leading-relaxed">
            <span className="text-white font-semibold">What it will not do.</span> The shopper never signs in, creates an account, types personal or payment details, or places an order. It reads your site the way a visitor does and stops where a visitor would have to identify themselves.
          </p>
        </div>

        <h2 className="text-2xl font-bold text-white mt-16 mb-6">Questions</h2>
        <div className="space-y-6">
          {FAQ.map(([q, a]) => (
            <div key={q}>
              <h3 className="text-white font-semibold mb-1">{q}</h3>
              <p className="text-text-secondary text-sm leading-relaxed">{a}</p>
            </div>
          ))}
        </div>

        <div className="mt-16 rounded-2xl border border-[#C6F24E]/40 bg-[#C6F24E]/[0.05] p-8 text-center">
          <h2 className="text-2xl font-bold text-white mb-2">See your score before you spend anything</h2>
          <p className="text-text-secondary mb-5">First scan free. Full scan {PRICE}, opening soon, when you want every fix and the mystery shopper.</p>
          <a href="#scan" className={`inline-flex items-center justify-center min-h-[48px] px-7 rounded-lg bg-[#C6F24E] text-[#0B1220] font-semibold hover:opacity-90 ${BTN}`}>
            Run my free scan
          </a>
        </div>

        <p className="text-sm text-text-muted mt-12">
          Want search and AI visibility instead? Try the free <Link href="/grade" className="inline-block py-3 underline text-text-secondary hover:text-white">Website Grader</Link>.
        </p>
      </div>
    </div>
  )
}
