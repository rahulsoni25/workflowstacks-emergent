'use client'

import { useState } from 'react'
import { Loader2, Lock, Check, AlertTriangle } from 'lucide-react'
import { trackEvent } from '@/lib/analytics'

const tone = (n) => (n == null ? 'text-text-muted' : n >= 80 ? 'text-[#C6F24E]' : n >= 60 ? 'text-amber-300' : 'text-rose-400')
const bar = (n) => (n == null ? 'bg-slate-600' : n >= 80 ? 'bg-[#C6F24E]' : n >= 60 ? 'bg-amber-300' : 'bg-rose-400')
const band = (n) => (n >= 80 ? 'Easy for customers' : n >= 60 ? 'Some friction' : 'Hard for customers')
const EFFORT = { quick: 'under a day', medium: 'days', long: 'weeks' }
const FIELD = 'w-full min-h-[48px] rounded-lg border bg-[#0A0C0D] px-3 text-base text-white placeholder:text-text-muted focus:outline-none focus-visible:border-[#C6F24E] border-[#262B2D]'

export default function CxScanClient({ price }) {
  const [url, setUrl] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [used, setUsed] = useState('')
  const [report, setReport] = useState(null)
  const [buying, setBuying] = useState(false)
  const [buyError, setBuyError] = useState('')

  async function run(e) {
    e.preventDefault()
    if (busy) return
    if (!url.trim()) return setError('Enter your website address.')
    if (!email.trim()) return setError('Enter your email address.')
    setError(''); setUsed(''); setBusy(true)
    try {
      const res = await fetch('/api/cx-scan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url, email }) })
      const data = await res.json().catch(() => ({}))
      if (res.ok) { setReport(data); trackEvent('cx_scan_run', { score: data.score }) }
      else { setError(data.error || 'Something went wrong. Try again.'); if (data.used) { setUsed(data.used); trackEvent('cx_scan_limit') } }
    } catch { setError('Could not reach the scanner. Check your connection and try again.') }
    setBusy(false)
  }

  // Starts checkout for a full scan of the site and email already entered.
  async function buy() {
    if (buying) return
    setBuyError(''); setBuying(true)
    try {
      const res = await fetch('/api/cx-scan/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: report?.host || url, email }) })
      const data = await res.json().catch(() => ({}))
      if (res.ok && data.url) { trackEvent('cx_scan_checkout'); window.location.href = data.url; return }
      setBuyError(data.error || 'Could not start checkout. Try again.')
    } catch { setBuyError('Could not reach checkout. Check your connection and try again.') }
    setBuying(false)
  }

  return (
    <div id="scan" className="scroll-mt-24">
      <form onSubmit={run} noValidate className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-white">Your website</span>
            <input className={FIELD} type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} name="url" placeholder="example.com" value={url} onChange={(e) => setUrl(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-white">Your email</span>
            <input className={FIELD} type="email" name="email" autoComplete="email" placeholder="you@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button type="submit" disabled={busy} className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#C6F24E] px-6 font-semibold text-[#0B1220] transition-opacity duration-200 hover:opacity-90 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6F24E]">
            {busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {busy ? 'Scanning…' : 'Run my free scan'}
          </button>
        </div>
        <p className="mt-3 text-sm text-text-muted">
          One free scan per person. We use your email to keep it to one each and to tell you when full scans open. No newsletter. Scan a site you own or have permission to test.
        </p>
        <div aria-live="polite">
          {busy && <p className="mt-3 text-sm text-text-secondary">Reading your home page and up to seven more pages, and checking the links between them. This takes up to 40 seconds.</p>}
          {error && (
            <p role="alert" className="mt-3 flex gap-2 text-sm text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}{used && ` Full scans (${price} each) are not open yet; we will email you when they are. To see your free result again, enter ${used}.`}</span>
            </p>
          )}
        </div>
      </form>

      {report && (
        <section aria-label={`Scan result for ${report.host}`} className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-6">
          <div className="grid gap-6 md:grid-cols-[200px_1fr] md:items-center">
            <div>
              <p className="text-sm text-text-muted break-all">{report.host}</p>
              <div className={`mt-1 text-7xl font-bold leading-none tabular-nums ${tone(report.score)}`}>{report.score}<span className="text-2xl text-text-muted">/100</span></div>
              <p className="mt-2 font-semibold text-white">{band(report.score)}</p>
              <p className="mt-1 text-sm text-text-muted">{report.passed} of {report.checks} checks passed · {report.pages} pages read · {report.linksChecked} links checked</p>
            </div>
            <div className="space-y-2.5">
              {report.lenses.map((l) => (
                <div key={l.id} className="grid grid-cols-[1fr_48px] items-center gap-x-3 gap-y-1 text-sm">
                  <span className="text-text-secondary">{l.name}</span>
                  <span className="text-right font-semibold tabular-nums text-white">{l.score == null ? '–' : l.score}</span>
                  <span className="col-span-2 h-2 overflow-hidden rounded-full bg-white/10"><span className={`block h-full ${bar(l.score)}`} style={{ width: `${l.score || 0}%` }} /></span>
                </div>
              ))}
            </div>
          </div>

          {report.lowText > 0 && (
            <p className="mt-5 flex gap-2 rounded-lg border border-amber-300/30 bg-amber-300/[0.06] p-3 text-sm text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{report.lowText} of the pages read had almost no text in their source, which usually means the page is built by script in the browser. The free scan reads page source only, so those pages may score lower than a visitor would see.</span>
            </p>
          )}

          <h3 className="mt-8 mb-3 text-lg font-semibold text-white">{report.fixCount ? 'Fix these first' : 'Nothing to fix in what the free scan can see'}</h3>
          <ol className="space-y-3">
            {report.fixes.map((f, i) => (
              <li key={f.title} className="rounded-xl border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-semibold text-white">{i + 1}. {f.title}</span>
                  <span className="text-xs text-text-muted">{f.area} · {EFFORT[f.effort] || f.effort}</span>
                </div>
                <p className="mt-2 text-sm text-text-secondary"><span className="text-text-muted">Found: </span>{f.evidence}</p>
                <p className="mt-1 text-sm text-text-secondary"><span className="text-text-muted">Fix: </span>{f.fix}</p>
              </li>
            ))}
          </ol>

          <div className="mt-6 rounded-xl border border-[#C6F24E]/40 bg-[#C6F24E]/[0.05] p-5">
            <div className="flex items-center gap-2 font-semibold text-white">
              <Lock className="h-4 w-4 text-[#C6F24E]" aria-hidden="true" />
              {report.lockedCount > 0 ? `${report.lockedCount} more ${report.lockedCount === 1 ? 'issue' : 'issues'} found` : 'The full scan goes further'}
            </div>
            {report.lockedCount > 0 && <p className="mt-1 text-sm text-text-secondary">In: {report.lockedAreas.join(', ')}.</p>}
            <p className="mt-3 text-sm text-text-secondary">The full scan ({price}) shows every issue and sends an AI mystery shopper through your site in a real browser. It checks what this scan cannot:</p>
            <ul className="mt-2 space-y-1.5">
              {report.notMeasured.map((x) => (
                <li key={x} className="flex gap-2 text-sm text-text-secondary"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#C6F24E]" aria-hidden="true" /><span>{x}</span></li>
              ))}
            </ul>
            {report.fullOpen ? (
              <div className="mt-4">
                <button type="button" onClick={buy} disabled={buying} className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#C6F24E] px-6 font-semibold text-[#0B1220] transition-opacity duration-200 hover:opacity-90 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C6F24E]">
                  {buying && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                  {buying ? 'Checking your site…' : `Get the full scan of ${report.host} for ${price}`}
                </button>
                <p className="mt-2 text-xs text-text-muted">One payment, no subscription. You pay on Stripe; the report link is emailed to {email || 'you'} when the shopper has finished.</p>
                {buyError && <p role="alert" className="mt-2 text-sm text-amber-300">{buyError}</p>}
              </div>
            ) : (
              <p className="mt-4 text-sm font-semibold text-white">Full scans are not open yet. We will email you once when they are.</p>
            )}
          </div>
          <p className="mt-4 text-xs text-text-muted">Based on the source of {report.pages} pages read without a browser on {new Date(report.scannedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}. One scan is one sample.</p>
        </section>
      )}
    </div>
  )
}
