import { getDb } from '../../../../lib/mongo'
import { SCANS, EVENTS, LEADS, CODE_RE, normCode, isAdmin, sameKey, findCard, TAP_ACTIONS, EVENT_LABELS, LEAD_KIND_LABELS } from '../../../../lib/talk'

// Scan report for a Talking Code: scans, button taps, video plays and the
// details visitors chose to send (leads).
//   Admin (x-admin-secret header): any code, or all codes when none is given.
//   Client: ?code=<CODE>&key=<reportKey> for that one code only, so a client
//   can bookmark their own report without the admin secret.
// ?days=7|30|90 (default 30). ?format=csv returns a spreadsheet:
// &type=scans (default), taps (taps and plays) or leads.
// Only MongoDB here, no outbound fetch.
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store' }

function count(rows, key, limit = 20) {
  const m = new Map()
  for (const r of rows) {
    const k = r[key] || 'Unknown'
    m.set(k, (m.get(k) || 0) + 1)
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([label, n]) => ({ label, n }))
}

function dayKey(d) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dubai' }).format(d) // YYYY-MM-DD, Dubai days
}

export async function GET(request) {
  const url = new URL(request.url)
  const admin = isAdmin(request)
  const code = normCode(url.searchParams.get('code'))
  const days = [7, 30, 90, 365].includes(Number(url.searchParams.get('days'))) ? Number(url.searchParams.get('days')) : 30
  if (code && !CODE_RE.test(code)) return Response.json({ error: 'Unknown code' }, { status: 404 })

  const db = await getDb()
  // Check access before saying whether a code exists.
  let card = code ? await findCard(db, code) : null
  if (!admin && !(card && card.reportKey && sameKey(url.searchParams.get('key'), card.reportKey))) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  if (code && !card) return Response.json({ error: `There is no card with the code ${code} yet. Create it in the admin page.` }, { status: 404 })

  const since = new Date(Date.now() - days * 86_400_000)
  const filter = { at: { $gte: since }, ...(code ? { code } : {}) }
  const find = (coll, limit) => db.collection(coll).find(filter, { projection: { _id: 0 } }).sort({ at: -1 }).limit(limit).toArray()
  const [scans, events, leads] = await Promise.all([find(SCANS, 50_000), find(EVENTS, 100_000), find(LEADS, 5_000)])

  if (url.searchParams.get('format') === 'csv') {
    const type = url.searchParams.get('type')
    const [rows, cols, name] = type === 'leads'
      ? [leads.map((l) => ({ ...l, how: LEAD_KIND_LABELS[l.kind] || LEAD_KIND_LABELS.form })), ['at', 'code', 'how', 'name', 'phone', 'email', 'message', 'city', 'country', 'device', 'lang', 'src'], 'leads']
      : type === 'taps'
        ? [events.map((e) => ({ ...e, event: EVENT_LABELS[e.action] || e.action })), ['at', 'code', 'event', 'city', 'region', 'country', 'device', 'lang', 'src'], 'taps']
        : [scans, ['at', 'code', 'city', 'region', 'country', 'device', 'lang', 'src', 'visit'], 'scans']
    const cell = (v) => {
      let s = v instanceof Date ? v.toISOString() : String(v ?? '')
      if (/^[=+\-@]/.test(s)) s = "'" + s
      return '"' + s.replace(/"/g, '""') + '"'
    }
    const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n')
    return new Response(csv, { headers: { ...NO_STORE, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}-${code || 'all'}.csv"` } })
  }

  // Scans per Dubai day, every day in the window (zeros included).
  const perDay = new Map()
  for (let i = days - 1; i >= 0; i--) perDay.set(dayKey(new Date(Date.now() - i * 86_400_000)), 0)
  for (const r of scans) {
    const k = dayKey(r.at)
    if (perDay.has(k)) perDay.set(k, perDay.get(k) + 1)
  }
  const unique = new Set(scans.map((r) => `${dayKey(r.at)}|${r.vid}`)).size
  const taps = events.filter((e) => TAP_ACTIONS.includes(e.action))
  const label = (rows) => rows.map((r) => ({ ...r, label: EVENT_LABELS[r.label] || r.label }))

  const out = {
    days,
    total: scans.length,
    unique,
    // Scans from a phone that had scanned this card before (welcome-back cookie).
    returning: scans.filter((s) => s.visit > 1).length,
    allTime: code && !card.builtin ? (card.scans || 0) : undefined,
    byDay: [...perDay.entries()].map(([day, n]) => ({ day, n })),
    byCity: count(scans, 'city'),
    byCountry: count(scans, 'country'),
    byDevice: count(scans, 'device'),
    byLang: count(scans, 'lang'),
    bySource: count(scans, 'src'),
    recent: scans.slice(0, 25).map(({ vid, ...r }) => r),
    // CRM: how many pressed play, watched to the end and tapped a button
    // (people = the same anonymous daily visitor id as `unique`), and leads.
    plays: events.filter((e) => e.action === 'play').length,
    watched: events.filter((e) => e.action === 'watched').length,
    taps: taps.length,
    tappers: new Set(taps.map((e) => `${dayKey(e.at)}|${e.vid}`)).size,
    byTap: label(count(taps, 'action')),
    leads: leads.length,
    recentLeads: leads.slice(0, 50).map(({ vid, region, consent, action, ...l }) => l),
  }
  if (code) {
    out.card = { code: card.code, name: card.name, client: card.client, title: card.title, active: card.active, createdAt: card.createdAt }
  } else {
    out.byCode = count(scans, 'code', 200)
  }
  return Response.json(out, { headers: NO_STORE })
}
