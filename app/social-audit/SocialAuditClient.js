'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Download, Link2, Loader2, Check, AlertTriangle, Instagram, Youtube, Linkedin, Music2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { trackEvent } from '@/lib/analytics'

const PLATFORMS = [
  { key: 'instagram', label: 'Instagram', icon: Instagram, ph: 'https://www.instagram.com/yourbrand/' },
  { key: 'tiktok', label: 'TikTok', icon: Music2, ph: 'https://www.tiktok.com/@yourbrand' },
  { key: 'youtube', label: 'YouTube', icon: Youtube, ph: 'https://www.youtube.com/@yourbrand' },
  { key: 'linkedin', label: 'LinkedIn', icon: Linkedin, ph: 'https://www.linkedin.com/company/yourbrand/' },
]
const GOALS = ['More awareness', 'More store visits', 'More online orders', 'More leads', 'Stronger community']
const STEPS = [
  { key: 'collecting', label: 'Reading your public profiles' },
  { key: 'strategy', label: 'Grading and writing your strategy' },
  { key: 'calendar', label: 'Building your 30-day calendar' },
]
const SOURCE_LABEL = {
  youtube_api: 'Verified · YouTube API',
  bright_data: 'Verified · live profile data',
  self_reported: 'Numbers you entered',
  none: 'Not verified',
}
const TABS = ['Scorecard', 'Strategy', 'Calendar', 'Ideas', 'Creators', 'Implementation']

const inputCls = 'w-full rounded-lg bg-slate-900/70 border border-slate-700/60 px-3 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#C6F24E]/60'
const card = 'rounded-xl border border-slate-700/50 bg-slate-900/60 p-5'
const gradeColor = (g) => ({ A: 'text-emerald-300', B: 'text-lime-300', C: 'text-amber-300', D: 'text-orange-300', F: 'text-rose-300' }[g] || 'text-slate-400')
const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'))

function csvCell(v) {
  let s = String(v ?? '')
  if (/^[=+\-@]/.test(s)) s = "'" + s
  return '"' + s.replace(/"/g, '""') + '"'
}

export default function SocialAuditClient() {
  const [form, setForm] = useState({ brand: '', category: '', market: '', goal: '', website: '', instagram: '', tiktok: '', youtube: '', linkedin: '', website_hp: '' })
  const [self, setSelf] = useState({})
  const [showSelf, setShowSelf] = useState(false)
  const [state, setState] = useState('idle') // idle | sending | polling | done | error
  const [error, setError] = useState('')
  const [audit, setAudit] = useState(null)
  const [tab, setTab] = useState('Scorecard')
  const timer = useRef(null)

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const setS = (p, k) => (e) => setSelf((s) => ({ ...s, [p]: { ...(s[p] || {}), [k]: e.target.value } }))

  // ?id=... opens a saved report (shareable link).
  useEffect(() => {
    try {
      const id = new URLSearchParams(window.location.search).get('id')
      if (id) { setState('polling'); poll(id) }
    } catch {}
    return () => clearTimeout(timer.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function poll(id) {
    try {
      const res = await fetch(`/api/social-audit?id=${encodeURIComponent(id)}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok || !data.ok) throw new Error(data.error || 'Could not load the audit')
      setAudit(data.audit)
      if (data.audit.status === 'done') { setState('done'); trackEvent('social_audit_done', { content_name: data.audit.input?.brand }); return }
      if (data.audit.status === 'error') { setState('error'); setError(data.audit.error); return }
      timer.current = setTimeout(() => poll(id), 3500)
    } catch (e) {
      setState('error'); setError(e.message)
    }
  }

  async function submit(e) {
    e.preventDefault()
    setState('sending'); setError('')
    try {
      const res = await fetch('/api/social-audit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, self: showSelf ? self : undefined }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) throw new Error(data.error || 'Something went wrong — try again.')
      if (!data.id) return
      window.history.replaceState(null, '', `/social-audit?id=${data.id}`)
      trackEvent('social_audit_start', { content_name: form.brand })
      setState('polling'); poll(data.id)
    } catch (err) { setState('error'); setError(err.message) }
  }

  function downloadCsv() {
    const cols = ['date', 'platform', 'format', 'pillar', 'idea', 'hook', 'caption', 'cta', 'hashtags']
    const rows = (audit?.calendar || []).map((r) => cols.map((c) => csvCell(r[c])).join(','))
    const blob = new Blob([[cols.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${(audit?.input?.brand || 'brand').replace(/[^\w-]+/g, '-')}-content-calendar.csv`
    a.click()
    trackEvent('social_audit_csv', { content_name: audit?.input?.brand })
  }

  return (
    <div className="min-h-screen bg-neptune">
      <header className="border-b border-teal-500/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-4">
          <Link href="/"><Button variant="ghost" className="text-text-secondary hover:text-white hover:bg-white/5"><ArrowLeft className="w-4 h-4 mr-2" />Home</Button></Link>
        </div>
      </header>

      <div className="container mx-auto px-4 py-12 max-w-5xl">
        {state === 'idle' || state === 'sending' || (state === 'error' && !audit) ? (
          <AuditForm {...{ form, set, self, setS, showSelf, setShowSelf, submit, state, error }} />
        ) : audit && audit.status !== 'done' && state !== 'error' ? (
          <Progress audit={audit} />
        ) : audit ? (
          <Report {...{ audit, tab, setTab, downloadCsv, error, state }} />
        ) : (
          <div className="text-center text-text-secondary py-24"><Loader2 className="w-6 h-6 animate-spin mx-auto mb-3" />Loading report…</div>
        )}
      </div>
    </div>
  )
}

function AuditForm({ form, set, self, setS, showSelf, setShowSelf, submit, state, error }) {
  return (
    <>
      <p className="text-xs tracking-widest uppercase text-[#C6F24E] font-semibold text-center mb-4">Free tool · about 2 minutes</p>
      <h1 className="text-4xl md:text-5xl font-bold text-white text-center mb-4 leading-tight">Grade your social media.<br />Get the plan to fix it.</h1>
      <p className="text-text-secondary text-center max-w-2xl mx-auto mb-10">
        Paste your profile links. You get an A–F grade built only on numbers we can verify, a full strategy, reel, story and carousel ideas, a creator plan and a 30-day content calendar you can download.
      </p>

      <form onSubmit={submit} className={`${card} max-w-3xl mx-auto space-y-5`}>
        <div className="grid md:grid-cols-2 gap-4">
          <label className="block"><span className="text-sm text-text-secondary">Brand name *</span>
            <input required className={inputCls} value={form.brand} onChange={set('brand')} placeholder="e.g. Hola Zero Sugar Cafe" /></label>
          <label className="block"><span className="text-sm text-text-secondary">What you sell</span>
            <input className={inputCls} value={form.category} onChange={set('category')} placeholder="e.g. sugar-free café and cakes" /></label>
          <label className="block"><span className="text-sm text-text-secondary">City / market</span>
            <input className={inputCls} value={form.market} onChange={set('market')} placeholder="e.g. Dubai, UAE" /></label>
          <label className="block"><span className="text-sm text-text-secondary">Website (optional)</span>
            <input className={inputCls} value={form.website} onChange={set('website')} placeholder="https://" /></label>
        </div>

        <div>
          <span className="text-sm text-text-secondary">Main goal</span>
          <div className="flex flex-wrap gap-2 mt-2">
            {GOALS.map((g) => (
              <button type="button" key={g} onClick={() => set('goal')({ target: { value: form.goal === g ? '' : g } })}
                className={`px-3 py-1.5 rounded-full text-sm border ${form.goal === g ? 'border-[#C6F24E] text-[#C6F24E] bg-[#C6F24E]/10' : 'border-slate-700 text-text-secondary hover:text-white'}`}>{g}</button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <span className="text-sm text-text-secondary">Profile links (at least one)</span>
          {PLATFORMS.map(({ key, label, icon: Icon, ph }) => (
            <div key={key} className="flex items-center gap-3">
              <Icon className="w-5 h-5 text-slate-400 shrink-0" aria-hidden />
              <input aria-label={`${label} URL`} className={inputCls} value={form[key]} onChange={set(key)} placeholder={ph} />
            </div>
          ))}
        </div>

        <div>
          <button type="button" onClick={() => setShowSelf((v) => !v)} className="text-sm text-[#C6F24E] hover:underline">
            {showSelf ? 'Hide' : 'Know your numbers?'} Add them for a sharper grade (optional)
          </button>
          {showSelf && (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-text-muted">Used only where we can't read the profile live, and labelled "numbers you entered" in the report.</p>
              {PLATFORMS.filter((p) => form[p.key]).map(({ key, label }) => (
                <div key={key} className="grid grid-cols-4 gap-2 items-center">
                  <span className="text-sm text-text-secondary">{label}</span>
                  <input className={inputCls} placeholder="Followers" value={self[key]?.followers || ''} onChange={setS(key, 'followers')} />
                  <input className={inputCls} placeholder="Avg views / post" value={self[key]?.avgViews || ''} onChange={setS(key, 'avgViews')} />
                  <input className={inputCls} placeholder="Posts last 30 days" value={self[key]?.posts30d || ''} onChange={setS(key, 'posts30d')} />
                </div>
              ))}
              {!PLATFORMS.some((p) => form[p.key]) && <p className="text-xs text-text-muted">Add a profile link first.</p>}
            </div>
          )}
        </div>

        <input tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={form.website_hp} onChange={set('website_hp')} />

        {error && <p className="text-rose-300 text-sm flex items-center gap-2"><AlertTriangle className="w-4 h-4" />{error}</p>}
        <Button type="submit" disabled={state === 'sending'} className="w-full bg-[#C6F24E] text-slate-950 hover:bg-[#d4f76d] font-bold py-6 text-base">
          {state === 'sending' ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Starting audit…</> : 'Grade my accounts'}
        </Button>
        <p className="text-xs text-text-muted text-center">Public profile data only. We never ask for passwords.</p>
      </form>
    </>
  )
}

function Progress({ audit }) {
  const order = ['collecting', 'strategy', 'calendar', 'done']
  const cur = order.indexOf(String(audit.status).replace('_running', ''))
  return (
    <div className="max-w-xl mx-auto text-center py-16">
      <h2 className="text-2xl font-bold text-white mb-2">Auditing {audit.input?.brand}</h2>
      <p className="text-text-secondary mb-8">This takes about two minutes. You can keep this tab open — the link in your address bar opens this report later.</p>
      <ul className={`${card} text-left space-y-4`}>
        {STEPS.map((s, i) => (
          <li key={s.key} className="flex items-center gap-3">
            {i < cur ? <Check className="w-5 h-5 text-[#C6F24E]" /> : i === cur ? <Loader2 className="w-5 h-5 animate-spin text-[#C6F24E]" /> : <span className="w-5 h-5 rounded-full border border-slate-600" />}
            <span className={i <= cur ? 'text-white' : 'text-text-muted'}>{s.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Report({ audit, tab, setTab, downloadCsv, error, state }) {
  const g = audit.grades || {}
  const s = audit.strategy || {}
  const [copied, setCopied] = useState(false)
  const share = () => { navigator.clipboard?.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 1800) }
  return (
    <>
      {state === 'error' && <p className={`${card} text-rose-300 mb-6`}>{error}</p>}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
        <div>
          <p className="text-xs tracking-widest uppercase text-[#C6F24E] font-semibold mb-2">Social audit</p>
          <h1 className="text-3xl md:text-4xl font-bold text-white">{audit.input?.brand}</h1>
          <p className="text-text-secondary text-sm mt-1">{[audit.input?.category, audit.input?.market].filter(Boolean).join(' · ')} · {new Date(audit.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={share} className="border-slate-600 text-white bg-transparent hover:bg-white/5"><Link2 className="w-4 h-4 mr-2" />{copied ? 'Copied' : 'Share link'}</Button>
          {audit.calendar?.length > 0 && <Button onClick={downloadCsv} className="bg-[#C6F24E] text-slate-950 hover:bg-[#d4f76d] font-semibold"><Download className="w-4 h-4 mr-2" />Calendar CSV</Button>}
        </div>
      </div>

      <div className={`${card} flex flex-col md:flex-row gap-6 items-start mb-6`}>
        <div className="text-center md:w-40 shrink-0">
          <div className={`text-7xl font-black ${gradeColor(g.grade)}`}>{g.grade || '–'}</div>
          <div className="text-text-muted text-sm">{g.overall != null ? `${g.overall}/100` : 'Not enough verified data'}</div>
        </div>
        <div className="flex-1">
          <p className="text-white leading-relaxed">{s.verdict}</p>
          <div className="flex flex-wrap gap-4 mt-4 text-sm text-text-secondary">
            <span>{g.presence} channel(s) checked</span>
            {g.followerSum && <span>{fmt(g.followerSum)} followers verified</span>}
            {g.handleConsistency != null && <span>Handle consistency {g.handleConsistency}%</span>}
          </div>
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto mb-6 border-b border-slate-800" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm whitespace-nowrap border-b-2 -mb-px ${tab === t ? 'border-[#C6F24E] text-white' : 'border-transparent text-text-muted hover:text-white'}`}>{t}</button>
        ))}
      </nav>

      {tab === 'Scorecard' && <Scorecard audit={audit} s={s} />}
      {tab === 'Strategy' && <Strategy s={s} />}
      {tab === 'Calendar' && <Calendar rows={audit.calendar || []} downloadCsv={downloadCsv} />}
      {tab === 'Ideas' && <Ideas s={s} />}
      {tab === 'Creators' && <Creators s={s} />}
      {tab === 'Implementation' && <Implementation s={s} />}

      <LeadBox brand={audit.input?.brand} />
      <p className="text-xs text-text-muted mt-6">Grades use only the numbers shown on the Scorecard and their source. Strategy and ideas are AI-generated from those numbers; check facts, prices and claims before you publish.</p>
    </>
  )
}

const H = ({ children }) => <h3 className="text-lg font-semibold text-white mb-3">{children}</h3>
const List = ({ items }) => <ul className="list-disc pl-5 space-y-1 text-text-secondary">{(items || []).map((x, i) => <li key={i}>{x}</li>)}</ul>

function Scorecard({ audit, s }) {
  const grades = audit.grades?.channels || []
  return (
    <div className="space-y-4">
      {audit.channels.map((ch) => {
        const gr = grades.find((x) => x.platform === ch.platform) || {}
        const f = (s.channel_findings || []).find((x) => x.platform?.toLowerCase() === ch.platform)
        return (
          <div key={ch.platform} className={card}>
            <div className="flex items-start justify-between gap-4 mb-3">
              <div>
                <h3 className="text-lg font-semibold text-white capitalize">{ch.platform}</h3>
                <a href={ch.url} target="_blank" rel="noopener noreferrer nofollow" className="text-sm text-[#C6F24E] hover:underline break-all">{ch.url}</a>
                <p className="text-xs text-text-muted mt-1">{SOURCE_LABEL[ch.source] || ch.source}{ch.note ? ` · ${ch.note}` : ''} · {gr.coverage}</p>
              </div>
              <div className="text-right"><div className={`text-4xl font-black ${gradeColor(gr.grade)}`}>{gr.grade || '–'}</div><div className="text-xs text-text-muted">{gr.score != null ? `${gr.score}/100` : 'not graded'}</div></div>
            </div>
            <div className="grid sm:grid-cols-4 gap-3 text-sm mb-4">
              <Stat label="Followers" v={fmt(ch.followers)} />
              <Stat label="Posts, last 30 days" v={fmt(ch.posts30d)} />
              <Stat label="Median views" v={fmt(ch.medianViews)} />
              <Stat label="Last post" v={ch.lastPostDaysAgo == null ? '—' : `${ch.lastPostDaysAgo}d ago`} />
            </div>
            <ul className="space-y-1.5 text-sm">
              {(gr.dims || []).map((d) => (
                <li key={d.key} className="flex justify-between gap-4"><span className="text-text-secondary">{d.label} <span className="text-text-muted">· {d.detail}</span></span><span className="text-white shrink-0">{d.score == null ? 'not verified' : d.score}</span></li>
              ))}
            </ul>
            {f && (
              <div className="grid md:grid-cols-3 gap-4 mt-4 text-sm">
                <div><p className="text-white font-medium mb-1">Working</p><List items={f.working} /></div>
                <div><p className="text-white font-medium mb-1">Not working</p><List items={f.not_working} /></div>
                <div><p className="text-white font-medium mb-1">Fix first</p><p className="text-text-secondary">{f.fix_first}</p></div>
              </div>
            )}
          </div>
        )
      })}
      {(s.own_examples || []).length > 0 && (
        <div className={card}><H>Lessons from your own posts</H>
          <ul className="space-y-3 text-sm">{s.own_examples.map((e, i) => (
            <li key={i}><a href={e.url} target="_blank" rel="noopener noreferrer nofollow" className="text-[#C6F24E] hover:underline break-all">{e.url}</a><p className="text-text-secondary">{e.what_worked_or_not}</p><p className="text-white">Next: {e.do_next}</p></li>
          ))}</ul>
        </div>
      )}
      {(s.quick_wins || []).length > 0 && (
        <div className={card}><H>Quick wins this week</H>
          <ol className="space-y-2 text-sm list-decimal pl-5">{s.quick_wins.map((q, i) => <li key={i} className="text-text-secondary"><span className="text-white">{q.action}</span> — {q.why} <span className="text-text-muted">({q.time})</span></li>)}</ol>
        </div>
      )}
    </div>
  )
}
const Stat = ({ label, v }) => <div className="rounded-lg bg-slate-950/50 p-3"><div className="text-text-muted text-xs">{label}</div><div className="text-white font-semibold">{v}</div></div>

function Strategy({ s }) {
  return (
    <div className="space-y-4">
      {s.positioning && <div className={card}><H>Positioning</H><p className="text-white">{s.positioning.statement}</p><p className="text-[#C6F24E] mt-2">Bio line: {s.positioning.line}</p><List items={s.positioning.proof_points} /></div>}
      <div className={card}><H>Audiences</H><div className="grid md:grid-cols-2 gap-3">{(s.audiences || []).map((a, i) => <div key={i} className="rounded-lg bg-slate-950/50 p-3 text-sm"><p className="text-white font-medium">{a.name}</p><p className="text-text-secondary">Needs: {a.need}</p><p className="text-text-secondary">Say: {a.message}</p><p className="text-text-muted">Where: {a.where}</p></div>)}</div></div>
      <div className={card}><H>Content pillars</H><div className="space-y-2 text-sm">{(s.pillars || []).map((p, i) => <div key={i} className="flex gap-3"><span className="text-[#C6F24E] font-bold w-12 shrink-0">{p.share_pct}%</span><div><p className="text-white">{p.name}</p><p className="text-text-secondary">{p.why}</p><p className="text-text-muted">e.g. {p.example_post}</p></div></div>)}</div></div>
      <div className={card}><H>Role of each channel</H><ul className="text-sm space-y-1">{(s.channel_roles || []).map((r, i) => <li key={i} className="text-text-secondary"><span className="text-white capitalize">{r.platform}</span> — {r.role} <span className="text-text-muted">({r.cadence})</span></li>)}</ul></div>
      <div className={card}><H>90-day plan</H><div className="grid md:grid-cols-3 gap-3">{(s.plan_90_days || []).map((m, i) => <div key={i} className="rounded-lg bg-slate-950/50 p-3 text-sm"><p className="text-white font-medium">{m.month}: {m.focus}</p><List items={m.actions} /></div>)}</div></div>
      <div className={card}><H>Campaigns</H><div className="grid md:grid-cols-2 gap-3">{(s.campaigns || []).map((c, i) => <div key={i} className="rounded-lg bg-slate-950/50 p-3 text-sm"><p className="text-white font-medium">{c.name}</p><p className="text-text-secondary">{c.mechanic}</p><p className="text-text-secondary">First post: {c.example}</p><p className="text-text-muted">Goal: {c.goal} · {c.budget_note}</p></div>)}</div></div>
      <div className={card}><H>KPIs</H><table className="w-full text-sm"><thead><tr className="text-text-muted text-left"><th className="py-1">Metric</th><th>Baseline</th><th>Target</th><th>How to measure</th></tr></thead><tbody>{(s.kpis || []).map((k, i) => <tr key={i} className="border-t border-slate-800 text-text-secondary"><td className="py-2 text-white">{k.metric}</td><td>{k.baseline}</td><td>{k.target}</td><td>{k.how_to_measure}</td></tr>)}</tbody></table></div>
      {(s.watch_outs || []).length > 0 && <div className={card}><H>Watch-outs</H><List items={s.watch_outs} /></div>}
    </div>
  )
}

function Calendar({ rows, downloadCsv }) {
  if (!rows.length) return <p className="text-text-secondary">The calendar is still being written.</p>
  return (
    <div className={card}>
      <div className="flex items-center justify-between mb-3"><H>30-day content calendar</H><Button onClick={downloadCsv} variant="outline" className="border-slate-600 text-white bg-transparent hover:bg-white/5"><Download className="w-4 h-4 mr-2" />CSV</Button></div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[860px]">
          <thead><tr className="text-text-muted text-left"><th className="py-2 pr-3">Date</th><th className="pr-3">Channel</th><th className="pr-3">Format</th><th className="pr-3">Pillar</th><th className="pr-3">Idea & hook</th><th>Caption & CTA</th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-800 align-top">
              <td className="py-2 pr-3 text-white whitespace-nowrap">{r.date}</td>
              <td className="pr-3 text-text-secondary capitalize">{r.platform}</td>
              <td className="pr-3 text-text-secondary">{r.format}</td>
              <td className="pr-3 text-text-secondary">{r.pillar}</td>
              <td className="pr-3"><p className="text-white">{r.idea}</p><p className="text-[#C6F24E]/90">“{r.hook}”</p></td>
              <td className="text-text-secondary"><p>{r.caption}</p><p className="text-text-muted">{r.cta} · {r.hashtags}</p></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}

function Ideas({ s }) {
  return (
    <div className="space-y-4">
      <div className={card}><H>Reel ideas</H><div className="grid md:grid-cols-2 gap-3">{(s.reel_ideas || []).map((r, i) => <div key={i} className="rounded-lg bg-slate-950/50 p-3 text-sm"><p className="text-white font-medium">{i + 1}. {r.title}</p><p className="text-[#C6F24E]/90">Hook: “{r.hook}”</p><p className="text-text-secondary">Shots: {r.shots}</p><p className="text-text-muted">{r.pillar}</p></div>)}</div></div>
      <div className={card}><H>Story ideas</H><ul className="text-sm space-y-1">{(s.story_ideas || []).map((r, i) => <li key={i} className="text-text-secondary"><span className="text-white">{r.day}:</span> {r.idea} <span className="text-text-muted">({r.sticker})</span></li>)}</ul></div>
      <div className={card}><H>Carousel ideas</H><div className="grid md:grid-cols-2 gap-3">{(s.carousel_ideas || []).map((c, i) => <div key={i} className="rounded-lg bg-slate-950/50 p-3 text-sm"><p className="text-white font-medium">{c.title}</p><ol className="list-decimal pl-5 text-text-secondary">{(c.slides || []).map((x, j) => <li key={j}>{x}</li>)}</ol></div>)}</div></div>
    </div>
  )
}

function Creators({ s }) {
  const c = s.creator_plan || {}
  return (
    <div className="space-y-4">
      <div className={card}><H>Creator tiers</H><table className="w-full text-sm"><thead><tr className="text-text-muted text-left"><th className="py-1">Tier</th><th>Followers</th><th>Offer</th><th>Ask</th></tr></thead><tbody>{(c.tiers || []).map((t, i) => <tr key={i} className="border-t border-slate-800 text-text-secondary"><td className="py-2 text-white">{t.tier}</td><td>{t.followers}</td><td>{t.offer}</td><td>{t.ask}</td></tr>)}</tbody></table></div>
      <div className={card}><H>How to find the right creators</H><List items={c.how_to_find} /></div>
      {c.dm_template && <div className={card}><H>DM template</H><p className="text-text-secondary whitespace-pre-line text-sm">{c.dm_template}</p></div>}
    </div>
  )
}

function Implementation({ s }) {
  return (
    <div className={card}>
      <H>How to roll this out</H>
      <ol className="space-y-3 text-sm">{(s.implementation || []).map((x, i) => (
        <li key={i} className="flex gap-3"><span className="text-[#C6F24E] font-bold w-6 shrink-0">{i + 1}</span><div><p className="text-white">{x.step}</p><p className="text-text-muted">{x.owner} · {x.tool} · {x.when}</p></div></li>
      ))}</ol>
    </div>
  )
}

function LeadBox({ brand }) {
  const [f, setF] = useState({ name: '', email: '', phone: '', website: '' })
  const [st, setSt] = useState('idle')
  const [err, setErr] = useState('')
  async function send(e) {
    e.preventDefault(); setSt('sending'); setErr('')
    try {
      const res = await fetch('/api/card-leads', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, company: brand, note: `Social audit: ${typeof window !== 'undefined' ? window.location.href : ''}`, source: 'social-audit' }) })
      const d = await res.json()
      if (!res.ok || !d.ok) throw new Error(d.error || 'Could not send')
      setSt('done'); trackEvent('social_audit_lead', { content_name: brand })
    } catch (e2) { setSt('idle'); setErr(e2.message) }
  }
  return (
    <div className={`${card} mt-8 border-[#C6F24E]/30`}>
      <h3 className="text-xl font-bold text-white mb-1">Want this run for you?</h3>
      <p className="text-text-secondary text-sm mb-4">FluoDigital's team can shoot, post, manage creators and run the ads for this plan. Leave your details and we'll send a quote.</p>
      {st === 'done' ? <p className="text-[#C6F24E] flex items-center gap-2"><Check className="w-4 h-4" />Thanks — we'll be in touch within one working day.</p> : (
        <form onSubmit={send} className="grid md:grid-cols-4 gap-3">
          <input required className={inputCls} placeholder="Your name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className={inputCls} placeholder="Email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <input className={inputCls} placeholder="WhatsApp / phone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <input tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} />
          <Button type="submit" disabled={st === 'sending'} className="bg-[#C6F24E] text-slate-950 hover:bg-[#d4f76d] font-semibold">{st === 'sending' ? 'Sending…' : 'Get a quote'}</Button>
          {err && <p className="text-rose-300 text-sm md:col-span-4">{err}</p>}
        </form>
      )}
    </div>
  )
}
