import { getDb } from '../../../../../lib/mongo'
import { rateLimit } from '../../../../../lib/rate-limit'
import {
  CODES, EVENTS, CODE_RE, normCode, isBot, findCard,
  TAP_ACTIONS, VIDEO_ACTIONS, actionTarget, vcardOf, eventRow,
  wantsSheet, sendToSheets, afterResponse, readVisit, visitCookie, todayKey,
} from '../../../../../lib/talk'

// Counts a tap on a player button, then opens it.
//   GET  /t/<CODE>/go/<action>  save → the contact as a vCard file;
//        whatsapp, website, cta, instagram, linkedin… → redirect to the link
//        saved on the card (never one from the URL, so no open redirect);
//        order?items=… → WhatsApp with the dishes typed in, built from the
//        card's own menu (lib/talk.js: orderHref).
//   POST /t/<CODE>/go/play|watched  beacons from the player; 204.
// ?preview=1 opens without counting. Taps are anonymous, like scans.
// The Google Sheet copy is sent after the response. force-dynamic, so the
// sheet fetch never touches Next's fetch cache.
export const dynamic = 'force-dynamic'

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }

async function record(db, request, card, code, action) {
  const url = new URL(request.url)
  if (url.searchParams.get('preview') === '1' || isBot(request.headers.get('user-agent') || '')) return
  const row = eventRow(request, { code, action, lang: url.searchParams.get('l'), src: url.searchParams.get('src') })
  await db.collection(EVENTS).insertOne({ ...row })
  if (!card.builtin && TAP_ACTIONS.includes(action)) await db.collection(CODES).updateOne({ code }, { $inc: { taps: 1 } })
  if (wantsSheet(card)) await afterResponse(() => sendToSheets(card, { type: 'event', ...row }))
}

async function cardFor(params) {
  const code = normCode(params.code)
  if (!CODE_RE.test(code)) return {}
  const db = await getDb()
  const card = await findCard(db, code, { _id: 0 })
  if (!card || card.active === false) return { code }
  return { db, card, code }
}

export async function GET(request, { params }) {
  const action = String(params.action || '').toLowerCase()
  const { db, card, code } = await cardFor(params)
  const back = code ? `/t/${encodeURIComponent(code)}` : '/print-that-talks'
  if (!card || !TAP_ACTIONS.includes(action)) return Response.redirect(new URL(back, request.url), 302)

  if (action === 'save') {
    const vcf = vcardOf(card)
    if (!vcf) return Response.redirect(new URL(back, request.url), 302)
    const rl = rateLimit(request, 30, 60_000, 'talk-go')
    if (!rl) await record(db, request, card, code, action)
    const file = (card.contact?.name || card.contact?.company || code).replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || code
    return new Response(vcf, {
      headers: { ...NO_STORE, 'Content-Type': 'text/vcard; charset=utf-8', 'Content-Disposition': `inline; filename="${file}.vcf"` },
    })
  }

  const lang = new URL(request.url).searchParams.get('l')
  const target = actionTarget(card, action, lang, new URL(request.url))
  if (!target) return Response.redirect(new URL(back, request.url), 302)
  const rl = rateLimit(request, 30, 60_000, 'talk-go')
  if (!rl) await record(db, request, card, code, action)
  const headers = { ...NO_STORE, Location: target }
  // A voice reply is remembered on the visitor's phone (same redirect, no
  // extra request), so their next scan offers "Continue chat".
  if (action === 'reply' && new URL(request.url).searchParams.get('preview') !== '1') {
    const v = readVisit(request, code)
    headers['Set-Cookie'] = visitCookie(code, { visits: v.visits || 1, first: v.first || todayKey(), replied: true })
  }
  return new Response(null, { status: 302, headers })
}

export async function POST(request, { params }) {
  const action = String(params.action || '').toLowerCase()
  if (!VIDEO_ACTIONS.includes(action)) return new Response(null, { status: 404, headers: NO_STORE })
  const rl = rateLimit(request, 30, 60_000, 'talk-go'); if (rl) return rl
  const { db, card, code } = await cardFor(params)
  if (card) await record(db, request, card, code, action)
  return new Response(null, { status: 204, headers: NO_STORE })
}
