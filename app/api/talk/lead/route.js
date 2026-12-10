import { getDb } from '../../../../lib/mongo'
import { rateLimit } from '../../../../lib/rate-limit'
import {
  CODES, LEADS, CODE_RE, EMAIL_RE, normCode, clip, findCard, eventRow,
  wantsSheet, sendToSheets, afterResponse, LEAD_KINDS, LEAD_KIND_LABELS, sendLeadEmail,
} from '../../../../lib/talk'

// Copyright (c) 2026 WorkflowStacks. All rights reserved. See LICENSE.

// "Leave your details" on a Talking Code player (/t/<CODE>, cards with
// leadForm on). Only what the visitor types and agrees to send is stored:
// `talk_leads` in MongoDB, and a copy to the Google Sheet after the response.
// Errors come back as short codes the player turns into EN/AR text.
// `kind` says where the details came from: 'form' (call-back form), 'swap'
// (asked when they tapped Save contact) or 'scan' (asked before the video).
// If the card has a notifyEmail, its owner is emailed the lead, with the
// visitor's contact card attached, after the response.
// force-dynamic, so the sheet fetch never touches Next's fetch cache.
export const dynamic = 'force-dynamic'

const fail = (error, status = 400) => Response.json({ ok: false, error }, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(request) {
  const rl = rateLimit(request, 5, 60_000, 'talk-lead'); if (rl) return rl
  const body = await request.json().catch(() => ({}))
  // Honeypot: people never see this field; bots fill it.
  if (clip(body.website, 200)) return Response.json({ ok: true })

  const code = normCode(body.code)
  if (!CODE_RE.test(code)) return fail('fail', 404)
  const name = clip(body.name, 80)
  const phone = clip(body.phone, 30)
  const email = clip(body.email, 120).toLowerCase()
  const message = clip(body.message, 500)
  const kind = LEAD_KINDS.includes(body.kind) ? body.kind : 'form'
  if (!name) return fail('name')
  if (!phone && !email) return fail('contact')
  if (email && !EMAIL_RE.test(email)) return fail('email')
  if (phone && !/^[+()\d\s.-]{6,30}$/.test(phone)) return fail('phone')
  if (body.consent !== true) return fail('consent')

  const db = await getDb()
  const card = await findCard(db, code, { _id: 0 })
  if (!card || card.active === false || !card.leadForm) return fail('fail', 404)
  if (body.preview === true) return Response.json({ ok: true, preview: true })

  const row = { ...eventRow(request, { code, action: 'lead', lang: body.l, src: body.src }), name, phone, email, message, kind, consent: true }
  await db.collection(LEADS).insertOne({ ...row })
  if (!card.builtin) await db.collection(CODES).updateOne({ code }, { $inc: { leads: 1 } })
  // The sheet's Leads tab has fixed columns, so the kind goes in Message.
  const sheetMessage = kind === 'form' ? message : `[${LEAD_KIND_LABELS[kind]}] ${message}`.trim()
  if (wantsSheet(card)) await afterResponse(() => sendToSheets(card, { type: 'lead', ...row, message: sheetMessage }))
  if (card.notifyEmail) await afterResponse(() => sendLeadEmail(card, row))
  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
}
