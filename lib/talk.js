// Copyright (c) 2026 WorkflowStacks. All rights reserved. See LICENSE.
// Print That Talks, Talking Menus, Talking Codes and Ask the Card are
// WorkflowStacks products, powered by FluoDigital. Not licensed for use
// outside WorkflowStacks.
//
// Talking Codes: the platform behind Print That Talks and Talking Menus.
//
// Every printed QR points at workflowstacks.com/t/<CODE>, never at a video
// file. The code is a record in the `talk_codes` collection that says which
// video plays now, so the video can be swapped without reprinting. Each scan
// is logged in `talk_scans` (city and device only, no IP) for the scan report,
// and can trigger a WhatsApp alert to the card's owner.
//
// CRM: the player can show Save contact, WhatsApp, Website and social buttons
// and a "leave your details" form. Taps and video plays go to `talk_events`
// (anonymous, like scans); details a visitor chooses to send go to
// `talk_leads`. Everything can also be copied to a Google Sheet (see the
// Google Sheet section at the end of this file).
//
// Shared by app/t/[code]/route.js and the admin routes under app/api/talk/.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { sendEmail } from './email'

export const CODES = 'talk_codes'
export const SCANS = 'talk_scans'
export const EVENTS = 'talk_events'
export const LEADS = 'talk_leads'

// Codes are short, uppercase and unambiguous on print (no 0/O, 1/I/L).
export const CODE_RE = /^[A-Z0-9][A-Z0-9-]{1,23}$/
const SAFE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function normCode(v) {
  return String(v || '').trim().toUpperCase()
}

export function randomCode(prefix = '') {
  const bytes = randomBytes(6)
  let s = ''
  for (const b of bytes) s += SAFE[b % SAFE.length]
  const p = normCode(prefix).replace(/[^A-Z0-9]/g, '').slice(0, 8)
  return p ? `${p}-${s}` : s
}

export function newReportKey() {
  return randomBytes(16).toString('hex')
}

// Indexes, created once per server instance: unique codes, and scans by code
// and time for the report.
let indexed = false
export async function ensureIndexes(db) {
  if (indexed) return
  await db.collection(CODES).createIndex({ code: 1 }, { unique: true })
  await db.collection(SCANS).createIndex({ code: 1, at: -1 })
  await db.collection(EVENTS).createIndex({ code: 1, at: -1 })
  await db.collection(LEADS).createIndex({ code: 1, at: -1 })
  indexed = true
}

// Built-in demo cards: they play even before anyone creates them in the
// admin page, so a printed demo QR works from day one. A code saved in the
// database always wins (including one switched off), so the admin can take
// a demo over at any time. Scans of built-in cards are logged like any other.
export const BUILTIN_CODES = {
  AST01: {
    code: 'AST01',
    name: 'AST Digital Print Center',
    client: 'AST',
    title: 'A message from AST',
    videos: { en: '/sites/founder-avatar-studio/use-cases/ast-digital-print-center-9x16.mp4', ar: '' },
    poster: '/sites/founder-avatar-studio/use-cases/ast-digital-print-center-9x16.jpg',
    // Same buttons as FLUO01. Phone, WhatsApp, email and Instagram are the
    // ones linked on astuae.com (header, footer and WhatsApp button, read
    // 2026-12-07); LinkedIn is Raja Sekar's profile, as the owner asked, not
    // the company page. The Website button replaces the old "Visit astuae.com".
    // Name, title and email as on his visiting card (from the owner,
    // 2026-12-07). Phone: AST's main line from astuae.com.
    contact: {
      name: 'Rajasekar', company: 'AST Digital Print Center', role: 'Business Development Manager',
      phone: '+971555083438', email: 'rajasekar@astuae.com', website: 'https://astuae.com/',
    },
    whatsapp: '971555083438',
    waText: 'Hi AST, I just scanned your Print That Talks card.',
    socials: {
      linkedin: 'https://www.linkedin.com/in/raja-sekar-485397315/',
      instagram: 'https://www.instagram.com/ast_uae/',
    },
    leadForm: true,
    voiceReply: true,
    active: true,
    builtin: true,
  },
  // The CRM demo: FluoDigital's own card with every button and the details
  // form switched on. Contact details are the ones on Rahul's public card
  // (public/sites/rahul/rahul-soni.vcf).
  FLUO01: {
    code: 'FLUO01',
    name: 'FluoDigital',
    client: 'FluoDigital',
    title: 'A message from FluoDigital',
    videos: { en: '/sites/founder-avatar-studio/digital-twin-film.mp4', ar: '' },
    poster: '/sites/founder-avatar-studio/digital-twin-film.jpg',
    contact: {
      name: 'Rahul Soni', company: 'FluoDigital', role: 'Founder & Director',
      phone: '+971522086253', email: 'rahul@fluodigital.com', website: 'https://fluodigital.com/',
    },
    whatsapp: '971522086253',
    waText: 'Hi Rahul, I just scanned your Print That Talks card.',
    // New contacts (swap and call-back form) are emailed here: the email on
    // Rahul's own card (public/sites/rahul/rahul-soni.vcf).
    notifyEmail: 'rahul@fluodigital.com',
    socials: { linkedin: 'https://www.linkedin.com/in/rahulksoni' },
    leadForm: true,
    voiceReply: true,
    // Ask the Card. DRAFT for Rahul's approval: every answer is copied or
    // condensed from the live /print-that-talks page (pricing, "The Twin
    // level, explained" and the FAQ, read 2026-12-07). Text only until the
    // twin records a clip for each; then put the clip's R2 link in `video.en`.
    questions: [
      { q: { en: 'What does it cost?' }, a: { en: 'From AED 499 per video if you already have the video. Studio, AED 999: we make a custom video up to 30 seconds. Twin, AED 3,999: your own digital twin plus 2 videos. Prices exclude 5% VAT, and one video can go on any number of printed pieces.' } },
      { q: { en: 'Do people need an app?' }, a: { en: 'No. They point their phone camera at the QR code and the video opens in the browser.' } },
      { q: { en: 'Can I change the video after printing?' }, a: { en: 'Yes. The QR code points to your video page, not to a fixed file, so the video can be swapped for a new offer or season and nothing needs reprinting.' } },
      { q: { en: 'What is a digital twin?' }, a: { en: 'An AI video presenter built from your own face and voice. We record you once, for 45 minutes, and the twin is approved within 7 days. After that, every new video is made from a script you approve, in English or Arabic.' } },
      { q: { en: 'Can it be in Arabic?' }, a: { en: 'Yes. Any video can have an Arabic version, and with the Twin level your twin speaks both English and Arabic from one approval.' } },
    ],
    active: true,
    builtin: true,
  },
  // Talking menu demo. "Demo Kitchen" is a made-up restaurant and the page
  // says so (`note`): the dishes and prices are examples, not a real menu.
  // Booking, orders and the guest list go to FluoDigital (Rahul's WhatsApp
  // and email, as on FLUO01), so a restaurant trying the demo reaches us. The
  // film is FLUO01's, standing in until a restaurant records its own.
  MENU01: {
    code: 'MENU01',
    name: 'Demo Kitchen (sample)',
    client: 'FluoDigital',
    title: 'Demo Kitchen',
    note: 'Sample menu by Talking Menus. The restaurant, dishes and prices are examples, and the film stands in for your chef\'s video. Bookings, orders and sign-ups go to FluoDigital.',
    videos: { en: '/sites/founder-avatar-studio/digital-twin-film.mp4', ar: '' },
    poster: '/sites/founder-avatar-studio/digital-twin-film.jpg',
    contact: {
      name: 'Rahul Soni', company: 'FluoDigital', role: 'Talking Menus',
      phone: '+971522086253', email: 'rahul@fluodigital.com', website: 'https://workflowstacks.com/talking-menus',
    },
    whatsapp: '971522086253',
    waText: 'Hi, I\'d like to book a table. (Sent from the Demo Kitchen sample menu.)',
    leadForm: true,
    askDetails: 'off',
    notifyEmail: 'rahul@fluodigital.com',
    currency: 'AED',
    menu: {
      en: `# Starters
Hummus with warm bread | Chickpeas, tahini, lemon and olive oil | 28 | veg, popular
Lentil soup | Red lentils, cumin and lemon | 24 | vegan, gf
Halloumi salad | Grilled halloumi, tomato, cucumber and mint | 36 | veg, dairy
Spiced chicken wings | Sumac, garlic and chilli | 38 | spicy, gf
# Mains
Mixed grill | Chicken, lamb kofta and beef, with saffron rice | 78 | chef, popular
Chicken biryani | Basmati rice, saffron and cashews | 54 | spicy, nuts
Grilled sea bream | Whole fish with lemon, herbs and vegetables | 85 | gf
Falafel wrap | Falafel, tahini, pickles and salad | 32 | vegan
# Desserts
Kunafa | Warm cheese pastry, syrup and pistachio | 34 | veg, nuts, dairy, popular
Sticky date cake | Toffee sauce and cream | 30 | veg, dairy, new
# Drinks
Fresh lemon mint | Lemon, mint and ice | 22 | vegan, gf, popular
Karak tea | Spiced milk tea | 10 | veg, dairy
Arabic coffee | Cardamom coffee, served with dates | 15 | vegan, gf`,
      ar: '',
    },
    // Each answer describes what the menu page itself does.
    questions: [
      { q: { en: 'Do you have vegetarian dishes?' }, a: { en: 'Yes. Tap Vegetarian above the menu to see only those dishes.' } },
      { q: { en: 'I have a nut allergy' }, a: { en: 'Tap No nuts to hide dishes that contain nuts, and please tell your server before you order: the tags are a guide, not a guarantee.' } },
      { q: { en: 'Can I order for takeaway?' }, a: { en: 'Tap Add on the dishes you want, then Send order on WhatsApp: the message is typed in for you. In this sample, it goes to FluoDigital.' } },
      { q: { en: 'How do I book a table?' }, a: { en: 'Tap Book a table: WhatsApp opens with the message typed in. In this sample, it goes to FluoDigital.' } },
    ],
    active: true,
    builtin: true,
  },
  // Hologram mode preview (`hologram`). The clip is a drawn stand-in on pure
  // black, not a person; a real card needs its owner filmed against black.
  HOLO01: {
    code: 'HOLO01',
    name: 'Hologram preview (sample)',
    client: 'FluoDigital',
    title: 'Hologram card',
    note: 'Sample hologram card. The figure is a silent placeholder for your own video.',
    videos: { en: '/talk/hologram-standin.mp4', ar: '' },
    poster: '/talk/hologram-standin.jpg',
    hologram: true,
    contact: { name: 'Sample Card', company: 'WorkflowStacks', website: 'https://workflowstacks.com/print-that-talks' },
    questions: [
      { q: { en: 'What is this?' }, a: { en: 'A preview of the hologram card. Your own recorded answers go here.' } },
    ],
    active: true,
    builtin: true,
  },
}

// The brand line on every player. WorkflowStacks owns the product; FluoDigital
// powers it. Change the names here, nowhere else.
export const BRAND = {
  product: 'Print That Talks',
  productUrl: '/print-that-talks',
  owner: 'WorkflowStacks',
  poweredBy: 'FluoDigital',
  poweredByUrl: 'https://fluodigital.com/',
  askFeature: 'Ask the Card',
  // A card with a menu is a Talking Menus page: its own product, on the same
  // platform. productFor() picks the name for a card.
  menuProduct: 'Talking Menus',
  menuProductUrl: '/talking-menus',
}

// True when the card has a menu in either language (a Talking Menus page).
export const hasMenu = (card) => !!(String(card?.menu?.en || '').trim() || String(card?.menu?.ar || '').trim())

// The product a card belongs to, for its brand line, emails and contact card.
export function productFor(card) {
  return hasMenu(card)
    ? { name: BRAND.menuProduct, url: BRAND.menuProductUrl, thing: 'page' }
    : { name: BRAND.product, url: BRAND.productUrl, thing: 'card' }
}

// A saved record for a built-in code keeps the built-in values for any field
// it has never set. So a code created in the admin page before the CRM fields
// existed (e.g. FLUO01 with only a video) still gets the built-in buttons,
// while a field the admin cleared (saved as null or '') stays cleared.
export function withBuiltinDefaults(saved) {
  const b = saved && BUILTIN_CODES[saved.code]
  if (!b) return saved
  const { builtin, ...defaults } = b
  return { ...defaults, ...saved }
}

// The card a code points to: the database record if there is one,
// otherwise a built-in demo card, otherwise null.
export async function findCard(db, code, projection = { _id: 0 }) {
  const saved = await db.collection(CODES).findOne({ code }, { projection })
  if (saved) return withBuiltinDefaults({ ...saved, code })
  return BUILTIN_CODES[code] ? { ...BUILTIN_CODES[code] } : null
}

export const clip = (v, n) => (v == null ? '' : String(v)).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n)

// A video or poster link: https only, or a path on this site (/sites/...).
export function cleanMediaUrl(v) {
  const s = clip(v, 600)
  if (!s) return ''
  if (s.startsWith('/') && !s.startsWith('//')) return s
  try {
    const u = new URL(s)
    return u.protocol === 'https:' ? u.toString() : ''
  } catch {
    return ''
  }
}

// The player uses a plain <video> tag, so a video link must be a direct file.
// YouTube, Drive, Instagram or a web page would save fine and then play
// nothing on the printed card.
const VIDEO_EXT_RE = /\.(mp4|m4v|webm|mov)$/i
export function playableVideo(u) {
  if (!u) return true
  try {
    return VIDEO_EXT_RE.test(new URL(u, 'https://workflowstacks.com').pathname)
  } catch {
    return false
  }
}

// WhatsApp numbers in international form, digits only (e.g. 971522086253).
export function cleanPhone(v) {
  const d = String(v || '').replace(/[^\d]/g, '')
  return d.length >= 8 && d.length <= 15 ? d : ''
}

export function isAdmin(request) {
  const secret = process.env.ADMIN_SECRET || ''
  const given = request.headers.get('x-admin-secret') || ''
  if (!secret || given.length !== secret.length) return false
  return timingSafeEqual(Buffer.from(given), Buffer.from(secret))
}

export function sameKey(a, b) {
  const x = String(a || ''), y = String(b || '')
  if (!x || x.length !== y.length) return false
  return timingSafeEqual(Buffer.from(x), Buffer.from(y))
}

// Link-preview fetchers (WhatsApp, Facebook, Slack…) and crawlers request the
// page when someone shares a link. They are not scans.
const BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|slack|discord|preview|embedly|headless|lighthouse|curl|wget|python-requests|axios|node-fetch/i
export function isBot(ua) {
  return !ua || BOT_RE.test(ua)
}

export function deviceOf(ua) {
  if (/iphone|ipad|ipod/i.test(ua)) return 'iPhone'
  if (/android/i.test(ua)) return 'Android'
  if (/mobile/i.test(ua)) return 'Mobile'
  return 'Desktop'
}

function header(request, name) {
  const v = request.headers.get(name) || ''
  try { return decodeURIComponent(v) } catch { return v }
}

// Vercel adds approximate location headers from the visitor's IP. Only the
// city, region and country are kept; the IP itself is never stored.
export function locationOf(request) {
  return {
    city: clip(header(request, 'x-vercel-ip-city'), 60),
    region: clip(header(request, 'x-vercel-ip-country-region'), 20),
    country: clip(header(request, 'x-vercel-ip-country'), 4),
  }
}

// An anonymous per-day visitor id so the report can count unique scanners.
// Salted and rotated daily: it cannot be traced back to an IP or a person.
export function visitorId(request) {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim()
  const ua = request.headers.get('user-agent') || ''
  const day = new Date().toISOString().slice(0, 10)
  const salt = process.env.ADMIN_SECRET || 'talk'
  return createHash('sha256').update(`${salt}|${day}|${ip}|${ua}`).digest('hex').slice(0, 16)
}

export function prefersArabic(request) {
  const al = (request.headers.get('accept-language') || '').toLowerCase()
  return /^ar\b/.test(al.trim())
}

// ---------------------------------------------------------------- R2 upload
// A presigned PUT URL lets the admin page upload a video straight from the
// browser to Cloudflare R2. Signing is local (AWS Signature V4, query auth):
// no network call, so nothing here touches Next's fetch cache.
// Env: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET,
//      R2_PUBLIC_BASE (e.g. https://media.workflowstacks.com).
export function r2Configured() {
  const e = process.env
  return Boolean(e.R2_ACCOUNT_ID && e.R2_ACCESS_KEY_ID && e.R2_SECRET_ACCESS_KEY && e.R2_BUCKET && e.R2_PUBLIC_BASE)
}

const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())
const sha256hex = (s) => createHash('sha256').update(s).digest('hex')
const hmac = (k, s) => createHmac('sha256', k).update(s).digest()

export function presignPut({ accountId, accessKeyId, secretAccessKey, bucket, key, expires = 900, now = new Date() }) {
  const host = `${accountId}.r2.cloudflarestorage.com`
  const amzDate = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const date = amzDate.slice(0, 8)
  const region = 'auto'
  const scope = `${date}/${region}/s3/aws4_request`
  const path = `/${enc(bucket)}/${key.split('/').map(enc).join('/')}`
  const params = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  }
  const query = Object.keys(params).sort().map((k) => `${enc(k)}=${enc(params[k])}`).join('&')
  const canonical = ['PUT', path, query, `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n')
  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(canonical)].join('\n')
  let k = hmac('AWS4' + secretAccessKey, date)
  k = hmac(k, region); k = hmac(k, 's3'); k = hmac(k, 'aws4_request')
  const sig = createHmac('sha256', k).update(toSign).digest('hex')
  return `https://${host}${path}?${query}&X-Amz-Signature=${sig}`
}

// ------------------------------------------------------------ WhatsApp alert
// Sends the card owner a WhatsApp template message when their card is
// scanned. Off unless WHATSAPP_TOKEN, WHATSAPP_PHONE_ID and WHATSAPP_TEMPLATE
// are set. The template must be approved in Meta Business Manager with two
// body parameters: {{1}} card name, {{2}} place and time.
// Env: WHATSAPP_TEMPLATE_LANG (default en).
export function whatsappConfigured() {
  const e = process.env
  return Boolean(e.WHATSAPP_TOKEN && e.WHATSAPP_PHONE_ID && e.WHATSAPP_TEMPLATE)
}

export async function sendScanAlert({ to, cardName, place }) {
  if (!whatsappConfigured() || !to) return false
  const e = process.env
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 2500)
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${e.WHATSAPP_PHONE_ID}/messages`, {
      method: 'POST',
      cache: 'no-store',
      signal: ctrl.signal,
      headers: { Authorization: `Bearer ${e.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: e.WHATSAPP_TEMPLATE,
          language: { code: e.WHATSAPP_TEMPLATE_LANG || 'en' },
          components: [{ type: 'body', parameters: [{ type: 'text', text: cardName.slice(0, 60) }, { type: 'text', text: place.slice(0, 80) }] }],
        },
      }),
    })
    return res.ok
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

// ------------------------------------------------------------------- CRM
// Buttons under the video. Every tap goes through /t/<CODE>/go/<action>,
// which counts it and then opens the link. The link always comes from the
// card, never from the URL, so /go/ can't be used as an open redirect.

// Platform → accepted hosts, and the profile URL a bare handle turns into.
export const SOCIALS = {
  instagram: { label: 'Instagram', hosts: ['instagram.com'], base: 'https://www.instagram.com/' },
  linkedin: { label: 'LinkedIn', hosts: ['linkedin.com'], base: '' },
  facebook: { label: 'Facebook', hosts: ['facebook.com', 'fb.com'], base: 'https://www.facebook.com/' },
  youtube: { label: 'YouTube', hosts: ['youtube.com', 'youtu.be'], base: 'https://www.youtube.com/@' },
  tiktok: { label: 'TikTok', hosts: ['tiktok.com'], base: 'https://www.tiktok.com/@' },
  x: { label: 'X', hosts: ['x.com', 'twitter.com'], base: 'https://x.com/' },
}

// What the report and the sheet call each event.
export const EVENT_LABELS = {
  scan: 'Scanned', play: 'Pressed play', watched: 'Watched to the end',
  save: 'Saved contact', whatsapp: 'WhatsApp', reply: 'Voice reply', website: 'Website', cta: 'Main button',
  instagram: 'Instagram', linkedin: 'LinkedIn', facebook: 'Facebook', youtube: 'YouTube', tiktok: 'TikTok', x: 'X',
  lead: 'Left details', order: 'Sent order (WhatsApp)',
}
// Taps on a button (as opposed to watching the video).
export const TAP_ACTIONS = ['save', 'whatsapp', 'reply', 'website', 'cta', 'order', ...Object.keys(SOCIALS)]
// Sent by the player itself (navigator.sendBeacon), not by a link.
export const VIDEO_ACTIONS = ['play', 'watched']

// A website: https (or http) only; "example.com" becomes https://example.com/.
export function cleanWebUrl(v) {
  const s = clip(v, 600)
  if (!s) return ''
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`)
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') ? u.toString() : ''
  } catch {
    return ''
  }
}

// A profile link on that platform's own domain, or a bare handle (@name).
export function cleanSocial(platform, v) {
  const p = SOCIALS[platform]
  const s = clip(v, 300)
  if (!p || !s) return ''
  const handle = s.replace(/^@/, '')
  if (p.base && /^[A-Za-z0-9._-]{1,60}$/.test(handle) && !p.hosts.some((h) => handle.toLowerCase().endsWith(h))) {
    return p.base + handle
  }
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`)
    const host = u.hostname.toLowerCase().replace(/^(www|m)\./, '')
    if (!p.hosts.some((h) => host === h || host.endsWith(`.${h}`))) return ''
    if (u.pathname.length < 2) return '' // the platform's home page, not a profile
    u.protocol = 'https:'
    return u.toString()
  } catch {
    return ''
  }
}

// The card owner's details for "Save contact" (a vCard).
export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/ // same as lib/email.js
export function cleanContact(c) {
  if (!c || typeof c !== 'object') return null
  const phone = cleanPhone(c.phone)
  const email = clip(c.email, 120).toLowerCase()
  const out = {
    name: clip(c.name, 80),
    company: clip(c.company, 80),
    role: clip(c.role, 80),
    phone: phone ? `+${phone}` : '',
    email: EMAIL_RE.test(email) ? email : '',
    website: cleanWebUrl(c.website),
  }
  return Object.values(out).some(Boolean) ? out : null
}

export function cleanSocials(s) {
  const out = {}
  for (const k of Object.keys(SOCIALS)) {
    const u = cleanSocial(k, s?.[k])
    if (u) out[k] = u
  }
  return out
}

// Which buttons a card shows, in order. With `voiceReply` on, "Voice reply"
// takes the WhatsApp button's place and comes first: it opens the same chat,
// framed as answering the card's voice note.
export function cardActions(card) {
  const c = card.contact || {}
  const out = []
  if (card.whatsapp && card.voiceReply) out.push('reply')
  if (c.name || c.company) out.push('save')
  if (card.whatsapp && !card.voiceReply) out.push('whatsapp')
  if (c.website) out.push('website')
  return out
}

export function waHref(card, lang = 'en') {
  if (!card.whatsapp) return ''
  const text = card.waText || (lang === 'ar'
    ? 'مرحباً، شاهدت للتو الفيديو على بطاقتك.'
    : `Hi, I just watched the video on your card${card.name ? ` (${card.name})` : ''}.`)
  return `https://wa.me/${card.whatsapp}?text=${encodeURIComponent(text)}`
}

// Voice reply: the visitor answers the card's voice note with one of their
// own. It opens WhatsApp with a line already typed; they hold the mic and the
// note goes straight to the owner, with their number. Nothing is recorded or
// stored on our side, so it costs no hosting.
export function replyHref(card, lang = 'en') {
  if (!card.whatsapp || !card.voiceReply) return ''
  const first = (card.contact?.name || '').trim().split(/\s+/)[0]
  const text = lang === 'ar'
    ? `مرحباً${first ? ` ${first}` : ''}، شاهدت الفيديو على بطاقتك. هذه رسالتي الصوتية 🎙`
    : `Hi${first ? ` ${first}` : ''}, I watched the video on your card. Here's my voice note 🎙`
  return `https://wa.me/${card.whatsapp}?text=${encodeURIComponent(text)}`
}

// "Remembers you": a cookie on the visitor's own phone, one per card, holding
// only the visit count, the first visit's date (YYYYMMDD) and whether they
// opened a voice reply. It is read and rewritten inside the page request the
// scan already makes, so it adds no requests. Plain HTTP, no host features.
export const visitCookieName = (code) => `tc_${code}`
const VISIT_RE = /^(\d{1,4})\.(\d{8})\.([01])$/
export function readVisit(request, code) {
  const name = `${visitCookieName(code)}=`
  const part = (request.headers.get('cookie') || '').split(/;\s*/).find((p) => p.startsWith(name))
  const m = part && VISIT_RE.exec(part.slice(name.length))
  return m ? { visits: Number(m[1]), first: m[2], replied: m[3] === '1' } : { visits: 0, first: '', replied: false }
}
export function visitCookie(code, v) {
  const value = `${Math.min(Math.max(1, v.visits), 9999)}.${v.first}.${v.replied ? 1 : 0}`
  return `${visitCookieName(code)}=${value}; Path=/t/${code}; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`
}
export const todayKey = () => new Date().toISOString().slice(0, 10).replace(/-/g, '')

// ------------------------------------------------------------ Ask the Card
// Up to six questions a visitor can tap on the player. Each answer is a short
// text, a pre-recorded clip (e.g. the twin answering), or both. Everything is
// in the page already, so a tap makes no request to this site: the clip's
// bytes come from R2, where the admin page uploads them.
// { q: {en, ar}, a: {en, ar}, video: {en, ar} }
export const MAX_QUESTIONS = 6
export function cleanQuestions(list) {
  if (!Array.isArray(list)) return []
  const pair = (o, n) => ({ en: clip(o?.en, n), ar: clip(o?.ar, n) })
  return list.slice(0, 20).map((x) => ({
    q: pair(x?.q, 90),
    a: pair(x?.a, 500),
    video: { en: cleanMediaUrl(x?.video?.en), ar: cleanMediaUrl(x?.video?.ar) },
  })).filter((x) => ['en', 'ar'].some((l) => x.q[l] && (x.a[l] || x.video[l]))).slice(0, MAX_QUESTIONS)
}

// The questions to show in one language: a question needs its text and an
// answer or a clip in that language. Languages are not mixed.
export function askItems(card, lang) {
  return (Array.isArray(card.questions) ? card.questions : [])
    .map((x) => ({ q: x?.q?.[lang] || '', a: x?.a?.[lang] || '', v: x?.video?.[lang] || '' }))
    .filter((x) => x.q && (x.a || x.v))
    .slice(0, MAX_QUESTIONS)
}

// Who the visitor is asking: the contact's first name, else the company.
export function askName(card) {
  return (card.contact?.name || '').trim().split(/\s+/)[0] || card.contact?.company || card.name || ''
}

// ------------------------------------------------------------ Talking menu
// A card with a menu shows it under the video: sections of dishes, each with
// a price, diet and allergen tags and, optionally, a clip (the chef
// presenting the dish, uploaded to R2). Guests can filter the list
// (vegetarian, vegan, gluten-free, no nuts) and build an order. The order
// stays on their phone to show the server, or opens WhatsApp with the dishes
// typed in: /t/<CODE>/go/order?items=… counts the tap and builds the message
// here from the card's own menu (the URL only carries dish numbers, so it
// can't put other text in the message). Browsing the menu makes no request.
//
// Stored as the text the admin types, one per language, a line per dish:
//   # Starters
//   Hummus | Chickpeas, tahini, lemon | 28 | veg, popular
//   Mixed grill | Chicken, kofta and beef | 78 | chef | https://…/grill.mp4
// name | description | price | tags | clip. Only the name is required.
export const MENU_TAGS = ['veg', 'vegan', 'gf', 'spicy', 'nuts', 'dairy', 'popular', 'chef', 'new']
const TAG_ALIASES = { vegetarian: 'veg', 'gluten-free': 'gf', glutenfree: 'gf', nut: 'nuts', 'chef\'s-pick': 'chef', 'chefs-pick': 'chef', hot: 'spicy', milk: 'dairy' }
export const MENU_LIMITS = { chars: 8000, sections: 10, items: 60 }
const PRICE_RE = /^\d{1,6}(?:\.\d{1,2})?$/

export function cleanMenuText(v) {
  return (v == null ? '' : String(v)).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').slice(0, MENU_LIMITS.chars).trim()
}

const menuLines = (text) => cleanMenuText(text).split('\n').map((l) => l.trim()).filter(Boolean)

export function parseMenu(text) {
  const sections = []
  let items = 0
  for (const line of menuLines(text)) {
    if (line.startsWith('#')) {
      if (sections.length < MENU_LIMITS.sections) sections.push({ name: clip(line.replace(/^#+/, ''), 40), items: [] })
      continue
    }
    const [name, desc, price, tags, video] = line.split('|').map((p) => p.trim())
    if (!clip(name, 60) || items >= MENU_LIMITS.items) continue
    if (!sections.length) sections.push({ name: '', items: [] })
    const url = cleanMediaUrl(video)
    sections[sections.length - 1].items.push({
      name: clip(name, 60),
      desc: clip(desc, 200),
      price: clip(price, 20),
      tags: [...new Set(String(tags || '').toLowerCase().split(/[,;]+/)
        .map((t) => t.trim().replace(/\s+/g, '-')).map((t) => TAG_ALIASES[t] || t)
        .filter((t) => MENU_TAGS.includes(t)))],
      video: url && playableVideo(url) ? url : '',
    })
    items++
  }
  return sections.filter((x) => x.items.length)
}

// Why the admin page can't save a menu, or ''.
export function menuProblem(text, label = 'menu') {
  if (String(text || '').length > MENU_LIMITS.chars) return `The ${label} is too long (most ${MENU_LIMITS.chars.toLocaleString('en')} characters).`
  let n = 0
  for (const line of menuLines(text)) {
    if (line.startsWith('#')) continue
    const [name, , , , video] = line.split('|').map((p) => p.trim())
    if (!name) continue
    n++
    if (video && (!cleanMediaUrl(video) || !playableVideo(cleanMediaUrl(video)))) {
      return `In the ${label}, the clip for "${clip(name, 60)}" must be a direct video file (a link ending in .mp4).`
    }
  }
  if (n > MENU_LIMITS.items) return `The ${label} has ${n} dishes; a card shows at most ${MENU_LIMITS.items}.`
  return ''
}

// The menu in one language; a card with a menu in only one language shows
// that one either way (better than no menu).
export function menuFor(card, lang) {
  const own = parseMenu(card.menu?.[lang])
  return own.length ? own : parseMenu(card.menu?.[lang === 'ar' ? 'en' : 'ar'])
}
export const menuCurrency = (card) => clip(card.currency, 6) || 'AED'
export const priceLabel = (price, currency) => (PRICE_RE.test(price) ? `${currency} ${price}` : price)
export const priceValue = (price) => (PRICE_RE.test(price) ? Number(price) : null)
const money = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2))

// WhatsApp link for an order. `spec` is "section.dish:qty,…" (dish numbers
// in the card's menu for this language); anything else is ignored.
export function orderHref(card, lang, spec) {
  if (!card.whatsapp) return ''
  const menu = menuFor(card, lang)
  const qty = new Map()
  for (const part of String(spec || '').slice(0, 400).split(',')) {
    const m = /^(\d{1,2})\.(\d{1,3}):(\d{1,2})$/.exec(part.trim())
    if (!m || !menu[+m[1]]?.items[+m[2]] || !+m[3]) continue
    const k = `${+m[1]}.${+m[2]}`
    qty.set(k, Math.min(20, (qty.get(k) || 0) + Number(m[3])))
  }
  if (!qty.size) return ''
  const cur = menuCurrency(card)
  const ar = lang === 'ar'
  let total = 0
  let priced = true
  const lines = [...qty].map(([k, q]) => {
    const [s, i] = k.split('.').map(Number)
    const it = menu[s].items[i]
    const v = priceValue(it.price)
    if (v == null) priced = false
    else total += q * v
    return `${q} × ${it.name}${it.price ? ` (${priceLabel(it.price, cur)})` : ''}`
  })
  const name = card.name || card.contact?.company || ''
  const head = ar ? `مرحباً${name ? ` ${name}` : ''}، أود أن أطلب:` : `Hi${name ? ` ${name}` : ''}, I'd like to order:`
  const sum = priced ? `${ar ? 'المجموع' : 'Total'}: ${cur} ${money(Math.round(total * 100) / 100)}` : ''
  const text = [head, ...lines, sum].filter(Boolean).join('\n')
  return `https://wa.me/${card.whatsapp}?text=${encodeURIComponent(text)}`
}

// ------------------------------------------------------------- Contact swap
// A visitor who taps "Save contact" is first asked to share theirs back
// (name, mobile and/or email, consent). It is an ordinary lead with
// kind 'swap'; the call-back form's leads are kind 'form'. Either way the
// card's owner can get an email at `notifyEmail` with the visitor's details
// and their contact card attached, so saving them takes one tap.
export const LEAD_KINDS = ['form', 'swap', 'scan']
export const LEAD_KIND_LABELS = { form: 'Call-back form', swap: 'Contact swap', scan: 'On scan' }
// When the player asks for the visitor's details (cards with leadForm on):
//   save      when they tap Save contact (the default)
//   before    before the video plays, with a Skip link
//   required  before the video plays, no Skip
//   off       only the form at the bottom of the page
export const ASK_MODES = ['save', 'before', 'required', 'off']
export const askMode = (card) => (!card.leadForm ? 'off' : ASK_MODES.includes(card.askDetails) ? card.askDetails : 'save')
export function cleanEmail(v) {
  const s = clip(v, 120).toLowerCase()
  return EMAIL_RE.test(s) ? s : ''
}

// The visitor as a vCard, for the owner's phone.
export function leadVcard(lead, card) {
  const parts = String(lead.name || '').trim().split(/\s+/)
  const last = parts.length > 1 ? parts.pop() : ''
  const met = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', year: 'numeric' }).format(lead.at || new Date())
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${vEsc(last)};${vEsc(parts.join(' '))};;;`, `FN:${vEsc(lead.name || 'New contact')}`]
  if (lead.phone) lines.push(`TEL;TYPE=CELL:${String(lead.phone).replace(/[^+\d]/g, '')}`)
  if (lead.email) lines.push(`EMAIL;TYPE=INTERNET:${vEsc(lead.email)}`)
  const where = [lead.city, lead.country].filter(Boolean).join(', ')
  lines.push(`NOTE:${vEsc(`Met through your ${productFor(card).name} ${productFor(card).thing} ${card.code} on ${met}${where ? ` (${where})` : ''}.${lead.message ? ` Message: ${lead.message}` : ''}`)}`)
  lines.push('END:VCARD')
  return lines.join('\r\n') + '\r\n'
}

const hEsc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

// Emails the card's owner about a new lead. Called after the response
// (afterResponse), from the force-dynamic lead route. Never throws.
export async function sendLeadEmail(card, lead) {
  const to = cleanEmail(card.notifyEmail)
  if (!to) return { ok: false, error: 'no notifyEmail' }
  try {
    const when = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(lead.at || new Date())
    const digits = String(lead.phone || '').replace(/[^\d]/g, '')
    const how = { swap: 'Swapped contacts when saving your card', scan: 'Shared their details when they scanned your card' }[lead.kind] || 'Left their details for a call back'
    const row = (k, v) => (v ? `<tr><td style="padding:6px 12px 6px 0;color:#666;vertical-align:top">${k}</td><td style="padding:6px 0">${v}</td></tr>` : '')
    const html = `<div style="font:16px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;color:#111;max-width:560px">
<h2 style="margin:0 0 4px">${hEsc(lead.name)} shared their details</h2>
<p style="margin:0 0 16px;color:#555">${hEsc(how)} · ${hEsc(card.name || card.code)} (${hEsc(card.code)})</p>
<table style="border-collapse:collapse">
${row('Mobile', lead.phone ? `<a href="tel:${hEsc(lead.phone)}">${hEsc(lead.phone)}</a>${digits ? ` · <a href="https://wa.me/${digits}">WhatsApp</a>` : ''}` : '')}
${row('Email', lead.email ? `<a href="mailto:${hEsc(lead.email)}">${hEsc(lead.email)}</a>` : '')}
${row('Message', hEsc(lead.message))}
${row('When', `${hEsc(when)} (Dubai time)`)}
${row('Where', hEsc([lead.city, lead.country].filter(Boolean).join(', ')))}
${row('Device', hEsc(lead.device))}
${row('From', hEsc(lead.src))}
</table>
<p style="margin:16px 0 0">Their contact card is attached: open it to save them to your phone.${lead.email ? ' Reply to this email to write to them.' : ''}</p>
<p style="margin:24px 0 0;color:#888;font-size:13px">${hEsc(productFor(card).name)} by ${hEsc(BRAND.owner)} · Powered by ${hEsc(BRAND.poweredBy)}</p></div>`
    const text = [`${lead.name} shared their details`, how, `Mobile: ${lead.phone || '-'}`, `Email: ${lead.email || '-'}`, lead.message ? `Message: ${lead.message}` : '', `When: ${when} (Dubai time)`].filter(Boolean).join('\n')
    const file = (String(lead.name || 'contact').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'contact') + '.vcf'
    return await sendEmail({
      to, from: `${productFor(card).name} <hello@workflowstacks.com>`,
      subject: `${lead.name} shared their details (${card.code})`,
      html, text, replyTo: lead.email || null, listUnsubscribe: false,
      attachments: [{ filename: file, content: Buffer.from(leadVcard(lead, card)).toString('base64') }],
    })
  } catch (e) {
    return { ok: false, error: e.message }
  }
}

// Where a tap on `action` goes, or '' when the card has no such button.
// `url` (the tap's own URL) carries the dishes of an order.
export function actionTarget(card, action, lang, url = null) {
  if (action === 'order') return orderHref(card, lang, url?.searchParams.get('items'))
  if (action === 'whatsapp') return waHref(card, lang)
  if (action === 'reply') return replyHref(card, lang)
  if (action === 'website') return card.contact?.website || ''
  if (action === 'cta') return card.cta?.url && card.cta?.label ? card.cta.url : ''
  if (SOCIALS[action]) return card.socials?.[action] || ''
  return ''
}

// vCard 3.0, the format iPhone and Android contacts both import.
const vEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
export function vcardOf(card) {
  const c = card.contact || {}
  if (!c.name && !c.company) return null
  const lines = ['BEGIN:VCARD', 'VERSION:3.0']
  if (c.name) {
    const parts = c.name.trim().split(/\s+/)
    const last = parts.length > 1 ? parts.pop() : ''
    lines.push(`N:${vEsc(last)};${vEsc(parts.join(' '))};;;`, `FN:${vEsc(c.name)}`)
  } else {
    lines.push('N:;;;;', `FN:${vEsc(c.company)}`, 'X-ABShowAs:COMPANY')
  }
  if (c.company) lines.push(`ORG:${vEsc(c.company)}`)
  if (c.role) lines.push(`TITLE:${vEsc(c.role)}`)
  if (c.phone) lines.push(`TEL;TYPE=CELL,PREF:${c.phone}`)
  if (card.whatsapp && `+${card.whatsapp}` !== c.phone) lines.push(`TEL;TYPE=CELL:+${card.whatsapp}`)
  if (c.email) lines.push(`EMAIL;TYPE=INTERNET,PREF:${vEsc(c.email)}`)
  if (c.website) lines.push(`URL:${vEsc(c.website)}`)
  for (const [k, u] of Object.entries(card.socials || {})) if (u) lines.push(`X-SOCIALPROFILE;TYPE=${k}:${u}`)
  lines.push('END:VCARD')
  return lines.join('\r\n') + '\r\n'
}

export const cleanSrc = (v) => String(v || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 30)

// One row of the activity log, for MongoDB and the sheet alike.
export function eventRow(request, { code, action, lang, src }) {
  return {
    code, action, at: new Date(), ...locationOf(request),
    device: deviceOf(request.headers.get('user-agent') || ''),
    lang: lang === 'ar' ? 'ar' : 'en', src: cleanSrc(src), vid: visitorId(request),
  }
}

// ----------------------------------------------------------- Google Sheet
// Every scan, tap and lead can also be appended to a Google Sheet through a
// small Apps Script web app (public/sites/talk/crm-sheet.txt; setup steps in
// docs/talking-codes.md). MongoDB stays the record; the sheet is a copy the
// owner can sort, filter and share.
//   Master sheet, every code: env TALK_SHEET_URL and TALK_SHEET_KEY.
//   A client's own sheet, one code: the card's sheetUrl. Its key is the
//   card's reportKey, which the client already holds in their report link.
const SHEET_URL_RE = /^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9.-]+|macros)\/s\/[A-Za-z0-9_-]{20,200}\/exec$/
export function cleanSheetUrl(v) {
  const s = clip(v, 400)
  return SHEET_URL_RE.test(s) ? s : ''
}

export function masterSheetConfigured() {
  return Boolean(cleanSheetUrl(process.env.TALK_SHEET_URL) && process.env.TALK_SHEET_KEY)
}

function sheetsFor(card) {
  const out = []
  if (masterSheetConfigured()) out.push({ url: cleanSheetUrl(process.env.TALK_SHEET_URL), key: process.env.TALK_SHEET_KEY })
  if (card.sheetUrl && card.reportKey) out.push({ url: card.sheetUrl, key: card.reportKey })
  return out
}

export function wantsSheet(card) {
  return sheetsFor(card).length > 0
}

// Posts one row to each sheet. Never throws. Apps Script answers a POST with
// a redirect to the script's output; the row is written before that, so the
// redirect is not followed (redirect: 'manual').
export async function sendToSheets(card, row) {
  const targets = sheetsFor(card)
  if (!targets.length) return
  const body = {
    ...row,
    at: (row.at instanceof Date ? row.at : new Date()).toISOString(),
    card: card.name || '', client: card.client || '',
  }
  await Promise.all(targets.map(async ({ url, key }) => {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 8000)
    try {
      await fetch(url, {
        method: 'POST',
        cache: 'no-store',
        redirect: 'manual',
        signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, ...body }),
      })
    } catch {
      // The sheet is a copy; MongoDB already has the row.
    } finally {
      clearTimeout(timer)
    }
  }))
}

// Runs `task` after the response has gone out, so a slow Google Sheet never
// delays the video. On Vercel that is the function's waitUntil (the same
// hook @vercel/functions uses); anywhere else (next dev) the task runs now.
export function afterResponse(task) {
  const ctx = globalThis[Symbol.for('@vercel/request-context')]?.get?.()
  if (typeof ctx?.waitUntil === 'function') {
    ctx.waitUntil(task())
    return undefined
  }
  return task()
}
