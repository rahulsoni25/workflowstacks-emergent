'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Loader2, Check, X, Minus, AlertTriangle } from 'lucide-react'
import { trackEvent } from '@/lib/analytics'

const tone = (n) => (n == null ? 'text-text-muted' : n >= 80 ? 'text-[#C6F24E]' : n >= 60 ? 'text-amber-300' : 'text-rose-400')
const bar = (n) => (n == null ? 'bg-slate-600' : n >= 80 ? 'bg-[#C6F24E]' : n >= 60 ? 'bg-amber-300' : 'bg-rose-400')
const EFFORT = { quick: 'under a day', medium: 'days', long: 'weeks' }
const STATE = {
  pass: ['Yes', 'bg-[#C6F24E]/15 text-[#C6F24E]', Check], fail: ['No', 'bg-rose-400/15 text-rose-300', X], partial: ['Partly', 'bg-amber-300/15 text-amber-200', Minus],
  na: ['Not applicable', 'bg-white/10 text-text-muted', Minus], unanswered: ['Not answered', 'bg-white/10 text-text-muted', Minus],
}
const CARD = 'rounded-2xl border border-white/10 bg-white/[0.04] p-6'

function Bars({ items }) {
  return (
    <div className="space-y-2.5">
      {items.map(([name, n]) => (
        <div key={name} className="grid grid-cols-[1fr_48px] items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-text-secondary">{name}</span>
          <span className="text-right font-semibold tabular-nums text-white">{n == null ? '–' : n}</span>
          <span className="col-span-2 h-2 overflow-hidden rounded-full bg-white/10"><span className={`block h-full ${bar(n)}`} style={{ width: `${n || 0}%` }} /></span>
        </div>
      ))}
    </div>
  )
}

function Tag({ state, value }) {
  const [label, cls, Icon] = STATE[state] || STATE.unanswered
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}><Icon className="h-3 w-3" aria-hidden="true" />{state === 'partial' && value ? `${value} / 5` : label}</span>
}

export default function ReportClient({ id }) {
  const [job, setJob] = useState(null)
  const [error, setError] = useState('')
  const tracked = useRef(false)

  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const t = q.get('t') || ''
    const session = q.get('session_id')
    let stop = false, timer
    const load = async (first) => {
      try {
        const res = await fetch(`/api/cx-scan/job?id=${encodeURIComponent(id)}&t=${encodeURIComponent(t)}${first && session ? '&session_id=' + encodeURIComponent(session) : ''}`)
        const data = await res.json().catch(() => ({}))
        if (stop) return
        if (!res.ok) { setError(data.error || 'Could not load this report.'); return }
        setJob({ ...data, t })
        if (first && session && data.status !== 'awaiting_payment' && !tracked.current) { tracked.current = true; trackEvent('purchase', { currency: 'USD', content_name: 'cx_scan' }) }
        if (data.status === 'queued' || data.status === 'running' || (data.status === 'awaiting_payment' && session)) timer = setTimeout(() => load(false), 20000)
      } catch { if (!stop) timer = setTimeout(() => load(false), 30000) }
    }
    load(true)
    return () => { stop = true; clearTimeout(timer) }
  }, [id])

  if (error) return <p role="alert" className="flex gap-2 text-amber-300"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{error}</p>
  if (!job) return <p className="flex items-center gap-2 text-text-secondary"><Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Loading your report…</p>

  const waiting = job.status === 'queued' || job.status === 'running'
  const shop = job.shop
  const failedRows = shop ? shop.rows.filter((r) => r.state === 'fail' || r.state === 'partial').sort((a, b) => Number(b.critical) - Number(a.critical)) : []
  const sections = shop ? [...new Set(shop.rows.map((r) => r.section))] : []
  const shotUrl = (n) => `/api/cx-scan/shot?id=${encodeURIComponent(job.id)}&t=${encodeURIComponent(job.t)}&n=${n}`

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-widest text-[#C6F24E]">Customer experience scan</p>
      <h1 className="mt-2 text-3xl font-bold text-white break-all">{job.host}</h1>

      {job.status === 'awaiting_payment' && (
        <div className={`${CARD} mt-6`}>
          <p className="font-semibold text-white">Payment not confirmed yet</p>
          <p className="mt-1 text-sm text-text-secondary">If you have just paid, this page updates by itself within a minute. If you did not finish paying, <Link href="/cx-scan" className="underline">start again</Link>; nothing was charged.</p>
        </div>
      )}

      {waiting && (
        <div className={`${CARD} mt-6`} aria-live="polite">
          <p className="flex items-center gap-2 font-semibold text-white"><Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none text-[#C6F24E]" aria-hidden="true" />{job.status === 'running' ? 'The shopper is on your site now' : 'Paid. Your scan is in the queue'}</p>
          <p className="mt-1 text-sm text-text-secondary">The AI shopper visits your site in a real browser, which takes longer than the free scan. This page updates by itself, and we email your link when the report is ready. You can close this page.</p>
        </div>
      )}

      {job.failed && (
        <div className={`${CARD} mt-6 border-amber-300/40`}>
          <p className="flex gap-2 font-semibold text-amber-200"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{job.failed}</p>
          <p className="mt-2 text-sm text-text-secondary">Your site scan below is complete.</p>
        </div>
      )}

      {shop && (
        <section aria-label="Mystery shop" className={`${CARD} mt-6`}>
          <h2 className="text-xl font-bold text-white">Mystery shop</h2>
          <p className="mt-1 text-sm text-text-muted">An AI shopper visited as a first-time customer on a {shop.device || 'phone'} and answered {shop.rows.length} questions{shop.steps ? ` over ${shop.steps} steps` : ''}.</p>
          <div className="mt-5 grid gap-6 md:grid-cols-[200px_1fr] md:items-center">
            <div>
              <div className={`text-7xl font-bold leading-none tabular-nums ${tone(shop.pct)}`}>{shop.pct}<span className="text-2xl text-text-muted">%</span></div>
              <p className="mt-2 font-semibold text-white">{shop.band}</p>
            </div>
            <Bars items={Object.entries(shop.sections)} />
          </div>
          {shop.summary && <p className="mt-5 text-sm leading-relaxed text-text-secondary">{shop.summary}</p>}

          {failedRows.length > 0 && (
            <>
              <h3 className="mt-8 mb-3 text-lg font-semibold text-white">Where the shopper got stuck</h3>
              <div className="grid gap-4 md:grid-cols-2">
                {failedRows.map((r) => (
                  <div key={r.id} className="rounded-xl border border-white/10 bg-black/20 p-4">
                    <div className="flex flex-wrap items-center gap-2"><Tag state={r.state} value={r.value} />{r.critical && <span className="rounded border border-rose-400/60 px-1.5 text-[11px] font-bold text-rose-300">CRITICAL</span>}</div>
                    <p className="mt-2 font-semibold text-white">{r.text}</p>
                    <p className="mt-1 text-sm text-text-secondary">{r.step ? `Step ${r.step}: ` : ''}{r.evidence}</p>
                    {r.shot != null && job.shots.some((s) => s.n === r.shot) && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={shotUrl(r.shot)} alt={`Screenshot of step ${r.step}`} loading="lazy" width="360" height="640" className="mt-3 max-h-[420px] w-full rounded-lg border border-white/10 bg-white object-contain object-top" />
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          <h3 className="mt-8 mb-3 text-lg font-semibold text-white">Every question</h3>
          <div className="space-y-5">
            {sections.map((sec) => (
              <div key={sec}>
                <p className="mb-2 text-sm font-semibold text-text-muted">{sec}</p>
                <ul className="space-y-2">
                  {shop.rows.filter((r) => r.section === sec).map((r) => (
                    <li key={r.id} className="grid gap-x-3 gap-y-1 rounded-lg bg-black/20 p-3 text-sm md:grid-cols-[1fr_auto]">
                      <span className="text-white">{r.text}</span>
                      <span><Tag state={r.state} value={r.value} /></span>
                      {r.evidence && <span className="text-text-muted md:col-span-2">{r.step ? `Step ${r.step}: ` : ''}{r.evidence}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {shop.facts.length > 0 && (
            <>
              <h3 className="mt-8 mb-3 text-lg font-semibold text-white">What the shopper saw</h3>
              <dl className="grid gap-x-6 gap-y-2 text-sm md:grid-cols-2">
                {shop.facts.map((f) => (
                  <div key={f.label} className="flex justify-between gap-4 border-b border-white/10 py-1.5"><dt className="text-text-muted">{f.label}</dt><dd className="text-right text-white">{f.value}</dd></div>
                ))}
              </dl>
            </>
          )}
        </section>
      )}

      {job.scan && (
        <section aria-label="Site scan" className={`${CARD} mt-6`}>
          <h2 className="text-xl font-bold text-white">Site scan</h2>
          <p className="mt-1 text-sm text-text-muted">{job.scan.passed} of {job.scan.checks} checks passed · {job.scan.pages} pages read · {job.scan.linksChecked} links checked</p>
          <div className="mt-5 grid gap-6 md:grid-cols-[200px_1fr] md:items-center">
            <div className={`text-7xl font-bold leading-none tabular-nums ${tone(job.scan.score)}`}>{job.scan.score}<span className="text-2xl text-text-muted">/100</span></div>
            <Bars items={job.scan.lenses.map((l) => [l.name, l.score])} />
          </div>
          <h3 className="mt-8 mb-3 text-lg font-semibold text-white">{job.scan.fixes.length ? `All ${job.scan.fixes.length} fixes, most important first` : 'Nothing to fix in what the site scan can see'}</h3>
          <ol className="space-y-3">
            {job.scan.fixes.map((f, i) => (
              <li key={f.title} className="rounded-xl border border-white/10 bg-black/20 p-4">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className="font-semibold text-white">{i + 1}. {f.title}</span><span className="text-xs text-text-muted">{f.area} · {EFFORT[f.effort] || f.effort}</span></div>
                <p className="mt-2 text-sm text-text-secondary"><span className="text-text-muted">Found: </span>{f.evidence}</p>
                <p className="mt-1 text-sm text-text-secondary"><span className="text-text-muted">Fix: </span>{f.fix}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {job.status === 'done' && <p className="mt-6 text-xs text-text-muted">One visit by a simulated shopper in an automated browser, plus a read of the site&apos;s page source. It shows what can go wrong for a first-time customer, not how often it does. Keep this link: it is the only way back to this report.</p>}
    </div>
  )
}
