import Link from 'next/link'
import { ArrowLeft, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { SITE_URL as BASE } from '@/lib/site-url'

// 6 hours: the catalog count on this page comes from /api/stats and moves
// when the daily jobs run. See docs/COSTS.md before lowering.
export const revalidate = 21600

async function getStats() {
  try {
    const res = await fetch(`${BASE}/api/stats`, { next: { revalidate: 21600 }, signal: AbortSignal.timeout(10_000) })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

// The live published count (same source as the homepage), rounded down to the
// nearest hundred so "N+" is always true. Null when /api/stats is unavailable
// so the copy falls back to a count-free phrasing — never a hardcoded number.
function catalogCountLabel(stats) {
  const n = Number(stats?.publishedSkills || stats?.totalSkills) || 0
  return n >= 100 ? `${(Math.floor(n / 100) * 100).toLocaleString('en-US')}+` : null
}

export async function generateMetadata() {
  const count = catalogCountLabel(await getStats())
  const catalog = count ? `Browse ${count} quality-gated open-source AI skills free.` : 'Browse a quality-gated catalog of open-source AI skills free.'
  return {
    title: 'Pricing — Free Catalog, Tools & Done-For-You | WorkflowStacks',
    description: `${catalog} Buy premium automation tools one-time ($29–$39). Or have us build your working agent from $500, delivered in 7 days.`,
    alternates: { canonical: '/pricing' },
  }
}

function buildTiers(count) {
  return [
    {
      name: 'Free Catalog',
      price: '$0',
      priceNote: 'forever',
      blurb: 'Everything you need to explore and build on your own.',
      features: [
        count ? `${count} quality-gated open-source AI skills` : 'A quality-gated catalog of open-source AI skills',
        'No-code Agent Builder',
        '11 free n8n workflow templates',
        'Deploy to ChatGPT, Claude, Gemini',
      ],
      cta: { label: 'Browse the catalog', href: '/' },
    },
    {
      name: 'Premium Tools',
      price: '$29–$39',
      priceNote: 'one-time',
      blurb: 'Individual premium tools and bundles.',
      features: [
        'Advanced, ready-to-run n8n workflows',
        'Buy once — keep the files',
        'Instant download after checkout',
        'Free updates',
      ],
      cta: { label: 'See premium tools', href: '/tools' },
    },
    {
      name: 'Done-For-You Agent',
      price: 'from $500',
      priceNote: 'per agent',
      blurb: 'We build your working agent for you.',
      features: [
        'Built and customized to your tools',
        'Delivered within 7 days',
        'Setup included',
        'Handover walkthrough',
      ],
      cta: { label: 'Get it built', href: '/build-for-me' },
    },
    {
      name: 'Enterprise / Teams',
      price: 'Custom',
      priceNote: '',
      blurb: 'For agencies and teams.',
      features: [
        'Team access',
        'Private skills',
        'SLA',
        'Custom integrations',
      ],
      cta: { label: 'Contact us', href: '/enterprise' },
    },
  ]
}

export default async function PricingPage() {
  // Next dedupes this fetch with the one in generateMetadata (same URL and
  // options in the same render), so the page costs one /api/stats call.
  const tiers = buildTiers(catalogCountLabel(await getStats()))
  return (
    <div className="min-h-screen bg-neptune">
      <header className="border-b border-teal-500/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-4">
          <Link href="/">
            <Button variant="ghost" className="text-text-secondary hover:text-white hover:bg-white/5">
              <ArrowLeft className="w-4 h-4 mr-2" />Home
            </Button>
          </Link>
        </div>
      </header>

      <div className="container mx-auto px-4 py-16 max-w-6xl">
        <p className="text-xs tracking-widest uppercase text-[#C6F24E] text-center mb-4 font-semibold">Pricing</p>
        <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 text-center leading-tight">
          Start free. Pay only for what ships.
        </h1>
        <p className="text-lg text-text-secondary text-center mb-14 max-w-xl mx-auto">
          The catalog, builder, and templates are free. Premium tools are one-time purchases — no subscriptions.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {tiers.map((tier) => (
            <Card key={tier.name} className="bg-slate-900/60 border-slate-700/50 hover:border-[#C6F24E]/40 transition-all duration-300 h-full">
              <CardContent className="py-7 flex flex-col h-full">
                <h2 className="text-white font-bold text-lg mb-1">{tier.name}</h2>
                <div className="mb-3">
                  <span className="text-3xl font-extrabold text-white">{tier.price}</span>
                  {tier.priceNote && <span className="text-text-muted text-sm"> {tier.priceNote}</span>}
                </div>
                <p className="text-text-muted text-sm mb-5">{tier.blurb}</p>
                <ul className="space-y-2.5 mb-7 flex-1">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-text-secondary">
                      <Check className="w-4 h-4 text-[#C6F24E] flex-shrink-0 mt-0.5" />{f}
                    </li>
                  ))}
                </ul>
                <Link href={tier.cta.href} className="block">
                  <Button className="w-full bg-white/5 hover:bg-[#C6F24E] hover:text-[#0A0C0D] text-white border border-[#323A3C] font-semibold transition-colors">
                    {tier.cta.label}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>

        <p className="text-center text-sm text-text-muted mt-12">
          n8n is a free, open-source automation tool. Our templates and premium workflows are files you import into it.
        </p>
        <p className="text-center text-sm text-text-muted mt-3">
          Questions about a purchase? Email{' '}
          <a href="mailto:support@workflowstacks.com" className="text-[#C6F24E] hover:text-[#A6D62E] underline underline-offset-2">support@workflowstacks.com</a>
          {' '}or read the <Link href="/help" className="text-[#C6F24E] hover:text-[#A6D62E] underline underline-offset-2">how-to guide</Link>.
        </p>
      </div>
    </div>
  )
}
