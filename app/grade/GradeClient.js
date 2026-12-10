'use client'

import { useEffect, useState } from 'react'
import { Loader2, Lock, Check, X, Minus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { trackEvent } from '@/lib/analytics'

const PILLARS = [
  ['seo', 'SEO', 'Search engines'],
  ['aeo', 'AEO', 'Answer engines'],
  ['geo', 'GEO', 'AI engines'],
]
const tone = (n) => (n == null ? 'text-text-muted' : n >= 80 ? 'text-[#C6F24E]' : n >= 60 ? 'text-amber-300' : 'text-rose-400')
const bar = (n) => (n == null ? 'bg-slate-600' : n >= 80 ? 'bg-[#C6F24E]' : n >= 60 ? 'bg-amber-300' : 'bg-rose-400')

async function call(url, opts) {
  const res = await fetch(url, opts)
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data }
}

export default function GradeClient({ priceUsd }) {
  const [url, setUrl] = useState('')
  const [email, setEmail] = useState('')
  const [report, setReport] = useState(null)
  const [busy, setBusy] = useState('') // '' | grade | email | buy | paid
  const [error, setError] = useState('')

  // A shared link (/grade?url=site.com) shows a grade that is already cached.
  // It never starts a crawl; the visitor presses the button for that.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const host = q.get('url') || ''
    const sessionId = q.get('session_id')
    if (host) setUrl(host)
    if (sessionId) {
      setBusy('paid')
      call('/api/grade/report?session_id=' + encodeURIComponent(sessionId)).then(({ ok, data }) => {
        if (ok) { setReport(data); trackEvent('purchase', { value: data.priceUsd, currency: 'USD', content_name: 'grade_report' }) }
        else setError(data.error || 'Could not load your report. Reload this page to try again.')
        setBusy('')
      })
    } else if (host) {
      call('/api/grade?host=' + encodeURIComponent(host)).then(({ ok, data }) => { if (ok) setReport(data) })
    }
  }, [])

  async function grade(e, withEmail) {
    e?.preventDefault()
    if (!url.trim()) return
    setError(''); setBusy(withEmail ? 'email' : 'grade')
    const { ok, data } = await call('/api/grade', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(withEmail ? { url, email } : { url }),
    })
    if (ok) { setReport(data); trackEvent(withEmail ? 'grade_email' : 'grade_run', { score: data.combined }) }
    else setError(data.error || 'Something went wrong. Try again.')
    setBusy('')
  }

  async function buy() {
    setError(''); setBusy('buy')
    trackEvent('checkout_start', { value: priceUsd, currency: 'USD', content_name: 'grade_report' })
    const { ok, data } = await call('/api/grade/checkout', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ host: report.host }),
    })
    if (ok && data.url) window.location.href = data.url
    else { setError(data.error || 'Checkout unavailable. Try again.'); setBusy('') }
  }

  return (
    <div>
      <form onSubmit={(e) => grade(e, false)} className="flex flex-col sm:flex-row gap-3">
        <input
          value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yourwebsite.com" aria-label="Website address"
          autoCapitalize="none" autoCorrect="off" spellCheck={false}
          className="flex-1 min-w-0 rounded-md bg-slate-900/70 border border-slate-700 px-4 py-3 text-white placeholder:text-text-muted focus:outline-none focus:border-[#C6F24E]"
        />
        <Button type="submit" disabled={!!busy || !url.trim()} className="bg-[#C6F24E] text-slate-950 hover:bg-[#d4f777] font-semibold h-auto py-3 px-6">
          {busy === 'grade' ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Reading your site</> : 'Grade my site'}
        </Button>
      </form>
      {busy === 'grade' && <p className="text-sm text-text-muted mt-3">This takes 20 to 40 seconds. We read your robots.txt, sitemap and a sample of pages.</p>}
      {busy === 'paid' && <p className="text-sm text-text-secondary mt-3 flex items-center"><Loader2 className="w-4 h-4 mr-2 animate-spin" />Loading your full report</p>}
      {error && <p role="alert" className="text-sm text-rose-400 mt-3">{error}</p>}

      {report && (
        <div className="mt-10">
          {report.paid && <p className="text-sm text-[#C6F24E] mb-4">Payment received. This is your full report. Bookmark this page to come back to it.</p>}
          <Card className="bg-slate-900/60 border-slate-700/50 mb-6">
            <CardContent className="py-6">
              <div className="flex items-end justify-between gap-4 mb-6">
                <div className="min-w-0">
                  <p className="text-sm text-text-muted break-all">{report.host}</p>
                  <p className="text-text-secondary text-sm">{report.pagesRead} pages read</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className={`text-6xl font-bold ${tone(report.combined)}`}>{report.combined}</span>
                  <span className="text-text-muted text-lg"> /100</span>
                  <p className="text-text-secondary text-sm">Grade {report.grade}</p>
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                {PILLARS.map(([k, label, note]) => {
                  const P = report.pillars[k]
                  return (
                    <div key={k} className="rounded-md border border-slate-700/50 p-4">
                      <div className="flex items-baseline justify-between">
                        <span className="text-white font-semibold">{label}</span>
                        <span className={`text-2xl font-bold ${tone(P.score)}`}>{P.score ?? 'n/a'}</span>
                      </div>
                      <p className="text-xs text-text-muted mb-3">{note}</p>
                      <ul className="space-y-1.5">
                        {P.cats.map((c) => (
                          <li key={c.name}>
                            <div className="flex justify-between gap-2 text-xs text-text-secondary"><span className="truncate">{c.name}</span><span>{c.score ?? 'n/a'}</span></div>
                            <div className="h-1 rounded bg-slate-800"><div className={`h-1 rounded ${bar(c.score)}`} style={{ width: `${c.score ?? 0}%` }} /></div>
                          </li>
                        ))}
                      </ul>
                      <p className="text-xs text-text-muted mt-3">{P.pass} pass · {P.partial} partial · {P.fail} fail</p>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          {!report.paid && report.fixes.length === 0 && report.fixCount > 0 && (
            <Card className="bg-slate-900/60 border-slate-700/50 mb-6">
              <CardContent className="py-6">
                <h2 className="text-white font-bold mb-1">See your top {Math.min(3, report.fixCount)} fixes, free</h2>
                <p className="text-sm text-text-secondary mb-4">We found {report.fixCount} things to fix. Enter your email to see the three that cost you the most points.</p>
                <form onSubmit={(e) => grade(e, true)} className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" aria-label="Email address"
                    className="flex-1 min-w-0 rounded-md bg-slate-950/60 border border-slate-700 px-4 py-2.5 text-white placeholder:text-text-muted focus:outline-none focus:border-[#C6F24E]"
                  />
                  <Button type="submit" disabled={!!busy} className="bg-white text-slate-950 hover:bg-slate-200 font-semibold">
                    {busy === 'email' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Show my fixes'}
                  </Button>
                </form>
                <p className="text-xs text-text-muted mt-3">We email you about this report only. No newsletter unless you ask for it.</p>
              </CardContent>
            </Card>
          )}

          {report.fixes.length > 0 && (
            <div className="mb-6">
              <h2 className="text-white font-bold text-xl mb-4">{report.paid ? `All ${report.fixes.length} fixes, biggest first` : 'Your top fixes'}</h2>
              <div className="space-y-3">
                {report.fixes.map((f, i) => (
                  <Card key={i} className="bg-slate-900/60 border-slate-700/50">
                    <CardContent className="py-4">
                      <div className="flex justify-between gap-3 mb-1">
                        <h3 className="text-white font-semibold">{f.title}</h3>
                        <span className="text-xs text-rose-300 flex-shrink-0">-{f.lost} {f.pillar.toUpperCase()}</span>
                      </div>
                      <p className="text-sm text-text-muted mb-2 break-words">Found: {f.evidence}</p>
                      <p className="text-sm text-text-secondary">{f.fix}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {!report.paid && report.lockedFixes.length > 0 && report.fixes.length > 0 && (
            <Card className="bg-slate-900/60 border-[#C6F24E]/30 mb-6">
              <CardContent className="py-6">
                <h2 className="text-white font-bold mb-1 flex items-center"><Lock className="w-4 h-4 mr-2 text-[#C6F24E]" />{report.lockedFixes.length} more fixes in the full report</h2>
                <ul className="my-4 space-y-1.5">
                  {report.lockedFixes.slice(0, 8).map((f, i) => (
                    <li key={i} className="flex justify-between gap-3 text-sm text-text-secondary"><span>{f.title}</span><span className="text-xs text-text-muted flex-shrink-0">-{f.lost} {f.pillar.toUpperCase()}</span></li>
                  ))}
                  {report.lockedFixes.length > 8 && <li className="text-sm text-text-muted">and {report.lockedFixes.length - 8} more</li>}
                </ul>
                <p className="text-sm text-text-secondary mb-4">The full report shows what we found on your site for every check and the exact fix for each. One payment for this site, no subscription.</p>
                <Button onClick={buy} disabled={!!busy} className="bg-[#C6F24E] text-slate-950 hover:bg-[#d4f777] font-semibold">
                  {busy === 'buy' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Get the full report · ${priceUsd}
                </Button>
                <p className="text-sm text-text-muted mt-4">Rather have it fixed for you? <a href="/build-for-me" className="text-[#C6F24E] underline">Ask us for a quote</a>.</p>
              </CardContent>
            </Card>
          )}

          {report.paid && PILLARS.map(([k, label]) => (
            <div key={k} className="mb-8">
              <h2 className="text-white font-bold text-xl mb-3">{label}: every check</h2>
              <div className="rounded-md border border-slate-700/50 divide-y divide-slate-800">
                {report.pillars[k].checks.map((c, i) => (
                  <div key={i} className="p-3 flex gap-3">
                    {c.status === 'pass' ? <Check className="w-4 h-4 mt-0.5 text-[#C6F24E] flex-shrink-0" /> : c.status === 'fail' ? <X className="w-4 h-4 mt-0.5 text-rose-400 flex-shrink-0" /> : <Minus className="w-4 h-4 mt-0.5 text-amber-300 flex-shrink-0" />}
                    <div className="min-w-0">
                      <p className="text-sm text-white">{c.title} <span className="text-xs text-text-muted">· {c.cat} · {c.earned ?? 'n/a'}/{c.w}</span></p>
                      <p className="text-xs text-text-muted break-words">{c.evidence}</p>
                      {c.status !== 'pass' && c.status !== 'na' && <p className="text-xs text-text-secondary mt-1">{c.fix}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
