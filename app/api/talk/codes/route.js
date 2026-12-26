import { getDb } from '../../../../lib/mongo'
import {
  CODES, CODE_RE, ensureIndexes, normCode, randomCode, newReportKey, clip, cleanMediaUrl, cleanPhone, isAdmin, playableVideo,
  r2Configured, whatsappConfigured, BUILTIN_CODES,
  cleanContact, cleanSocials, cleanSheetUrl, masterSheetConfigured, cleanWebUrl, SOCIALS, withBuiltinDefaults,
  cleanQuestions, cleanEmail, ASK_MODES, cleanMenuText, menuProblem,
} from '../../../../lib/talk'

// Copyright (c) 2026 WorkflowStacks. All rights reserved. See LICENSE.

// Admin API for Talking Codes (the QR codes behind Print That Talks).
// GET lists every code; POST creates or updates one, or creates a batch of
// personal-greeting codes. Codes are never deleted (scan history stays);
// set active:false to switch one off. Only MongoDB here, no outbound fetch.
export const dynamic = 'force-dynamic'

function cleanCta(cta) {
  const label = clip(cta?.label, 40)
  const raw = clip(cta?.url, 600)
  if (!label || !raw) return null
  try {
    const u = new URL(raw)
    if (!['https:', 'tel:', 'mailto:'].includes(u.protocol)) return null
    return { label, url: u.toString() }
  } catch {
    return null
  }
}

// The fields an admin may set, cleaned. Missing fields are left unchanged.
function fieldsFrom(body) {
  const f = {}
  if ('name' in body) f.name = clip(body.name, 80)
  if ('client' in body) f.client = clip(body.client, 80)
  if ('title' in body) f.title = clip(body.title, 100)
  if ('greeting' in body) f.greeting = clip(body.greeting, 40)
  if ('poster' in body) f.poster = cleanMediaUrl(body.poster)
  if ('videos' in body) f.videos = { en: cleanMediaUrl(body.videos?.en), ar: cleanMediaUrl(body.videos?.ar) }
  if ('cta' in body) f.cta = cleanCta(body.cta)
  if ('alertPhone' in body) f.alertPhone = cleanPhone(body.alertPhone)
  if ('alertMinutes' in body) f.alertMinutes = Math.min(1440, Math.max(1, Number(body.alertMinutes) || 10))
  if ('active' in body) f.active = Boolean(body.active)
  // CRM buttons under the video, the details form and the client's own sheet.
  if ('contact' in body) f.contact = cleanContact(body.contact)
  if ('whatsapp' in body) f.whatsapp = cleanPhone(body.whatsapp)
  if ('waText' in body) f.waText = clip(body.waText, 200)
  if ('socials' in body) f.socials = cleanSocials(body.socials)
  if ('leadForm' in body) f.leadForm = Boolean(body.leadForm)
  if ('sheetUrl' in body) f.sheetUrl = cleanSheetUrl(body.sheetUrl)
  // Voice reply button, and the video a returning visitor sees.
  if ('voiceReply' in body) f.voiceReply = Boolean(body.voiceReply)
  if ('returnVideos' in body) f.returnVideos = { en: cleanMediaUrl(body.returnVideos?.en), ar: cleanMediaUrl(body.returnVideos?.ar) }
  // Ask the Card: tappable questions with a text answer and/or a clip.
  if ('questions' in body) f.questions = cleanQuestions(body.questions)
  // Getting the visitor's details: when to ask, and where to email them.
  if ('askDetails' in body) f.askDetails = ASK_MODES.includes(body.askDetails) ? body.askDetails : 'save'
  if ('notifyEmail' in body) f.notifyEmail = cleanEmail(body.notifyEmail)
  // Talking menu: the dishes as typed (one line each, lib/talk.js:
  // parseMenu), the currency for prices, and a short note under the title.
  if ('menu' in body) f.menu = { en: cleanMenuText(body.menu?.en), ar: cleanMenuText(body.menu?.ar) }
  if ('currency' in body) f.currency = clip(body.currency, 6).toUpperCase()
  if ('note' in body) f.note = clip(body.note, 240)
  // Hologram mode: glow styling and the camera view (app/t/[code]/route.js).
  if ('hologram' in body) f.hologram = Boolean(body.hologram)
  return f
}

export async function GET(request) {
  if (!isAdmin(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const db = await getDb()
  // Saved built-in codes show the built-in values they never overrode, the
  // same values the player uses (findCard), so the edit form matches.
  const codes = (await db.collection(CODES).find({}, { projection: { _id: 0 } }).sort({ updatedAt: -1 }).limit(2000).toArray()).map(withBuiltinDefaults)
  // Built-in demo cards not yet saved in the database, so the admin sees them.
  for (const b of Object.values(BUILTIN_CODES)) if (!codes.some((c) => c.code === b.code)) codes.push({ ...b, scans: null })
  return Response.json({ codes, r2: r2Configured(), whatsapp: whatsappConfigured(), sheet: masterSheetConfigured() }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request) {
  if (!isAdmin(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const body = await request.json().catch(() => ({}))
  const db = await getDb()
  await ensureIndexes(db)
  const coll = db.collection(CODES)
  const now = new Date()
  const fields = fieldsFrom(body)
  // A link that doesn't clean is refused, not silently dropped, so the admin
  // knows why a button is missing.
  if (body.contact?.website && !cleanWebUrl(body.contact.website)) {
    return Response.json({ ok: false, error: 'The website must be a web address, e.g. https://example.com' }, { status: 400 })
  }
  for (const [k, p] of Object.entries(SOCIALS)) {
    if (body.socials?.[k] && !fields.socials?.[k]) {
      return Response.json({ ok: false, error: `The ${p.label} link must be a profile on ${p.hosts[0]}${p.base ? ' or an @handle' : ''}.` }, { status: 400 })
    }
  }
  if (body.notifyEmail && !fields.notifyEmail) {
    return Response.json({ ok: false, error: 'The email for new contacts doesn\'t look right.' }, { status: 400 })
  }
  for (const [k, label] of [['en', 'English menu'], ['ar', 'Arabic menu']]) {
    const problem = menuProblem(body.menu?.[k], label)
    if (problem) return Response.json({ ok: false, error: problem }, { status: 400 })
  }
  if (body.sheetUrl && !fields.sheetUrl) {
    return Response.json({ ok: false, error: 'The Google Sheet link must be the Apps Script web app URL (https://script.google.com/macros/s/…/exec).' }, { status: 400 })
  }
  const clips = (Array.isArray(body.questions) ? body.questions.slice(0, 20) : []).flatMap((x, i) => [[`question ${i + 1} English`, x?.video?.en], [`question ${i + 1} Arabic`, x?.video?.ar]])
  for (const [lang, raw] of [['English', body.videos?.en], ['Arabic', body.videos?.ar], ['English welcome-back', body.returnVideos?.en], ['Arabic welcome-back', body.returnVideos?.ar], ...clips]) {
    if (raw && (!cleanMediaUrl(raw) || !playableVideo(cleanMediaUrl(raw)))) {
      return Response.json({ ok: false, error: `The ${lang} video must be a direct video file (a link ending in .mp4). YouTube, Google Drive, Instagram and web page links won't play on the card.` }, { status: 400 })
    }
  }

  // Batch: one code per name, each with its own greeting ("Hi Ahmed 👋").
  if (Array.isArray(body.greetings)) {
    const names = body.greetings.map((n) => clip(n, 40)).filter(Boolean).slice(0, 500)
    if (!names.length) return Response.json({ ok: false, error: 'Add at least one name' }, { status: 400 })
    if (!fields.videos?.en && !fields.videos?.ar) return Response.json({ ok: false, error: 'Add a video first' }, { status: 400 })
    const docs = names.map((greeting) => ({
      active: true, scans: 0, ...fields, greeting,
      code: randomCode(body.prefix), reportKey: newReportKey(), createdAt: now, updatedAt: now,
    }))
    await coll.insertMany(docs)
    return Response.json({ ok: true, codes: docs.map(({ _id, ...d }) => d) })
  }

  let code = normCode(body.code)
  if (code && !CODE_RE.test(code)) {
    return Response.json({ ok: false, error: 'Codes use A–Z, 0–9 and dashes, 2–24 characters' }, { status: 400 })
  }
  const existing = code ? await coll.findOne({ code }) : null

  if (existing) {
    await coll.updateOne({ code }, { $set: { ...fields, updatedAt: now } })
  } else {
    if (!fields.videos?.en && !fields.videos?.ar) return Response.json({ ok: false, error: 'Add a video link or upload one' }, { status: 400 })
    if (!code) code = randomCode(body.prefix)
    await coll.insertOne({
      active: true, scans: 0, ...fields,
      code, reportKey: newReportKey(), createdAt: now, updatedAt: now,
    })
  }
  const saved = await coll.findOne({ code }, { projection: { _id: 0 } })
  return Response.json({ ok: true, code: saved })
}
