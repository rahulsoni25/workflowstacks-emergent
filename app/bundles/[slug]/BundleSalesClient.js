'use client'

import { Suspense, useState } from 'react'
import { getUtm, trackEvent } from '@/lib/analytics'
import Link from 'next/link'
import { ArrowLeft, Check, Lock, Loader2, KeyRound, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import PurchaseBanner from './PurchaseBanner'

export default function BundleSalesClient({ bundle }) {
  const [state, setState] = useState('idle') // idle | working | error
  const [error, setError] = useState('')


  async function buy() {
    setState('working')
    setError('')
    try {
      const attribution = getUtm()
      trackEvent('checkout_start', { bundle: bundle.slug, value: bundle.price_usd, currency: 'USD', content_name: bundle.slug, content_category: 'bundle', ...(attribution || {}) })
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bundleId: bundle.slug, attribution }),
      })
      const data = await res.json()
      if (!res.ok || !data.url) throw new Error(data.error || 'Checkout unavailable — try again.')
      window.location.href = data.url
    } catch (e) {
      setState('error')
      setError(e.message)
    }
  }

  return (
    <div className="min-h-screen bg-neptune">
      <header className="border-b border-teal-500/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-4">
          <Link href="/templates">
            <Button variant="ghost" className="text-text-secondary hover:text-white hover:bg-white/5">
              <ArrowLeft className="w-4 h-4 mr-2" />Templates
            </Button>
          </Link>
        </div>
      </header>

      <div className="container mx-auto px-4 py-16 max-w-2xl">
        <Suspense fallback={null}>
          <PurchaseBanner bundleTitle={bundle.title} bundleSlug={bundle.slug} priceUsd={bundle.price_usd} />
        </Suspense>

        <p className="text-xs tracking-widest uppercase text-[#C6F24E] font-semibold mb-3">Premium · one-time</p>
        <h1 className="text-4xl font-bold text-white mb-2 leading-tight">{bundle.title}</h1>
        <p className="text-lg text-text-secondary mb-6">{bundle.tagline}</p>
        <p className="text-text-muted mb-6">{bundle.description}</p>

        {bundle.needs && (
          <div className="flex items-center gap-2 mb-8 text-sm text-text-muted">
            <KeyRound className="w-4 h-4 text-amber-300/70" />
            <span>What it needs: <span className="text-text-secondary">{bundle.needs}</span></span>
          </div>
        )}

        {/* Say plainly what the money buys and what runs it, before the list
            of features: a buyer who has never heard of n8n must not find out
            after paying. */}
        <div className="mb-8 rounded-lg border border-slate-700/50 bg-slate-900/40 p-4 text-sm leading-relaxed text-text-secondary">
          <span className="font-semibold text-white">What you get: </span>
          one workflow file (.json) that you import into{' '}
          <a href="https://n8n.io" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white">n8n</a>,
          a free, open-source automation tool. It runs in your own n8n account, on your own keys. It is not a hosted app or a subscription.
        </div>

        <Card className="bg-slate-900/60 border-slate-700/50 mb-8">
          <CardContent className="py-6">
            <h2 className="text-white font-bold mb-4">What's inside</h2>
            <ul className="space-y-2.5">
              {bundle.includes.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm text-text-secondary">
                  <Check className="w-4 h-4 text-[#C6F24E] flex-shrink-0 mt-0.5" />{f}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {bundle.preview && (
          <Card className="bg-slate-900/60 border-slate-700/50 mb-8">
            <CardContent className="py-6">
              <h2 className="text-white font-bold mb-1">Sample output</h2>
              <p className="text-text-muted text-xs mb-4">{bundle.preview.note}</p>
              <div className="overflow-x-auto -mx-2 px-2">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-700/50">
                      {bundle.preview.columns.map((col) => (
                        <th key={col} className="text-left font-medium text-text-muted py-2 pr-4 whitespace-nowrap">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {bundle.preview.rows.map((row, i) => (
                      <tr key={i} className="border-b border-slate-800/60 last:border-0">
                        {row.map((cell, j) => {
                          const isBlurred = bundle.preview.blurredColumns.includes(bundle.preview.columns[j])
                          return (
                            <td key={j} className="py-2.5 pr-4 text-text-secondary whitespace-nowrap">
                              <span className={isBlurred ? 'blur-[5px] select-none' : ''}>{cell}</span>
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-text-muted text-xs mt-4">{bundle.preview.unlockNote || 'Unlock the full data after purchase — run it yourself, as often as you like.'}</p>
            </CardContent>
          </Card>
        )}

        <div className="flex items-center justify-between gap-4 p-5 bg-slate-900/60 border border-[#C6F24E]/25 rounded-lg">
          <div>
            <span className="text-3xl font-extrabold text-white">${bundle.price_usd}</span>
            <span className="text-text-muted text-sm"> one-time</span>
            <p className="text-text-muted text-xs mt-1">Pay once. You own it. Free updates.</p>
          </div>
          <Button onClick={buy} disabled={state === 'working'} size="lg"
            className="bg-[#C6F24E] hover:bg-[#A6D62E] text-[#0A0C0D] font-semibold shadow-lg shadow-lime-500/20">
            {state === 'working' ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Redirecting…</> : <><Lock className="w-4 h-4 mr-2" />Buy &amp; download</>}
          </Button>
        </div>
        {state === 'error' && <p className="text-sm text-amber-400 mt-3 text-center">{error}</p>}
        <p className="mt-3 text-center text-xs text-text-muted">
          Question before you buy, or a problem after?{' '}
          <a href="mailto:support@workflowstacks.com" className="inline-block py-1 underline underline-offset-2 hover:text-white">support@workflowstacks.com</a>
        </p>

        <Card className="bg-gradient-to-br from-teal-500/10 to-transparent border-teal-500/25 mt-6">
          <CardContent className="py-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Wrench className="w-5 h-5 text-teal-300 mt-0.5" />
              <div>
                <h2 className="text-white font-semibold text-sm mb-1">Don’t want to touch the setup?</h2>
                <p className="text-text-muted text-sm">Buy it, and we’ll set it up in your tools — keys, connections, tested — within 7 days.</p>
                <p className="text-text-muted text-xs mt-1">Setup is a separate done-for-you service, quoted from $500. It is not included in the ${bundle.price_usd}.</p>
              </div>
            </div>
            <Link href={`/build-for-me?goal=${encodeURIComponent('Set up the ' + bundle.title + ' tool for me')}`}>
              <Button className="bg-white/5 hover:bg-white/10 text-white border border-[#323A3C] whitespace-nowrap">Get a setup quote (from $500)</Button>
            </Link>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-text-muted mt-10">
          Want the free single-purpose versions first?{' '}
          <Link href="/templates" className="text-[#C6F24E] hover:text-[#A6D62E] underline underline-offset-2">Browse free templates</Link>
        </p>
      </div>
    </div>
  )
}
