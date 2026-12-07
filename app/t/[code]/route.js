import { getDb } from '../../../lib/mongo'
import {
  CODES, SCANS, CODE_RE, normCode, isBot, deviceOf, locationOf, visitorId,
  prefersArabic, sendScanAlert, whatsappConfigured, findCard,
  SOCIALS, cardActions, cleanSrc, wantsSheet, sendToSheets, afterResponse,
  readVisit, visitCookie, todayKey, askItems, askName, BRAND,
} from '../../../lib/talk'

// Copyright (c) 2026 WorkflowStacks. All rights reserved. See LICENSE.
// Print That Talks by WorkflowStacks, powered by FluoDigital.

// The page behind every Print That Talks QR: workflowstacks.com/t/<CODE>.
// Looks up which video the code plays now, logs the scan and returns a small
// self-contained player. Runs per request (each scan has to be counted), so
// it is force-dynamic and sends Cache-Control: no-store. No ISR output.
//
// CRM: under the video the card can show Save contact, WhatsApp, Website,
// social links and a "leave your details" form. Buttons go through
// /t/<CODE>/go/<action> (app/t/[code]/go/[action]/route.js), which counts the
// tap; the form posts to /api/talk/lead. The scan is also copied to the
// Google Sheet, after the response (lib/talk.js: sendToSheets).
//
// Voice reply: the "Voice reply" button opens WhatsApp so the visitor can
// answer with a voice note (lib/talk.js: replyHref). Welcome back: a cookie
// on the visitor's phone (lib/talk.js: readVisit) lets a second scan greet
// them and play the card's welcome-back video, if it has one. Both work
// inside the requests the page already makes: no new calls, nothing stored.
//
// Ask the Card: up to six questions the visitor can tap. The answer (a short
// text, a pre-recorded clip, or both) is already in the page, so a tap makes
// no request to this site. Clip plays are not counted; the play and watched
// beacons stay for the card's main video only.
export const dynamic = 'force-dynamic'

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
// For values placed inside the inline <script>.
const js = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')

const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
}

// Generic line icons (not brand logos), 24×24, drawn with currentColor.
const ICONS = {
  save: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/><path d="M19 8v6M16 11h6"/>',
  whatsapp: '<path d="M20.5 11.5a8.5 8.5 0 0 1-12.4 7.6L3 20.5l1.5-4.9a8.5 8.5 0 1 1 16-4.1z"/><path d="M8.5 10.5c.5 2 2 3.5 4 4"/>',
  website: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.4 2.6 3.6 5.6 3.6 9s-1.2 6.4-3.6 9c-2.4-2.6-3.6-5.6-3.6-9S9.6 5.6 12 3z"/>',
  reply: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5"/>',
}
// Styles for Ask the Card, sent only to cards that have questions.
const ASK_CSS = `.ask{width:100%;max-width:460px;margin-top:18px}
.ask h2{font-size:19px;margin:0}
.asub{margin:2px 0 10px;color:var(--soft);font-size:14px}
.qs{display:flex;flex-wrap:wrap;gap:8px}
.q{font:600 15px/1.3 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:10px 15px;min-height:44px;cursor:pointer;text-align:start;display:inline-flex;align-items:center;gap:8px}
.q[aria-pressed=true]{border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc)}
.qt{width:0;height:0;border-left:9px solid var(--acc);border-top:6px solid transparent;border-bottom:6px solid transparent;flex:0 0 auto}
[dir=rtl] .qt{transform:scaleX(-1)}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.ans{margin-top:12px;background:var(--panel);border:1px solid var(--line);border-inline-start:3px solid var(--acc);border-radius:14px;padding:14px 16px}
.aq{margin:0 0 6px;font-weight:700}
.at{margin:0}
.ans .again{padding-inline-start:0}
.q:focus-visible{outline:3px solid #fff;outline-offset:3px}`

const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`

function notFound() {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Card not found</title><meta name="robots" content="noindex">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c0c0e;color:#f2f2f4;font:16px/1.5 system-ui,sans-serif;text-align:center;padding:24px}
a{color:#2ce5d4;font-weight:700}</style></head><body><main><h1>This card isn't active</h1>
<p>The video for this code is not available right now.</p>
<p><a href="/print-that-talks?src=inactive">What is Print That Talks?</a></p></main></body></html>`
  return new Response(html, { status: 404, headers: HEADERS })
}

function place({ city, country }) {
  const when = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dubai', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date())
  const where = [city, country].filter(Boolean).join(', ') || 'Unknown location'
  return `${where} · ${when} (Dubai time)`
}

const STRINGS = {
  en: {
    play: 'Tap to play with sound', hi: 'Hi', switchTo: 'عربي', by: 'by', powered: 'Powered by',
    ask: (n) => (n ? `Ask ${n}` : 'Ask a question'), askSub: 'Tap a question', back: 'Back to the main video', clip: 'Video answer',
    privacy: 'Scans and button taps are counted anonymously (city and device only).',
    privacyLead: 'Your name and number are saved only if you send them.',
    privacyVisit: 'Your phone keeps a small note of your visits so the card can welcome you back.',
    welcome: (g) => (g ? `Welcome back, ${g} 👋` : 'Welcome back 👋'),
    since: (d) => `First visit: ${d}`,
    reply: 'Voice reply', replyAgain: 'Continue chat',
    replyHint: 'Voice reply opens WhatsApp: hold 🎤 to record your answer.',
    save: 'Save contact', whatsapp: 'WhatsApp', website: 'Website', follow: 'Follow',
    thanksWatching: 'Thanks for watching', again: 'Watch again',
    leadOpen: 'Leave your details for a call back',
    fName: 'Your name', fPhone: 'Mobile / WhatsApp', fEmail: 'Email (optional)', fMessage: 'Message (optional)',
    consent: (who) => `I agree that ${who} may contact me about this.`,
    send: 'Send', sending: 'Sending…',
    thanks: (who) => `Thank you. ${who} will be in touch.`,
    preview: 'Preview: nothing was saved. Open the link without ?preview=1 to test for real.',
    errName: 'Please add your name.', errContact: 'Please add a mobile number or an email.',
    errEmail: 'That email looks off.', errPhone: 'That number looks off.',
    errConsent: 'Please tick the box to agree.', errFail: 'Could not send. Please try again.',
  },
  // Arabic: to be checked by a native speaker before client use.
  ar: {
    play: 'اضغط للتشغيل مع الصوت', hi: 'مرحباً', switchTo: 'English', by: 'من', powered: 'بدعم من',
    ask: (n) => (n ? `اسأل ${n}` : 'اطرح سؤالاً'), askSub: 'اضغط على سؤال', back: 'العودة إلى الفيديو الرئيسي', clip: 'إجابة بالفيديو',
    privacy: 'نحسب المشاهدات والنقرات بشكل مجهول (المدينة ونوع الجهاز فقط).',
    privacyLead: 'لا نحفظ اسمك أو رقمك إلا إذا أرسلتهما بنفسك.',
    privacyVisit: 'يحتفظ هاتفك بملاحظة صغيرة عن زياراتك لترحّب بك البطاقة عند عودتك.',
    welcome: (g) => (g ? `أهلاً بعودتك يا ${g} 👋` : 'أهلاً بعودتك 👋'),
    since: (d) => `أول زيارة: ${d}`,
    reply: 'رد صوتي', replyAgain: 'تابع المحادثة',
    replyHint: 'الرد الصوتي يفتح واتساب: اضغط مطولاً على 🎤 لتسجيل ردك.',
    save: 'حفظ جهة الاتصال', whatsapp: 'واتساب', website: 'الموقع', follow: 'تابعنا',
    thanksWatching: 'شكراً للمشاهدة', again: 'إعادة المشاهدة',
    leadOpen: 'اترك بياناتك وسنتواصل معك',
    fName: 'اسمك', fPhone: 'الجوال / واتساب', fEmail: 'البريد الإلكتروني (اختياري)', fMessage: 'رسالة (اختياري)',
    consent: (who) => `أوافق على أن يتواصل معي ${who} بخصوص هذا.`,
    send: 'إرسال', sending: 'جارٍ الإرسال…',
    thanks: (who) => `شكراً لك. سيتواصل معك ${who} قريباً.`,
    preview: 'معاينة: لم يُحفظ شيء.',
    errName: 'يرجى كتابة اسمك.', errContact: 'يرجى إضافة رقم جوال أو بريد إلكتروني.',
    errEmail: 'البريد الإلكتروني غير صحيح.', errPhone: 'رقم الجوال غير صحيح.',
    errConsent: 'يرجى وضع علامة في المربع للموافقة.', errFail: 'تعذّر الإرسال. حاول مرة أخرى.',
  },
}

export async function GET(request, { params }) {
  const code = normCode(params.code)
  if (!CODE_RE.test(code)) return notFound()

  const db = await getDb()
  // reportKey is read only to sign rows for the client's own sheet; it is
  // never put in the page.
  const card = await findCard(db, code, { _id: 0 })
  if (!card || card.active === false || !(card.videos?.en || card.videos?.ar)) return notFound()

  const url = new URL(request.url)
  const ua = request.headers.get('user-agent') || ''
  const preview = url.searchParams.get('preview') === '1'
  // The language button reloads with ?sw=1: that is the same visit, not a new scan.
  const switched = url.searchParams.get('sw') === '1'
  const asked = url.searchParams.get('l')
  let lang = asked === 'ar' || asked === 'en' ? asked : (prefersArabic(request) ? 'ar' : 'en')
  if (!card.videos?.[lang]) lang = lang === 'ar' ? 'en' : 'ar'
  const src = cleanSrc(url.searchParams.get('src'))

  // Welcome back. The language reload (?sw=1) is the same visit, so it
  // neither counts nor turns a first visit into a return. ?preview=1&visit=2
  // shows the welcome-back page without a cookie.
  const seen = readVisit(request, code)
  const returning = (preview && url.searchParams.get('visit') === '2') || (switched ? seen.visits > 1 : seen.visits > 0)
  const visit = { visits: switched ? Math.max(1, seen.visits) : seen.visits + 1, first: seen.first || todayKey(), replied: seen.replied }
  const setCookie = !preview && !isBot(ua) ? visitCookie(code, visit) : ''

  if (!preview && !switched && !isBot(ua)) {
    const loc = locationOf(request)
    const scan = { code, at: new Date(), ...loc, device: deviceOf(ua), lang, src, vid: visitorId(request), visit: visit.visits }
    await db.collection(SCANS).insertOne({ ...scan })
    if (!card.builtin) await db.collection(CODES).updateOne({ code }, { $inc: { scans: 1 } })

    // WhatsApp alert, at most one per card every `alertMinutes` (default 10).
    if (!card.builtin && card.alertPhone && whatsappConfigured()) {
      const gap = Math.max(1, Number(card.alertMinutes) || 10) * 60_000
      const claimed = await db.collection(CODES).findOneAndUpdate(
        { code, $or: [{ lastAlertAt: { $exists: false } }, { lastAlertAt: { $lt: new Date(Date.now() - gap) } }] },
        { $set: { lastAlertAt: new Date() } },
      )
      if (claimed) await sendScanAlert({ to: card.alertPhone, cardName: card.name || code, place: `${visit.visits > 1 ? `Came back (visit ${visit.visits}) · ` : ''}${place(loc)}` })
    }

    if (wantsSheet(card)) await afterResponse(() => sendToSheets(card, { type: 'event', action: 'scan', ...scan }))
  }

  const other = lang === 'en' ? 'ar' : 'en'
  const hasOther = Boolean(card.videos?.[other])
  const rtl = lang === 'ar'
  const t = STRINGS[lang]
  const keep = new URLSearchParams()
  if (src) keep.set('src', src)
  if (preview) keep.set('preview', '1')
  keep.set('l', other)
  keep.set('sw', '1')
  const switchHref = `/t/${encodeURIComponent(code)}?${keep.toString()}`
  const cta = card.cta?.url && card.cta?.label ? card.cta : null
  const title = card.title || card.name || 'A message for you'

  // Every button goes through /go/ so the tap is counted (not in preview).
  const goBase = `/t/${encodeURIComponent(code)}/go/`
  const goQuery = new URLSearchParams({ l: lang })
  if (src) goQuery.set('src', src)
  if (preview) goQuery.set('preview', '1')
  const goQs = `?${goQuery.toString()}`
  const go = (action) => `${goBase}${action}${goQs}`

  const actions = cardActions(card)
  const socials = Object.keys(SOCIALS).filter((k) => card.socials?.[k])
  const owner = card.contact?.company || card.contact?.name || card.name || ''
  const lead = Boolean(card.leadForm)
  const label = (a) => (a === 'reply' && seen.replied ? t.replyAgain : t[a])
  const tile = (a) => `<a class="act${a === 'reply' ? ' hot' : ''}" href="${esc(go(a))}" rel="noopener"${a === 'save' ? '' : ' target="_blank"'}>${icon(a)}<span>${esc(label(a))}</span></a>`
  const tiles = actions.length ? `<nav class="acts" style="--n:${actions.length}" aria-label="${esc(title)}">${actions.map(tile).join('')}</nav>` : ''
  const replyHint = actions.includes('reply') ? `<p class="rhint">${esc(t.replyHint)}</p>` : ''

  // A returning visitor gets the welcome-back video when the card has one.
  const backVideo = returning ? card.returnVideos?.[lang] : ''
  const videoSrc = backVideo || card.videos[lang]
  const poster = backVideo ? '' : card.poster
  const firstSeen = (() => {
    const k = seen.first || todayKey()
    const d = new Date(`${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}T12:00:00Z`)
    return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(lang === 'ar' ? 'ar-AE' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dubai' }).format(d)
  })()
  const mainSrc = videoSrc + (poster || videoSrc.includes('#') ? '' : '#t=0.1')

  // Ask the Card.
  const qa = askItems(card, lang)
  const tri = '<span class="qt" aria-hidden="true"></span>'
  const ask = qa.length ? `<section class="ask" aria-labelledby="askh"><h2 id="askh">${esc(t.ask(askName(card)))}</h2><p class="asub">${esc(t.askSub)}</p>
<div class="qs">${qa.map((x, i) => `<button class="q" type="button" data-i="${i}" aria-pressed="false" aria-controls="ans">${x.v ? tri : ''}<span>${esc(x.q)}</span>${x.v ? `<span class="vh">(${esc(t.clip)})</span>` : ''}</button>`).join('')}</div>
<div class="ans" id="ans" aria-live="polite" hidden><p class="aq" id="aq"></p><p class="at" id="at"></p><button class="again" id="back" type="button" hidden>${esc(t.back)}</button></div></section>` : ''

  const hello = returning
    ? `<span class="hi">${esc(t.welcome(card.greeting))}</span>${firstSeen ? `<span class="since">${esc(t.since(firstSeen))}</span>` : ''}`
    : card.greeting ? `<span class="hi">${esc(t.hi)} ${esc(card.greeting)} 👋</span>` : ''

  const html = `<!doctype html>
<!-- ${BRAND.product} · (c) 2026 ${BRAND.owner}. All rights reserved. Powered by ${BRAND.poweredBy}. -->
<html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#0c0c0e">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="A video message. Tap to play.">
${card.poster ? `<meta property="og:image" content="${esc(card.poster)}">` : ''}
<style>
:root{--bg:#0c0c0e;--ink:#f4f4f6;--soft:#a9a9b2;--acc:#2ce5d4;--panel:#17171b;--line:#2a2a31}
*{box-sizing:border-box}html,body{margin:0}
[hidden]{display:none!important}
body>*{flex-shrink:0}
body{background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;display:flex;flex-direction:column;align-items:center;min-height:100dvh;padding:max(14px,env(safe-area-inset-top)) 14px max(16px,env(safe-area-inset-bottom))}
header{width:100%;max-width:460px;display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px}
h1{font-size:17px;font-weight:700;margin:0;overflow-wrap:anywhere}
.lang{color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:8px 14px;font-weight:700;text-decoration:none;white-space:nowrap;min-height:40px;display:inline-flex;align-items:center}
.stage{position:relative;width:100%;max-width:460px;aspect-ratio:9/16;max-height:calc(100dvh - ${actions.length ? 260 : 190}px);border-radius:22px;overflow:hidden;background:#000;box-shadow:0 0 0 1px #24242a,0 20px 60px rgba(0,0,0,.5)}
video{width:100%;height:100%;object-fit:cover;display:block;background:#000}
.over{position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:16px;background:linear-gradient(180deg,rgba(0,0,0,.15),rgba(0,0,0,.55));border:0;color:#fff;cursor:pointer;font:inherit;width:100%;padding:24px;text-align:center}
.hi{font-size:30px;font-weight:800;letter-spacing:-.01em}
.btn{display:inline-flex;align-items:center;gap:10px;background:var(--acc);color:#05201d;font-weight:800;border-radius:999px;padding:14px 22px;font-size:17px}
.tri{width:0;height:0;border-left:14px solid #05201d;border-top:9px solid transparent;border-bottom:9px solid transparent}
[dir=rtl] .tri{transform:scaleX(-1)}
.acts{width:100%;max-width:460px;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:10px;margin-top:12px}
.act{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:68px;padding:10px 6px;border-radius:16px;background:var(--panel);border:1px solid var(--line);color:var(--ink);text-decoration:none;font-weight:700;font-size:14px;line-height:1.2;text-align:center}
.act svg{width:24px;height:24px;color:var(--acc);flex:0 0 auto}
.act.hot{background:var(--acc);border-color:var(--acc);color:#05201d}.act.hot svg{color:#05201d}
.rhint{width:100%;max-width:460px;margin:8px 0 0;color:var(--soft);font-size:13px;text-align:center}
.since{font-size:14px;font-weight:600;opacity:.85;margin-top:-8px}
${qa.length ? ASK_CSS : ''}
.end{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:12px;padding:24px;background:rgba(8,8,10,.88);text-align:center}
.end h2{margin:0 0 4px;font-size:22px}
.end .acts{grid-template-columns:1fr;max-width:260px;margin:0}
.end .act{flex-direction:row;min-height:52px;gap:10px}
.again{background:none;border:0;color:var(--ink);font:inherit;font-weight:600;text-decoration:underline;cursor:pointer;min-height:44px;padding:8px 12px}
.cta{margin-top:12px;width:100%;max-width:460px;display:flex;justify-content:center;background:#fff;color:#0c0c0e;font-weight:800;border-radius:16px;padding:15px;text-decoration:none;font-size:17px;min-height:52px}
.socials{width:100%;max-width:460px;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;margin-top:14px}
.socials span{color:var(--soft);font-size:14px}
.soc{color:var(--ink);border:1px solid var(--line);border-radius:999px;padding:8px 14px;text-decoration:none;font-weight:600;font-size:14px;min-height:40px;display:inline-flex;align-items:center}
.lead{width:100%;max-width:460px;margin-top:14px;background:var(--panel);border:1px solid var(--line);border-radius:16px}
.lead summary{cursor:pointer;padding:14px 16px;font-weight:700;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:54px}
.lead summary::-webkit-details-marker{display:none}
.lead summary::after{content:"+";font-size:24px;line-height:1;color:var(--acc)}
.lead[open] summary::after{content:"−"}
.lead form{display:grid;gap:12px;padding:0 16px 16px}
.lead label{display:grid;gap:6px;font-size:14px;font-weight:600;color:var(--soft)}
.lead input:not([type=checkbox]),.lead textarea{font:16px system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;padding:12px;border-radius:12px;border:1px solid #3a3a44;background:var(--bg);color:var(--ink);min-height:48px;width:100%}
.lead textarea{min-height:84px;resize:vertical}
.lead .agree{display:flex;gap:10px;align-items:flex-start;color:var(--ink);font-weight:500}
.lead .agree input{width:22px;height:22px;margin:1px 0 0;flex:0 0 auto;accent-color:var(--acc)}
.send{background:var(--acc);color:#05201d;font:800 17px system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;border:0;border-radius:999px;padding:14px;min-height:52px;cursor:pointer}
.send:disabled{opacity:.6;cursor:wait}
.msg{margin:0;padding:0 16px 14px;font-weight:600}
.msg:empty{display:none}
.msg.err{color:#ff8a80}.msg.done{color:var(--acc);padding-top:4px}
.hp{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}
.over:focus-visible,.lang:focus-visible,.cta:focus-visible,.act:focus-visible,.soc:focus-visible,.again:focus-visible,.lead summary:focus-visible,.send:focus-visible,.lead input:focus-visible,.lead textarea:focus-visible{outline:3px solid #fff;outline-offset:3px}
footer{margin-top:auto;padding-top:16px;text-align:center;color:var(--soft);font-size:12.5px;max-width:460px}
footer a{color:var(--soft)}
@media (prefers-reduced-motion:no-preference){.btn{animation:pulse 2s ease-in-out infinite}@keyframes pulse{50%{transform:scale(1.04)}}}
</style></head><body>
<header><h1>${esc(title)}</h1>${hasOther ? `<a class="lang" href="${esc(switchHref)}" lang="${other}">${esc(t.switchTo)}</a>` : ''}</header>
<div class="stage">
<video id="v" playsinline preload="metadata"${poster ? ` poster="${esc(poster)}"` : ''} src="${esc(mainSrc)}"></video>
<button class="over" id="o" type="button" aria-label="${esc(t.play)}">
${hello}
<span class="btn"><span class="tri" aria-hidden="true"></span>${esc(t.play)}</span>
</button>
${actions.length ? `<div class="end" id="end" hidden><h2>${esc(t.thanksWatching)}</h2><nav class="acts" aria-label="${esc(title)}">${actions.map(tile).join('')}</nav><button class="again" id="again" type="button">${esc(t.again)}</button></div>` : ''}
</div>
${tiles}
${replyHint}
${ask}
${cta ?`<a class="cta" href="${esc(go('cta'))}" rel="noopener">${esc(cta.label)}</a>` : ''}
${socials.length ? `<div class="socials"><span>${esc(t.follow)}</span>${socials.map((k) => `<a class="soc" href="${esc(go(k))}" target="_blank" rel="noopener">${esc(SOCIALS[k].label)}</a>`).join('')}</div>` : ''}
${lead ? `<details class="lead" id="lead"><summary>${esc(t.leadOpen)}</summary>
<form id="lf" novalidate>
<label>${esc(t.fName)}<input name="fullname" autocomplete="name" maxlength="80" required></label>
<label>${esc(t.fPhone)}<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="30" dir="ltr"></label>
<label>${esc(t.fEmail)}<input name="email" type="email" autocomplete="email" maxlength="120" dir="ltr"></label>
<label>${esc(t.fMessage)}<textarea name="message" maxlength="500"></textarea></label>
<div class="hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
<label class="agree"><input name="consent" type="checkbox"><span>${esc(t.consent(owner))}</span></label>
<button class="send" type="submit">${esc(t.send)}</button>
</form><p class="msg" id="lm" role="status" aria-live="polite"></p></details>` : ''}
<footer><p>${esc(t.privacy)} ${esc(t.privacyVisit)}${lead ? ` ${esc(t.privacyLead)}` : ''}</p><p><a href="/print-that-talks?src=player"><bdi>${esc(BRAND.product)}</bdi></a> ${esc(t.by)} <bdi>${esc(BRAND.owner)}</bdi> · ${esc(t.powered)} <a href="${esc(BRAND.poweredByUrl)}" target="_blank" rel="noopener"><bdi>${esc(BRAND.poweredBy)}</bdi></a></p></footer>
<script>
(function(){var v=document.getElementById('v'),o=document.getElementById('o'),e=document.getElementById('end');
var GO=${js(goBase)},Q=${js(goQs)},TRACK=${!preview},played=false,watched=false,cur=-1;
function ping(a){if(!TRACK||!navigator.sendBeacon)return;try{navigator.sendBeacon(GO+a+Q)}catch(x){}}
o.addEventListener('click',function(){o.hidden=true;v.controls=true;v.muted=false;var p=v.play();if(p&&p.catch)p.catch(function(){o.hidden=false})});
v.addEventListener('play',function(){if(e)e.hidden=true;if(cur<0&&!played){played=true;ping('play')}});
v.addEventListener('ended',function(){v.controls=true;if(cur>=0)return;if(!watched){watched=true;ping('watched')}if(e){e.hidden=false;var f=e.querySelector('a');if(f)f.focus()}});
var ag=document.getElementById('again');if(ag)ag.addEventListener('click',function(){e.hidden=true;v.currentTime=0;v.play()});
${qa.length ? `// Ask the Card: answers are in the page; a clip swaps into the player.
var QA=${js(qa)},MAIN=${js({ src: mainSrc, poster: poster || '' })},box=document.getElementById('ans');
if(box){var bq=document.getElementById('aq'),bt=document.getElementById('at'),bb=document.getElementById('back'),qs=document.querySelectorAll('.q');
 var main=function(){cur=-1;v.pause();v.src=MAIN.src;if(MAIN.poster)v.setAttribute('poster',MAIN.poster);v.controls=false;o.hidden=false;bb.hidden=true};
 Array.prototype.forEach.call(qs,function(b){b.addEventListener('click',function(){var i=+b.getAttribute('data-i'),x=QA[i];if(!x)return;
  Array.prototype.forEach.call(qs,function(c){c.setAttribute('aria-pressed',c===b?'true':'false')});
  bq.textContent=x.q;bt.textContent=x.a;bt.hidden=!x.a;box.hidden=false;
  if(x.v){cur=i;if(e)e.hidden=true;o.hidden=true;v.removeAttribute('poster');v.src=x.v;v.controls=true;v.muted=false;var p=v.play();if(p&&p.catch)p.catch(function(){});bb.hidden=false;
   try{v.parentNode.scrollIntoView({behavior:'smooth',block:'start'})}catch(z){}}
  else if(cur>=0)main();
 })});
 bb.addEventListener('click',function(){main();Array.prototype.forEach.call(qs,function(c){c.setAttribute('aria-pressed','false')});box.hidden=true;o.focus()});
}` : ''}

var f=document.getElementById('lf');if(!f)return;
var T=${js({ sending: t.sending, thanks: t.thanks(owner), preview: t.preview, name: t.errName, contact: t.errContact, email: t.errEmail, phone: t.errPhone, consent: t.errConsent, fail: t.errFail })};
var D=${js({ code, l: lang, src, preview })};
f.addEventListener('submit',function(ev){ev.preventDefault();var m=document.getElementById('lm'),b=f.querySelector('.send'),x=f.elements;
 function say(c,s){m.className='msg'+(c?' '+c:'');m.textContent=s}
 if(!x.fullname.value.trim()){say('err',T.name);x.fullname.focus();return}
 if(!x.consent.checked){say('err',T.consent);x.consent.focus();return}
 b.disabled=true;say('',T.sending);
 var body={code:D.code,l:D.l,src:D.src,preview:D.preview,name:x.fullname.value,phone:x.phone.value,email:x.email.value,message:x.message.value,consent:x.consent.checked,website:x.website.value};
 fetch('/api/talk/lead',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 .then(function(r){return r.json().catch(function(){return{}}).then(function(j){return{ok:r.ok&&j.ok,j:j}})})
 .then(function(r){if(r.ok){f.hidden=true;say('done',r.j.preview?T.preview:T.thanks)}else{b.disabled=false;say('err',T[r.j.error]||T.fail)}})
 .catch(function(){b.disabled=false;say('err',T.fail)});
});})();
</script>
</body></html>`
  return new Response(html, { status: 200, headers: setCookie ? { ...HEADERS, 'Set-Cookie': setCookie } : HEADERS })
}
