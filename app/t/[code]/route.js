import { getDb } from '../../../lib/mongo'
import {
  CODES, SCANS, CODE_RE, normCode, isBot, deviceOf, locationOf, visitorId,
  prefersArabic, sendScanAlert, whatsappConfigured, findCard,
  SOCIALS, cardActions, cleanSrc, wantsSheet, sendToSheets, afterResponse,
  readVisit, visitCookie, todayKey, askItems, askName, BRAND, askMode, productFor,
  menuFor, menuCurrency, priceLabel, priceValue,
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
//
// Getting the visitor's details (cards with leadForm on; lib/talk.js:
// askMode): a sheet asks for name, mobile and/or email with consent, either
// when they tap Save contact ("swap contacts", the default) or before the
// video plays (with or without Skip). It posts to the same /api/talk/lead as
// the call-back form, so it adds no new request type; the owner can be
// emailed each one. A phone that has sent its details isn't asked again.
//
// Talking menu (cards with a menu; lib/talk.js: parseMenu): dishes with
// prices, diet and allergen tags and optional clips, filters, and an order
// list kept on the guest's phone. "Send order on WhatsApp" goes through
// /t/<CODE>/go/order, which counts it and types the dishes into WhatsApp.
// Browsing, filtering and building the order make no request.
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

// Styles for hologram mode, sent only to cards with `hologram` on. The video
// is filmed on pure black and blended with `screen`, so the black drops out
// over the glow, or over the camera picture, with no transparent video file.
const HOLO_CSS = `.holo .stage{max-height:calc(100dvh - 330px);isolation:isolate;background:radial-gradient(ellipse 70% 12% at 50% 93%,rgba(44,229,212,.55),transparent 70%),radial-gradient(ellipse at 50% 45%,#0d3a40,#020607 75%);box-shadow:0 0 0 1px rgba(44,229,212,.35),0 0 45px rgba(44,229,212,.22)}
.holo video#v{position:relative;z-index:1;background:transparent;mix-blend-mode:screen}
.holo .stage::after{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;background:repeating-linear-gradient(180deg,rgba(150,255,244,.09) 0 1px,transparent 1px 4px)}
.holo .over,.holo .end{z-index:2}
#cam{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(.45)}
.holo #cam~video#v{scale:.8;transform-origin:50% 100%}
.room{margin-top:12px;width:100%;max-width:460px;min-height:52px;border-radius:999px;border:1px solid var(--acc);background:none;color:var(--acc);font:800 16px system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;cursor:pointer}
.room[aria-pressed=true]{background:var(--acc);color:#05201d}
.room:focus-visible{outline:3px solid #fff;outline-offset:3px}
@media (prefers-reduced-motion:no-preference){.holo video#v{animation:float 6s ease-in-out infinite}@keyframes float{50%{transform:translateY(-6px)}}}`

// Camera view for hologram cards. The picture stays on the phone: it is only
// shown behind the video, never recorded or sent. No request to this site.
const HOLO_JS = (t) => `(function(){var b=document.getElementById('room'),m=document.getElementById('roommsg'),v=document.getElementById('v'),o=document.getElementById('o'),stream=null,cam=null,busy=false,T=${js({ on: t.roomOn, off: t.roomOff, fail: t.roomFail })};
function off(){if(stream)stream.getTracks().forEach(function(x){x.stop()});stream=null;if(cam)cam.remove();cam=null;b.setAttribute('aria-pressed','false');b.textContent=T.on}
function fail(){off();m.textContent=T.fail;m.hidden=false}
b.addEventListener('click',function(){if(stream){off();return}if(busy)return;m.hidden=true;
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){fail();return}
 busy=true;if(!o.hidden)o.click();
 navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false}).then(function(s){busy=false;stream=s;cam=document.createElement('video');cam.id='cam';cam.muted=true;cam.setAttribute('playsinline','');cam.srcObject=s;v.parentNode.insertBefore(cam,v);var p=cam.play();if(p&&p.catch)p.catch(function(){});
  b.setAttribute('aria-pressed','true');b.textContent=T.off;v.parentNode.scrollIntoView({behavior:'smooth',block:'start'})}).catch(function(){busy=false;fail()})});
addEventListener('pagehide',off);document.addEventListener('visibilitychange',function(){if(document.hidden)off()})})();`

// Generic line icons (not brand logos), 24×24, drawn with currentColor.
const ICONS = {
  save: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/><path d="M19 8v6M16 11h6"/>',
  whatsapp: '<path d="M20.5 11.5a8.5 8.5 0 0 1-12.4 7.6L3 20.5l1.5-4.9a8.5 8.5 0 1 1 16-4.1z"/><path d="M8.5 10.5c.5 2 2 3.5 4 4"/>',
  website: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.4 2.6 3.6 5.6 3.6 9s-1.2 6.4-3.6 9c-2.4-2.6-3.6-5.6-3.6-9S9.6 5.6 12 3z"/>',
  reply: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5"/>',
}
// Styles for the details sheet, sent only to cards that ask for details.
const SHEET_CSS = `.sheet{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.65);display:flex;align-items:flex-end;justify-content:center;padding:12px}
.sbox{position:relative;width:100%;max-width:460px;max-height:calc(100dvh - 24px);overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:20px;padding:20px 18px calc(14px + env(safe-area-inset-bottom))}
.sbox h2{margin:0;padding-inline-end:40px;font-size:20px;line-height:1.25}
.ssub{margin:6px 0 14px;color:var(--soft);font-size:15px}
.x{position:absolute;top:8px;inset-inline-end:8px;width:44px;height:44px;border:0;border-radius:50%;background:none;color:var(--ink);font-size:28px;line-height:1;cursor:pointer}
.sheet.swap .t-scan,.sheet.scan .t-swap{display:none!important}
.sbox form{display:grid;gap:12px}
.sbox label{display:grid;gap:6px;font-size:14px;font-weight:600;color:var(--soft)}
.sbox input:not([type=checkbox]){font:16px system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;padding:12px;border-radius:12px;border:1px solid #3a3a44;background:var(--bg);color:var(--ink);min-height:48px;width:100%}
.sbox .agree{display:flex;gap:10px;align-items:flex-start;color:var(--ink);font-weight:500}
.sbox .agree input{width:22px;height:22px;margin:1px 0 0;flex:0 0 auto;accent-color:var(--acc)}
.sbox .msg{padding:10px 0 0}
.salt{display:flex;flex-direction:column;align-items:center;margin-top:4px}
.x:focus-visible,.sbox input:focus-visible{outline:3px solid #fff;outline-offset:3px}`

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

// Styles for the talking menu, sent only to cards with a menu.
const MENU_CSS = `.note{width:100%;max-width:460px;margin:-2px 0 12px;font-size:13px;line-height:1.45;color:var(--soft);background:var(--panel);border:1px dashed #3a3a44;border-radius:12px;padding:9px 12px}
.hl{display:flex;gap:8px;flex:0 0 auto}
.menu{width:100%;max-width:460px;margin-top:22px}
.menu h2{font-size:24px;margin:0;letter-spacing:-.01em}
.mcats{position:sticky;top:0;z-index:5;display:flex;gap:6px;overflow-x:auto;padding:10px 0 8px;background:var(--bg);scrollbar-width:none}
.mcats::-webkit-scrollbar{display:none}
.mcats a{flex:0 0 auto;color:var(--ink);text-decoration:none;font-weight:700;font-size:14px;border:1px solid var(--line);border-radius:999px;padding:8px 14px;min-height:40px;display:inline-flex;align-items:center;background:var(--panel)}
.mfil{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 4px}
.f{font:600 13.5px system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:var(--soft);background:none;border:1px dashed #44444e;border-radius:999px;padding:7px 12px;min-height:38px;cursor:pointer}
.f[aria-pressed=true]{color:#05201d;background:var(--acc);border:1px solid var(--acc)}
.mnote{color:var(--soft);font-size:13px;margin:6px 0 4px}
.msec h3{font-size:12.5px;letter-spacing:.16em;text-transform:uppercase;color:var(--acc);margin:20px 0 2px;scroll-margin-top:66px}
.dish{padding:13px 0;border-bottom:1px solid var(--line)}
.drow{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.dish h4{margin:0;font-size:17px;line-height:1.3}
.price{font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums}
.ddesc{margin:3px 0 0;color:var(--soft);font-size:14.5px}
.dfoot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:9px}
.tags{display:flex;flex-wrap:wrap;gap:5px}
.tg{font-size:12px;font-weight:700;border-radius:6px;padding:3px 7px;background:#202027;color:var(--soft);white-space:nowrap}
.tg.hi{background:rgba(44,229,212,.13);color:var(--acc)}
.tg.warn{background:rgba(255,176,102,.13);color:#ffb066}
.dbtns{display:flex;gap:6px;flex:0 0 auto}
.add,.watch{font:700 14px system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;border-radius:999px;min-height:40px;padding:8px 15px;cursor:pointer;display:inline-flex;align-items:center;gap:7px}
.add{background:var(--panel);color:var(--ink);border:1px solid #3a3a44}
.add.in{background:var(--acc);color:#05201d;border-color:var(--acc)}
.watch{background:none;color:var(--acc);border:1px solid var(--acc)}
.qt{width:0;height:0;border-left:9px solid var(--acc);border-top:6px solid transparent;border-bottom:6px solid transparent;flex:0 0 auto}
[dir=rtl] .qt{transform:scaleX(-1)}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.obar{position:sticky;bottom:max(10px,env(safe-area-inset-bottom));z-index:20;width:100%;max-width:460px;margin-top:14px}
.obtn{width:100%;background:var(--acc);color:#05201d;font:800 16px system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;border:0;border-radius:999px;padding:15px;min-height:54px;cursor:pointer;box-shadow:0 10px 30px rgba(0,0,0,.55)}
.olist{list-style:none;margin:0 0 6px;padding:0}
.olist li{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}
.qty{display:flex;align-items:center;gap:8px;flex:0 0 auto}
.qty b{min-width:18px;text-align:center}
.qty button{width:40px;height:40px;border-radius:50%;border:1px solid #3a3a44;background:var(--bg);color:var(--ink);font-size:20px;line-height:1;cursor:pointer}
.otot{display:flex;justify-content:flex-end;font-weight:800;font-size:18px;margin:10px 0 14px}
a.send{display:flex;align-items:center;justify-content:center;text-decoration:none}
.dback{margin-top:8px}
.f:focus-visible,.add:focus-visible,.watch:focus-visible,.mcats a:focus-visible,.obtn:focus-visible,.qty button:focus-visible{outline:3px solid #fff;outline-offset:3px}`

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
    swapTitle: (n) => `Swap contacts with ${n}`, swapSub: (n) => `Share yours back so ${n} can save you too.`,
    swapSend: 'Send & save contact', swapJust: 'Just save contact', swapWa: 'Or send your details on WhatsApp',
    swapped: (n) => `Thank you! Saving ${n}'s contact…`,
    scanTitle: (n) => `Share your details with ${n}`, scanSub: (n) => `So ${n} can save you and follow up. The video plays next.`,
    scanSend: 'Send & watch', scanSkip: 'Skip and watch', close: 'Close',
    roomOn: 'See me in your room', roomOff: 'Close camera', roomFail: 'The camera could not be opened. Allow camera access and try again.', roomPrivacy: 'The camera view stays on your phone: nothing is recorded or sent.',
    menu: 'Menu', menuJump: 'Menu ↓', book: 'Book a table', guestList: 'Join our guest list for offers', menuAsk: 'Ask the chef',
    tags: { veg: 'Vegetarian', vegan: 'Vegan', gf: 'Gluten-free', spicy: 'Spicy', nuts: 'Contains nuts', dairy: 'Contains dairy', popular: 'Popular', chef: 'Chef\'s pick', new: 'New' },
    filters: { veg: 'Vegetarian', vegan: 'Vegan', gf: 'Gluten-free', nonuts: 'No nuts' }, filterLabel: 'Show only',
    allergy: 'Allergies? Please tell your server before you order: the tags are a guide.',
    noMatch: 'No dishes match these filters.',
    add: 'Add', added: 'Added · {n}', addLabel: (d) => `Add ${d} to your order`, watch: 'Watch', dishBack: 'Back to the main video',
    bar1: 'Your order · 1 item', barN: 'Your order · {n} items', orderTitle: 'Your order', total: 'Total',
    orderHint: 'Show this list to your server, or send it on WhatsApp.', orderHintNoWa: 'Show this list to your server.',
    orderSend: 'Send order on WhatsApp', orderClear: 'Clear order', less: 'One less', more: 'One more',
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
    swapTitle: (n) => `تبادل جهات الاتصال مع ${n}`, swapSub: (n) => `شارك بياناتك ليحفظك ${n} أيضاً.`,
    swapSend: 'أرسل واحفظ جهة الاتصال', swapJust: 'احفظ جهة الاتصال فقط', swapWa: 'أو أرسل بياناتك عبر واتساب',
    swapped: (n) => `شكراً لك! جارٍ حفظ جهة اتصال ${n}…`,
    scanTitle: (n) => `شارك بياناتك مع ${n}`, scanSub: (n) => `ليحفظك ${n} ويتابع معك. سيبدأ الفيديو بعد ذلك.`,
    scanSend: 'أرسل وشاهد', scanSkip: 'تخطَّ وشاهد', close: 'إغلاق',
    roomOn: 'شاهدني في غرفتك', roomOff: 'أغلق الكاميرا', roomFail: 'تعذّر فتح الكاميرا. اسمح بالوصول إلى الكاميرا وحاول مرة أخرى.', roomPrivacy: 'صورة الكاميرا تبقى على هاتفك: لا يُسجَّل أو يُرسل شيء.',
    menu: 'القائمة', menuJump: 'القائمة ↓', book: 'احجز طاولة', guestList: 'انضم إلى قائمة ضيوفنا للعروض', menuAsk: 'اسأل الشيف',
    tags: { veg: 'نباتي', vegan: 'نباتي صرف', gf: 'خالٍ من الغلوتين', spicy: 'حار', nuts: 'يحتوي على مكسرات', dairy: 'يحتوي على ألبان', popular: 'الأكثر طلباً', chef: 'اختيار الشيف', new: 'جديد' },
    filters: { veg: 'نباتي', vegan: 'نباتي صرف', gf: 'خالٍ من الغلوتين', nonuts: 'بدون مكسرات' }, filterLabel: 'اعرض فقط',
    allergy: 'لديك حساسية؟ يرجى إبلاغ النادل قبل الطلب، فالعلامات للإرشاد فقط.',
    noMatch: 'لا توجد أطباق تطابق هذه الخيارات.',
    add: 'أضف', added: 'أُضيف · {n}', addLabel: (d) => `أضف ${d} إلى طلبك`, watch: 'شاهد', dishBack: 'العودة إلى الفيديو الرئيسي',
    bar1: 'طلبك · صنف واحد', barN: 'طلبك · {n} أصناف', orderTitle: 'طلبك', total: 'المجموع',
    orderHint: 'اعرض هذه القائمة على النادل أو أرسلها عبر واتساب.', orderHintNoWa: 'اعرض هذه القائمة على النادل.',
    orderSend: 'أرسل الطلب عبر واتساب', orderClear: 'امسح الطلب', less: 'أقل', more: 'أكثر',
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
  // Talking menu: the dishes in this language (or the other, if only one).
  const menu = menuFor(card, lang)
  const isMenu = menu.length > 0
  const product = productFor(card)
  // Hologram mode is for talking cards, not menus.
  const holo = Boolean(card.hologram) && !isMenu
  const dishClips = menu.some((x) => x.items.some((i) => i.video))
  const label = (a) => (a === 'reply' && seen.replied ? t.replyAgain : isMenu && a === 'whatsapp' ? t.book : t[a])
  const tile = (a) => `<a class="act${a === 'reply' ? ' hot' : ''}" data-a="${a}" href="${esc(go(a))}" rel="noopener"${a === 'save' ? '' : ' target="_blank"'}>${icon(a)}<span>${esc(label(a))}</span></a>`
  const tiles = actions.length ? `<nav class="acts" style="--n:${actions.length}" aria-label="${esc(title)}">${actions.map(tile).join('')}</nav>` : ''
  const replyHint = actions.includes('reply') ? `<p class="rhint">${esc(t.replyHint)}</p>` : ''

  // The details sheet: "swap contacts" on Save contact, or before the video.
  const askWhen = askMode(card)
  const who = askName(card) || owner
  const waAction = actions.includes('reply') ? 'reply' : actions.includes('whatsapp') ? 'whatsapp' : ''
  const both = (a, b) => `<span class="t-swap">${esc(a)}</span><span class="t-scan">${esc(b)}</span>`
  const sheet = askWhen === 'off' ? '' : `<div class="sheet" id="swap" role="dialog" aria-modal="true" aria-labelledby="swh" hidden><div class="sbox">
<button class="x" id="swx" type="button" aria-label="${esc(t.close)}">×</button>
<h2 id="swh">${both(t.swapTitle(who), t.scanTitle(who))}</h2><p class="ssub">${both(t.swapSub(who), t.scanSub(who))}</p>
<form id="sf" novalidate>
<label>${esc(t.fName)}<input name="fullname" autocomplete="name" maxlength="80" required></label>
<label>${esc(t.fPhone)}<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="30" dir="ltr"></label>
<label>${esc(t.fEmail)}<input name="email" type="email" autocomplete="email" maxlength="120" dir="ltr"></label>
<div class="hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
<label class="agree"><input name="consent" type="checkbox"><span>${esc(t.consent(owner))}</span></label>
<button class="send" type="submit">${both(t.swapSend, t.scanSend)}</button>
</form><p class="msg" id="sm" role="status" aria-live="polite"></p>
<div class="salt">${actions.includes('save') ? `<a class="again t-swap" id="sjust" href="${esc(go('save'))}">${esc(t.swapJust)}</a>` : ''}${askWhen === 'before' ? `<button class="again t-scan" id="sskip" type="button">${esc(t.scanSkip)}</button>` : ''}${waAction ? `<a class="again t-swap" href="${esc(go(waAction))}" target="_blank" rel="noopener">${esc(t.swapWa)}</a>` : ''}</div>
</div></div>`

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
  const ask = qa.length ? `<section class="ask" aria-labelledby="askh"><h2 id="askh">${esc(isMenu ? t.menuAsk : t.ask(askName(card)))}</h2><p class="asub">${esc(t.askSub)}</p>
<div class="qs">${qa.map((x, i) => `<button class="q" type="button" data-i="${i}" aria-pressed="false" aria-controls="ans">${x.v ? tri : ''}<span>${esc(x.q)}</span>${x.v ? `<span class="vh">(${esc(t.clip)})</span>` : ''}</button>`).join('')}</div>
<div class="ans" id="ans" aria-live="polite" hidden><p class="aq" id="aq"></p><p class="at" id="at"></p><button class="again" id="back" type="button" hidden>${esc(t.back)}</button></div></section>` : ''

  // Talking menu markup. Dish names and prices sit in data attributes so the
  // order list is built from the page, with no second copy of the menu.
  const currency = menuCurrency(card)
  const tagClass = (k) => (['popular', 'chef', 'new'].includes(k) ? ' hi' : ['nuts', 'dairy', 'spicy'].includes(k) ? ' warn' : '')
  const allTags = new Set(menu.flatMap((x) => x.items.flatMap((i) => i.tags)))
  const filters = [['veg', allTags.has('veg') || allTags.has('vegan')], ['vegan', allTags.has('vegan')], ['gf', allTags.has('gf')], ['nonuts', allTags.has('nuts')]].filter((f) => f[1]).map((f) => f[0])
  const dishHtml = (it, si, ii) => `<article class="dish" data-k="${si}.${ii}" data-t="${it.tags.join(' ')}" data-n="${esc(it.name)}" data-p="${priceValue(it.price) ?? ''}">
<div class="drow"><h4>${esc(it.name)}</h4>${it.price ? `<span class="price">${esc(priceLabel(it.price, currency))}</span>` : ''}</div>${it.desc ? `<p class="ddesc">${esc(it.desc)}</p>` : ''}
<div class="dfoot"><span class="tags">${it.tags.map((k) => `<span class="tg${tagClass(k)}">${esc(t.tags[k])}</span>`).join('')}</span><span class="dbtns">${it.video ? `<button class="watch" type="button" data-v="${esc(it.video)}"><span class="qt" aria-hidden="true"></span>${esc(t.watch)}<span class="vh"> ${esc(it.name)}</span></button>` : ''}<button class="add" type="button" data-k="${si}.${ii}" aria-label="${esc(t.addLabel(it.name))}">${esc(t.add)}</button></span></div></article>`
  const menuHtml = isMenu ? `<section class="menu" id="menu" aria-labelledby="mh"><h2 id="mh">${esc(t.menu)}</h2>
${menu.filter((x) => x.name).length > 1 ? `<nav class="mcats" aria-label="${esc(t.menu)}">${menu.map((x, si) => (x.name ? `<a href="#ms${si}">${esc(x.name)}</a>` : '')).join('')}</nav>` : ''}
${filters.length ? `<div class="mfil" role="group" aria-label="${esc(t.filterLabel)}">${filters.map((f) => `<button class="f" type="button" data-f="${f}" aria-pressed="false">${esc(t.filters[f])}</button>`).join('')}</div>` : ''}
<p class="mnote">${esc(t.allergy)}</p>
${menu.map((x, si) => `<div class="msec" id="ms${si}">${x.name ? `<h3>${esc(x.name)}</h3>` : ''}${x.items.map((it, ii) => dishHtml(it, si, ii)).join('')}</div>`).join('\n')}
<p class="mnote" id="mnone" hidden>${esc(t.noMatch)}</p></section>
<div class="obar" id="obar" hidden><button class="obtn" id="oopen" type="button" aria-haspopup="dialog"></button></div>
<div class="sheet ord" id="osheet" role="dialog" aria-modal="true" aria-labelledby="oh" hidden><div class="sbox">
<button class="x" id="ox" type="button" aria-label="${esc(t.close)}">×</button>
<h2 id="oh">${esc(t.orderTitle)}</h2><p class="ssub">${esc(card.whatsapp ? t.orderHint : t.orderHintNoWa)}</p>
<ul class="olist" id="olist"></ul><p class="otot" id="otot" hidden></p>
${card.whatsapp ? `<a class="send" id="osend" href="${esc(go('order'))}" target="_blank" rel="noopener">${esc(t.orderSend)}</a>` : ''}
<div class="salt"><button class="again" id="oclear" type="button">${esc(t.orderClear)}</button></div>
</div></div>` : ''

  const hello = returning
    ? `<span class="hi">${esc(t.welcome(card.greeting))}</span>${firstSeen ? `<span class="since">${esc(t.since(firstSeen))}</span>` : ''}`
    : card.greeting ? `<span class="hi">${esc(t.hi)} ${esc(card.greeting)} 👋</span>` : ''

  const html = `<!doctype html>
<!-- ${product.name} · (c) 2026 ${BRAND.owner}. All rights reserved. Powered by ${BRAND.poweredBy}. -->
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
.stage{position:relative;width:100%;max-width:460px;aspect-ratio:9/16;max-height:${isMenu ? `min(calc(100dvh - ${actions.length ? 260 : 190}px),58dvh)` : `calc(100dvh - ${actions.length ? 260 : 190}px)`};border-radius:22px;overflow:hidden;background:#000;box-shadow:0 0 0 1px #24242a,0 20px 60px rgba(0,0,0,.5)}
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
${sheet || isMenu ? SHEET_CSS : ''}
${isMenu ? MENU_CSS : ''}
${holo ? HOLO_CSS : ''}
.over:focus-visible,.lang:focus-visible,.cta:focus-visible,.act:focus-visible,.soc:focus-visible,.again:focus-visible,.lead summary:focus-visible,.send:focus-visible,.lead input:focus-visible,.lead textarea:focus-visible{outline:3px solid #fff;outline-offset:3px}
footer{margin-top:auto;padding-top:16px;text-align:center;color:var(--soft);font-size:12.5px;max-width:460px}
footer a{color:var(--soft)}
@media (prefers-reduced-motion:no-preference){.btn{animation:pulse 2s ease-in-out infinite}@keyframes pulse{50%{transform:scale(1.04)}}}
</style></head><body${holo ? ' class="holo"' : ''}>
<header><h1>${esc(title)}</h1>${isMenu ? `<span class="hl"><a class="lang" href="#menu">${esc(t.menuJump)}</a>` : ''}${hasOther ? `<a class="lang" href="${esc(switchHref)}" lang="${other}">${esc(t.switchTo)}</a>` : ''}${isMenu ? '</span>' : ''}</header>
${card.note ? `<p class="note">${esc(card.note)}</p>` : ''}
<div class="stage">
<video id="v" playsinline preload="metadata"${poster ? ` poster="${esc(poster)}"` : ''} src="${esc(mainSrc)}"></video>
<button class="over" id="o" type="button" aria-label="${esc(t.play)}">
${hello}
<span class="btn"><span class="tri" aria-hidden="true"></span>${esc(t.play)}</span>
</button>
${actions.length ? `<div class="end" id="end" hidden><h2>${esc(t.thanksWatching)}</h2><nav class="acts" aria-label="${esc(title)}">${actions.map(tile).join('')}</nav><button class="again" id="again" type="button">${esc(t.again)}</button></div>` : ''}
</div>
${dishClips ? `<button class="again dback" id="dback" type="button" hidden>${esc(t.dishBack)}</button>` : ''}
${holo ? `<button class="room" id="room" type="button" aria-pressed="false">${esc(t.roomOn)}</button><p class="rhint" id="roommsg" role="status" hidden></p>` : ''}
${tiles}
${replyHint}
${menuHtml}
${ask}
${cta ?`<a class="cta" href="${esc(go('cta'))}" rel="noopener">${esc(cta.label)}</a>` : ''}
${socials.length ? `<div class="socials"><span>${esc(t.follow)}</span>${socials.map((k) => `<a class="soc" href="${esc(go(k))}" target="_blank" rel="noopener">${esc(SOCIALS[k].label)}</a>`).join('')}</div>` : ''}
${lead ? `<details class="lead" id="lead"><summary>${esc(isMenu ? t.guestList : t.leadOpen)}</summary>
<form id="lf" novalidate>
<label>${esc(t.fName)}<input name="fullname" autocomplete="name" maxlength="80" required></label>
<label>${esc(t.fPhone)}<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="30" dir="ltr"></label>
<label>${esc(t.fEmail)}<input name="email" type="email" autocomplete="email" maxlength="120" dir="ltr"></label>
<label>${esc(t.fMessage)}<textarea name="message" maxlength="500"></textarea></label>
<div class="hp" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
<label class="agree"><input name="consent" type="checkbox"><span>${esc(t.consent(owner))}</span></label>
<button class="send" type="submit">${esc(t.send)}</button>
</form><p class="msg" id="lm" role="status" aria-live="polite"></p></details>` : ''}
${sheet}
<footer><p>${esc(t.privacy)} ${esc(t.privacyVisit)}${holo ? ` ${esc(t.roomPrivacy)}` : ''}${lead ? ` ${esc(t.privacyLead)}` : ''}</p><p><a href="${esc(product.url)}?src=player"><bdi>${esc(product.name)}</bdi></a> ${esc(t.by)} <bdi>${esc(BRAND.owner)}</bdi> · ${esc(t.powered)} <a href="${esc(BRAND.poweredByUrl)}" target="_blank" rel="noopener"><bdi>${esc(BRAND.poweredBy)}</bdi></a></p></footer>
<script>
(function(){var v=document.getElementById('v'),o=document.getElementById('o'),e=document.getElementById('end');
var GO=${js(goBase)},Q=${js(goQs)},TRACK=${!preview},played=false,watched=false,cur=-1,gate=null;
function ping(a){if(!TRACK||!navigator.sendBeacon)return;try{navigator.sendBeacon(GO+a+Q)}catch(x){}}
function start(){o.hidden=true;v.controls=true;v.muted=false;var p=v.play();if(p&&p.catch)p.catch(function(){o.hidden=false})}
o.addEventListener('click',function(){if(gate&&gate())return;start()});
v.addEventListener('play',function(){if(e)e.hidden=true;if(cur<0&&!played){played=true;ping('play')}});
v.addEventListener('ended',function(){v.controls=true;if(cur>=0)return;if(!watched){watched=true;ping('watched')}if(e){e.hidden=false;var f=e.querySelector('a');if(f)f.focus()}});
var ag=document.getElementById('again');if(ag)ag.addEventListener('click',function(){e.hidden=true;v.currentTime=0;v.play()});
${qa.length || dishClips ? `var MAIN=${js({ src: mainSrc, poster: poster || '' })};` : ''}
${qa.length ? `// Ask the Card: answers are in the page; a clip swaps into the player.
var QA=${js(qa)},box=document.getElementById('ans');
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
${isMenu ? `// Talking menu: filters, dish clips and the order (kept on this phone).
(function(){var mn=document.getElementById('menu'),dishes=mn.querySelectorAll('.dish'),secs=mn.querySelectorAll('.msec'),none=document.getElementById('mnone'),on={};
function apply(){var any=false;
 Array.prototype.forEach.call(dishes,function(d){var t=' '+d.getAttribute('data-t')+' ',ok=!(on.veg&&t.indexOf(' veg ')<0&&t.indexOf(' vegan ')<0)&&!(on.vegan&&t.indexOf(' vegan ')<0)&&!(on.gf&&t.indexOf(' gf ')<0)&&!(on.nonuts&&t.indexOf(' nuts ')>=0);d.hidden=!ok;if(ok)any=true});
 Array.prototype.forEach.call(secs,function(x){x.hidden=!x.querySelector('.dish:not([hidden])')});none.hidden=any}
Array.prototype.forEach.call(mn.querySelectorAll('.f'),function(b){b.addEventListener('click',function(){var k=b.getAttribute('data-f');on[k]=!on[k];b.setAttribute('aria-pressed',on[k]?'true':'false');apply()})});
${dishClips ? `var dbk=document.getElementById('dback');
function toMain(){cur=-1;v.pause();v.src=MAIN.src;if(MAIN.poster)v.setAttribute('poster',MAIN.poster);v.controls=false;o.hidden=false;dbk.hidden=true}
Array.prototype.forEach.call(mn.querySelectorAll('.watch'),function(b){b.addEventListener('click',function(){cur=99;if(e)e.hidden=true;o.hidden=true;v.removeAttribute('poster');v.src=b.getAttribute('data-v');v.controls=true;v.muted=false;var p=v.play();if(p&&p.catch)p.catch(function(){});dbk.hidden=false;
 try{v.parentNode.scrollIntoView({behavior:'smooth',block:'start'})}catch(z){}})});
dbk.addEventListener('click',function(){toMain();o.focus()});` : ''}
var M=${js({ code, cur: currency, add: t.add, added: t.added, bar1: t.bar1, barN: t.barN, total: t.total, less: t.less, more: t.more })},KO='tc_order_'+M.code,ORD={};
try{ORD=JSON.parse(localStorage.getItem(KO)||'{}')||{}}catch(z){ORD={}}
var bar=document.getElementById('obar'),ob=document.getElementById('oopen'),os=document.getElementById('osheet'),ol=document.getElementById('olist'),ot=document.getElementById('otot'),send=document.getElementById('osend');
function dish(k){return /^\\d+\\.\\d+$/.test(k)?mn.querySelector('.dish[data-k="'+k+'"]'):null}
function money(n){n=Math.round(n*100)/100;return M.cur+' '+(n%1?n.toFixed(2):String(n))}
function hideO(){os.hidden=true;try{ob.focus()}catch(z){}}
function render(){var n=0,tot=0,priced=true,spec=[];ol.textContent='';
 Object.keys(ORD).forEach(function(k){var q=Math.min(20,+ORD[k]||0),d=dish(k);if(!d||q<1){delete ORD[k];return}
  ORD[k]=q;var p=d.getAttribute('data-p'),nm=d.getAttribute('data-n');n+=q;if(p)tot+=q*Number(p);else priced=false;spec.push(k+':'+q);
  var li=document.createElement('li'),s=document.createElement('span'),qb=document.createElement('span');s.textContent=nm;qb.className='qty';
  [['-1','−',M.less],[0],['1','+',M.more]].forEach(function(x){if(!x[1]){var b=document.createElement('b');b.textContent=q;qb.appendChild(b);return}
   var bt=document.createElement('button');bt.type='button';bt.textContent=x[1];bt.setAttribute('aria-label',x[2]+': '+nm);bt.setAttribute('data-k',k);bt.setAttribute('data-d',x[0]);qb.appendChild(bt)});
  li.appendChild(s);li.appendChild(qb);ol.appendChild(li)});
 Array.prototype.forEach.call(mn.querySelectorAll('.add'),function(b){var q=ORD[b.getAttribute('data-k')]||0;b.className='add'+(q?' in':'');b.textContent=q?M.added.replace('{n}',q):M.add});
 bar.hidden=!n;ob.textContent=(n===1?M.bar1:M.barN.replace('{n}',n))+(priced&&n?' · '+money(tot):'');
 ot.hidden=!(priced&&n);ot.textContent=M.total+': '+money(tot);
 if(send)send.href=GO+'order'+Q+'&items='+encodeURIComponent(spec.join(','));
 if(!n&&!os.hidden)hideO();try{localStorage.setItem(KO,JSON.stringify(ORD))}catch(z){}}
mn.addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('.add');if(!b)return;var k=b.getAttribute('data-k');ORD[k]=Math.min(20,(ORD[k]||0)+1);render()});
ol.addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('button');if(!b)return;var k=b.getAttribute('data-k');ORD[k]=Math.max(0,Math.min(20,(ORD[k]||0)+Number(b.getAttribute('data-d'))));render()});
ob.addEventListener('click',function(){os.hidden=false;try{document.getElementById('ox').focus()}catch(z){}});
document.getElementById('ox').addEventListener('click',hideO);
os.addEventListener('click',function(ev){if(ev.target===os)hideO()});
document.addEventListener('keydown',function(ev){if(ev.key==='Escape'&&!os.hidden)hideO()});
document.getElementById('oclear').addEventListener('click',function(){ORD={};render()});
render()})();` : ''}

var f=document.getElementById('lf'),sw=document.getElementById('swap');if(!f&&!sw)return;
var T=${js({ sending: t.sending, thanks: t.thanks(owner), swapped: t.swapped(who), preview: t.preview, name: t.errName, contact: t.errContact, email: t.errEmail, phone: t.errPhone, consent: t.errConsent, fail: t.errFail })};
var D=${js({ code, l: lang, src, preview, ask: askWhen })};
// A phone that has sent its details isn't asked again (per-browser note).
var KEY='tc_lead_'+D.code,sent=false;try{sent=localStorage.getItem(KEY)==='1'}catch(z){}
function remember(){sent=true;if(D.preview)return;try{localStorage.setItem(KEY,'1')}catch(z){}}
function sayer(m){return function(c,s){m.className='msg'+(c?' '+c:'');m.textContent=s}}
// The same checks as /api/talk/lead; returns the body to send, or null.
function check(form,say){var x=form.elements,ph=x.phone.value.trim(),em=x.email.value.trim();
 if(!x.fullname.value.trim()){say('err',T.name);x.fullname.focus();return null}
 if(!ph&&!em){say('err',T.contact);x.phone.focus();return null}
 if(ph&&!/^[+()\\d\\s.-]{6,30}$/.test(ph)){say('err',T.phone);x.phone.focus();return null}
 if(em&&!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(em)){say('err',T.email);x.email.focus();return null}
 if(!x.consent.checked){say('err',T.consent);x.consent.focus();return null}
 return{code:D.code,l:D.l,src:D.src,preview:D.preview,name:x.fullname.value,phone:ph,email:em,message:x.message?x.message.value:'',consent:true,website:x.website.value}}
function post(body,done,failed){fetch('/api/talk/lead',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive:true})
 .then(function(r){return r.json().catch(function(){return{}}).then(function(j){return{ok:r.ok&&j.ok,j:j}})})
 .then(function(r){if(r.ok)done(r.j);else failed(r.j.error)}).catch(function(){failed('fail')})}
if(f)f.addEventListener('submit',function(ev){ev.preventDefault();var say=sayer(document.getElementById('lm')),b=f.querySelector('.send'),body=check(f,say);if(!body)return;body.kind='form';
 b.disabled=true;say('',T.sending);post(body,function(j){remember();f.hidden=true;say('done',j.preview?T.preview:T.thanks)},function(er){b.disabled=false;say('err',T[er]||T.fail)})});
if(!sw)return;
var sf=document.getElementById('sf'),sm=sayer(document.getElementById('sm')),sb=sf.querySelector('.send'),just=document.getElementById('sjust'),skip=document.getElementById('sskip'),last=null,mode='swap';
function show(m,from){mode=m;last=from||null;sw.className='sheet '+m;sw.hidden=false;sm('','');sb.disabled=false;setTimeout(function(){try{sf.elements.fullname.focus()}catch(z){}},60)}
function hide(){sw.hidden=true;if(last)try{last.focus()}catch(z){}}
document.getElementById('swx').addEventListener('click',hide);
sw.addEventListener('click',function(ev){if(ev.target===sw)hide()});
document.addEventListener('keydown',function(ev){if(ev.key==='Escape'&&!sw.hidden)hide()});
// Before the video (askDetails before/required): the play button opens the sheet first.
if(D.ask==='before'||D.ask==='required')gate=function(){if(sent)return false;show('scan',o);return true};
if(skip)skip.addEventListener('click',function(){hide();start()});
// Save contact: swap contacts first.
Array.prototype.forEach.call(document.querySelectorAll('a[data-a="save"]'),function(a){a.addEventListener('click',function(ev){if(sent)return;ev.preventDefault();show('swap',a)})});
sf.addEventListener('submit',function(ev){ev.preventDefault();var body=check(sf,sm);if(!body)return;body.kind=mode;
 // Before the video: play now (this tap allows sound) and send alongside.
 // Not asked again on this visit; the phone keeps the note only once it's sent.
 if(mode==='scan'){sent=true;hide();start();post(body,remember,function(){sent=false});return}
 sb.disabled=true;sm('',T.sending);
 post(body,function(j){remember();sm('done',j.preview?T.preview:T.swapped);if(just)setTimeout(function(){location.href=just.href},900)},function(er){sb.disabled=false;sm('err',T[er]||T.fail)})});
})();
</script>
${holo ? `<script>${HOLO_JS(t)}</script>` : ''}
</body></html>`
  return new Response(html, { status: 200, headers: setCookie ? { ...HEADERS, 'Set-Cookie': setCookie } : HEADERS })
}
