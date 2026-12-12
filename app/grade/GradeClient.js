'use client'

import { useEffect, useState } from 'react'
import { Loader2, Lock, Check, X, Minus, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { trackEvent } from '@/lib/analytics'

const PILLARS = [
  ['seo', 'SEO', 'Search engines'],
  ['aeo', 'AEO', 'Answer engines'],
  ['geo', 'GEO', 'AI engines'],
]
const TYPES = { best: 'choosing a provider', compare: 'comparing options', price: 'price', problem: 'a problem to solve', local: 'near me' }
const EFFORT = { quick: 'under a day', medium: 'days to weeks', long: 'months' }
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
  const [unlocked, setUnlocked] = useState('') // the email that unlocked the fixes
  const [rivalUrl, setRivalUrl] = useState('')
  const [rival, setRival] = useState(null)
  const [sideError, setSideError] = useState('')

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
    if (ok) { setReport(data); setRival(null); if (withEmail) setUnlocked(email); trackEvent(withEmail ? 'grade_email' : 'grade_run', { score: data.combined }) }
    else setError(data.error || 'Something went wrong. Try again.')
    setBusy('')
  }

  async function runAi() {
    setSideError(''); setBusy('ai')
    const { ok, data } = await call('/api/grade/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ host: report.host, email: unlocked }) })
    if (ok) { setReport((r) => ({ ...r, ai: data })); trackEvent('grade_ai', { named: data.namedIn }) }
    else setSideError(data.error || 'The AI test failed. Try again.')
    setBusy('')
  }

  async function compare(e) {
    e.preventDefault()
    if (!rivalUrl.trim()) return
    setSideError(''); setBusy('rival')
    const { ok, data } = await call('/api/grade', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: rivalUrl, email: unlocked, compare: true }) })
    if (ok) { setRival(data); trackEvent('grade_compare', {}) }
    else setSideError(data.error || 'Could not grade that site.')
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
              <div className="mb-6 text-sm">
                <p className="text-white font-semibold">{report.band?.name}</p>
                <p className="text-text-secondary">{report.band?.note}</p>
                {report.benchmark && <p className="text-text-muted mt-1">Higher than {report.benchmark.beats}% of the {report.benchmark.sites} sites graded here so far.</p>}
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

          {report.geo && (
            <Card className="bg-slate-900/60 border-slate-700/50 mb-6">
              <CardContent className="py-6">
                <div className="flex items-baseline justify-between gap-3 mb-1">
                  <h2 className="text-white font-bold">Generative engine readiness</h2>
                  <span className={`text-2xl font-bold ${tone(report.geo.score)}`}>{report.geo.score ?? 'n/a'}</span>
                </div>
                <p className="text-sm text-text-secondary mb-5">The five things ChatGPT, Perplexity, Gemini and Google AI Overviews need before they can use your site as a source.</p>
                <ul className="space-y-4">
                  {report.geo.dims.map((d) => (
                    <li key={d.key}>
                      <div className="flex justify-between gap-3 text-sm"><span className="text-white">{d.name}</span><span className={`font-semibold ${tone(d.score)}`}>{d.score ?? 'n/a'}</span></div>
                      <div className="h-1.5 rounded bg-slate-800 my-1"><div className={`h-1.5 rounded ${bar(d.score)}`} style={{ width: `${d.score ?? 0}%` }} /></div>
                      <p className="text-xs text-text-muted">{d.question}{d.weakCount > 0 ? (d.weakest.length ? ` Weak: ${d.weakest.join('; ')}${d.weakCount > d.weakest.length ? `, and ${d.weakCount - d.weakest.length} more` : ''}.` : ` ${d.weakCount} weak ${d.weakCount === 1 ? 'check' : 'checks'}.`) : ''}</p>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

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
                        <span className="text-xs text-rose-300 flex-shrink-0">-{f.lost} {f.pillar.toUpperCase()} · {EFFORT[f.effort]}</span>
                      </div>
                      <p className="text-sm text-text-muted mb-2 break-words">Found: {f.evidence}</p>
                      <p className="text-sm text-text-secondary">{f.fix}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {report.fixes.length > 0 && report.quickWins?.length > 0 && (
            <Card className="bg-slate-900/60 border-slate-700/50 mb-6">
              <CardContent className="py-6">
                <h2 className="text-white font-bold mb-1 flex items-center"><Zap className="w-4 h-4 mr-2 text-[#C6F24E]" />Quick wins</h2>
                <p className="text-sm text-text-secondary mb-4">Fixes one person can ship in under a day, biggest first.</p>
                <ul className="space-y-1.5">
                  {report.quickWins.map((f, i) => (
                    <li key={i} className="flex justify-between gap-3 text-sm text-text-secondary"><span>{i + 1}. {f.title}</span><span className="text-xs text-text-muted flex-shrink-0">-{f.lost} {f.pillar.toUpperCase()}</span></li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {report.fixes.length > 0 && (report.ai || (report.aiAvailable && unlocked)) && (
            <Card className="bg-slate-900/60 border-slate-700/50 mb-6">
              <CardContent className="py-6">
                <h2 className="text-white font-bold mb-1">Does AI name you?</h2>
                {!report.ai ? (
                  <>
                    <p className="text-sm text-text-secondary mb-4">We work out five questions a buyer in your category would ask, put them to an AI model, and check whether your brand is in the answers.</p>
                    <Button onClick={runAi} disabled={!!busy} className="bg-white text-slate-950 hover:bg-slate-200 font-semibold">
                      {busy === 'ai' ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Asking the model</> : 'Run the AI test'}
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-text-secondary mb-4">
                      <span className={`text-2xl font-bold mr-2 ${report.ai.namedIn ? 'text-[#C6F24E]' : 'text-rose-400'}`}>{report.ai.namedIn} of {report.ai.total}</span>
                      answers named {report.ai.brand}{report.ai.category ? ` (${report.ai.category}${report.ai.location ? ', ' + report.ai.location : ''})` : ''}.
                    </p>
                    {report.ai.appearanceRate != null && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                        {[
                          ['Appearance rate', report.ai.appearanceRate + '%', 'answers that name you'],
                          ['Share of voice', report.ai.shareOfVoice + '%', 'of all brand mentions'],
                          ['Position', report.ai.rank ? `${report.ai.rank} of ${report.ai.brandsNamed}` : 'not named', 'among brands named'],
                          ['Known by name', report.ai.recognised == null ? 'n/a' : report.ai.recognised ? 'Yes' : 'No', 'when asked directly'],
                        ].map(([label, value, note]) => (
                          <div key={label} className="rounded-md border border-slate-700/50 p-3">
                            <p className="text-xs text-text-muted">{label}</p>
                            <p className="text-lg font-bold text-white">{value}</p>
                            <p className="text-xs text-text-muted">{note}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    {report.ai.recognition && <p className="text-sm text-text-secondary mb-4">What the model says about you: <span className="text-text-muted">{report.ai.recognition}</span> <span className="text-xs text-text-muted">(Check this against the facts; models get details wrong.)</span></p>}
                    <ul className="space-y-3 mb-4">
                      {report.ai.prompts.filter((p) => p.answered).map((p, i) => (
                        <li key={i} className="flex gap-2.5 text-sm">
                          {p.named ? <Check className="w-4 h-4 mt-0.5 text-[#C6F24E] flex-shrink-0" /> : <X className="w-4 h-4 mt-0.5 text-rose-400 flex-shrink-0" />}
                          <div className="min-w-0">
                            <p className="text-text-secondary">{p.q}{p.type && TYPES[p.type] ? <span className="text-xs text-text-muted"> · {TYPES[p.type]}</span> : null}</p>
                            {p.others.length > 0 && <p className="text-xs text-text-muted">Named instead: {p.others.join(', ')}</p>}
                          </div>
                        </li>
                      ))}
                    </ul>
                    {report.ai.rivals.length > 0 && (
                      <p className="text-sm text-text-secondary mb-3">Named most often: {report.ai.rivals.map((r) => `${r.name} (${r.count})`).join(', ')}
                        {!report.paid && report.ai.rivalCount > report.ai.rivals.length ? `, and ${report.ai.rivalCount - report.ai.rivals.length} more in the full report` : ''}.</p>
                    )}
                    <p className="text-xs text-text-muted">Model: {report.ai.model}, answering from what it learned in training, with no web search. It shows whether AI models know your brand. It is not a live reading of ChatGPT, Perplexity or Gemini, and answers vary between runs.</p>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {report.pages?.length > 0 && (
            <Card className="bg-slate-900/60 border-slate-700/50 mb-6">
              <CardContent className="py-6">
                <h2 className="text-white font-bold mb-1">{report.paid ? 'Citation readiness, page by page' : 'Your least citable page'}</h2>
                <p className="text-sm text-text-secondary mb-4">Each page scored on ten things an AI answer needs before it can quote it: a direct answer, structure, schema, an author, a date, numbers and sources.{!report.paid && report.pageCount > 1 ? ` The full report scores all ${report.pageCount} pages read.` : ''}</p>
                <ul className="divide-y divide-slate-800">
                  {report.pages.map((p) => (
                    <li key={p.path} className="py-3 flex gap-4">
                      <span className={`text-xl font-bold w-10 flex-shrink-0 ${tone(p.score)}`}>{p.score}</span>
                      <div className="min-w-0">
                        <p className="text-sm text-white break-all">{p.path}</p>
                        {p.missing.length > 0 && <p className="text-xs text-text-muted">Missing: {p.missing.join(', ')}</p>}
                        {p.partial.length > 0 && <p className="text-xs text-text-muted">Partly there: {p.partial.join(', ')}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {report.fixes.length > 0 && unlocked && (
            <Card className="bg-slate-900/60 border-slate-700/50 mb-6">
              <CardContent className="py-6">
                <h2 className="text-white font-bold mb-1">Compare with a competitor</h2>
                <p className="text-sm text-text-secondary mb-4">Grade their site the same way and see where they are ahead.</p>
                <form onSubmit={compare} className="flex flex-col sm:flex-row gap-3">
                  <input
                    value={rivalUrl} onChange={(e) => setRivalUrl(e.target.value)} placeholder="competitor.com" aria-label="Competitor website"
                    autoCapitalize="none" autoCorrect="off" spellCheck={false}
                    className="flex-1 min-w-0 rounded-md bg-slate-950/60 border border-slate-700 px-4 py-2.5 text-white placeholder:text-text-muted focus:outline-none focus:border-[#C6F24E]"
                  />
                  <Button type="submit" disabled={!!busy || !rivalUrl.trim()} className="bg-white text-slate-950 hover:bg-slate-200 font-semibold">
                    {busy === 'rival' ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Reading their site</> : 'Compare'}
                  </Button>
                </form>
                {rival && (
                  <div className="mt-5">
                    <table className="w-full text-sm">
                      <thead><tr className="text-text-muted text-xs text-left"><th className="font-normal pb-2"></th><th className="font-normal pb-2 text-right break-all">{report.host}</th><th className="font-normal pb-2 text-right break-all">{rival.host}</th></tr></thead>
                      <tbody>
                        {[['Overall', report.combined, rival.combined], ...PILLARS.map(([k, label]) => [label, report.pillars[k].score, rival.pillars[k].score])].map(([label, a, b]) => (
                          <tr key={label} className="border-t border-slate-800">
                            <td className="py-2 text-text-secondary">{label}</td>
                            <td className={`py-2 text-right font-semibold ${a >= b ? 'text-[#C6F24E]' : 'text-white'}`}>{a ?? 'n/a'}</td>
                            <td className={`py-2 text-right font-semibold ${b > a ? 'text-[#C6F24E]' : 'text-white'}`}>{b ?? 'n/a'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {(() => {
                      const gaps = PILLARS.flatMap(([k, label]) => report.pillars[k].cats.map((c) => {
                        const theirs = rival.pillars[k].cats.find((x) => x.name === c.name)?.score
                        return theirs != null && c.score != null ? { name: `${c.name} (${label})`, diff: theirs - c.score, yours: c.score, theirs } : null
                      })).filter((g) => g && g.diff >= 10).sort((a, b) => b.diff - a.diff).slice(0, 6)
                      return gaps.length ? (
                        <div className="mt-4">
                          <p className="text-sm text-white font-semibold mb-2">Where they are ahead</p>
                          <ul className="space-y-1.5">
                            {gaps.map((g) => <li key={g.name} className="flex justify-between gap-3 text-sm text-text-secondary"><span>{g.name}</span><span className="text-xs text-text-muted flex-shrink-0">you {g.yours} · them {g.theirs}</span></li>)}
                          </ul>
                        </div>
                      ) : <p className="text-sm text-text-secondary mt-4">They are not ahead by 10 points or more in any category.</p>
                    })()}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
          {sideError && <p role="alert" className="text-sm text-rose-400 mb-6">{sideError}</p>}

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
                <p className="text-sm text-text-secondary mb-4">The full report shows what we found on your site for every check, the exact fix for each with the effort it takes, and every brand the AI model named instead of you. One payment for this site, no subscription.</p>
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
