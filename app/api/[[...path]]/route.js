import { MongoClient } from 'mongodb';
import { v4 as uuidv4 } from 'uuid';
import { isSpamRepo, classifyContentType, isJunkListing, TOOLS_ONLY, NOT_WITHDRAWN } from '../../../lib/catalog-gates';
import { tokenize as tokenizeSearch, queryForms, exactMatchFilter, rankSearchMatches } from '../../../lib/search-tokens';
import { rateLimit } from '../../../lib/rate-limit';
import { TEMPLATES, matchTemplate } from '../../../lib/templates';
import { screenSubmission } from '../../../lib/content-safety';
import { pickDailyFromDb } from '../../../lib/newsletter-pick';
import { sendEmail, unsubscribeUrl, verifyUnsubscribeToken, startConfirmation, SENDABLE, normalizeEmail } from '../../../lib/email';
import { redactAgent, stripPrivateFields, verifyUnlockToken, readUnlockToken } from '../../../lib/agent-access';
import { getStripe } from '../../../lib/stripe';
import { refundDealPurchases } from '../../../lib/deal-refunds';

// Next 14 caches every fetch() in a route handler by default ("auto cache"),
// including the GitHub, Groq and Resend calls below. Each cache miss is a
// write to Vercel's ISR store (billed per 8 KB), and these calls almost never
// hit: the star-refresh job sends a per-run GitHub token (new cache key every
// run) and the LLM calls carry unique bodies. That was most of the Hobby-plan
// ISR-write overage (usage window Aug 25 -> Sep 24, 2026). Nothing here needs
// caching, so default fetch() to no-store; an explicit cache option still wins.
export const fetchCache = 'default-no-store';

// Explicit timeouts so a slow/unreachable Atlas connection fails fast with a
// clear error instead of hanging the serverless function (and, at build
// time, hanging Next.js static generation) indefinitely.
const client = new MongoClient(process.env.MONGO_URL, {
  serverSelectionTimeoutMS: 8000,
  connectTimeoutMS: 8000,
});
let db;

async function connectDB() {
  if (!db) {
    await client.connect();
    db = client.db(process.env.DB_NAME || 'workflowstacks');
    // Enforce uniqueness at the DB level so duplicate repos are impossible
    try {
      await db.collection('skills').createIndex(
        { github_url: 1 },
        { unique: true, sparse: true }
      );
      // Covers the /api/skills default query (published + category filter,
      // sorted by stars) so it's an index scan instead of a full collection
      // scan + in-memory sort on every homepage/library load.
      await db.collection('skills').createIndex(
        { published: 1, category: 1, github_stars: -1 }
      );
      // The category-less case (browsing "all" categories, the default
      // /skills load) can't use the compound index above for the sort —
      // without this, that query fell back to an in-memory sort over the
      // full published set, which took ~90s once the catalog passed ~2k
      // docs and blew past the SSR fetch timeout (page silently rendered
      // as empty).
      await db.collection('skills').createIndex(
        { published: 1, github_stars: -1 }
      );
    } catch (e) {
      console.log('Index note:', e.message);
    }
  }
  return db;
}

// Admin guard for mutating/expensive endpoints. Accepts the secret via the
// x-admin-secret header or ?secret=. Fail-open only if ADMIN_SECRET is unset.
function requireAdmin(request) {
  const secret = process.env.ADMIN_SECRET;
  // Header-only — query params leak into access logs / browser history / Referer.
  const provided = request.headers.get('x-admin-secret');
  // Fail CLOSED: if the secret isn't configured, deny (don't expose expensive ops).
  if (!secret || provided !== secret) {
    return Response.json({ error: 'Unauthorized — admin secret required' }, { status: 401 });
  }
  return null;
}

const ADMIN_PATHS = ['/ingest', '/reclassify', '/dedupe', '/seed-packs', '/cleanup', '/seed-deals', '/seed-affiliate-deals', '/approve-deals', '/refresh-stars', '/creator-applications', '/creator-applications/approve', '/newsletter/send', '/find-creators', '/creator-leads', '/publish-category', '/add-skill', '/audit-log', '/admin-overview', '/skill-update', '/subscribers', '/newsletter/preview', '/newsletter/sends', '/creator-outreach/send', '/creator-leads/update', '/search-trends', '/auto-discover-from-searches', '/backfill-slugs', '/dfy-requests', '/dfy-request/update', '/dfy-stats', '/deals/all', '/deal-update', '/security/dns-check', '/security/audit-summary', '/security/run-now', '/newsletter/send-hot', '/newsletter/notify-featured'];

// Audit log — capture every admin action for security visibility.
// Append-only collection: audit_logs { id, path, method, ip, ua, at }
async function logAdmin(request, db, action) {
  try {
    const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown'
    const ua = (request.headers.get('user-agent') || '').slice(0, 200)
    await db.collection('audit_logs').insertOne({
      id: uuidv4(),
      action,
      ip: ip.split(',')[0].trim(),
      ua,
      at: new Date(),
    })
  } catch {} // never throw — logging is best-effort
}

// Rate limiter moved to lib/rate-limit.js so the standalone route files
// (recommend-skills, search-skills) can share it.

// User input must never reach $regex raw — crafted patterns can trigger
// catastrophic backtracking (DoS) or match-everything queries.
function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ─────────────────────────────────────────────────────────────────
// Security monitoring layer — DNS drift + admin auth anomaly
// ─────────────────────────────────────────────────────────────────

// Frozen baseline of what the email/domain DNS SHOULD look like.
// Drift from this set is treated as a security signal (DNS hijack, accidental
// deletion, attacker tampering). Update intentionally when records change.
const DNS_BASELINE = {
  domain: 'workflowstacks.com',
  mx: [
    { priority: 10, value: 'mx1.improvmx.com' },
    { priority: 20, value: 'mx2.improvmx.com' },
  ],
  spfMustInclude: ['spf.improvmx.com', '_spf.resend.com'],
  dmarcMustStartWith: 'v=DMARC1',
  alias: 'cname.vercel-dns-017.com',
}

// DNS-over-HTTPS lookup (Vercel functions can't shell out to nslookup).
async function dohResolve(name, type) {
  const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`, {
    headers: { Accept: 'application/dns-json' },
    next: { revalidate: 0 },
  })
  if (!r.ok) throw new Error(`DoH ${type} ${name} → ${r.status}`)
  const j = await r.json()
  return Array.isArray(j.Answer) ? j.Answer.map((a) => a.data) : []
}

// Returns { ok, drift: [...] } — drift items describe what changed vs baseline.
async function checkDnsBaseline() {
  const drift = []
  const d = DNS_BASELINE.domain
  try {
    // MX
    const mxRaw = await dohResolve(d, 'MX')
    const liveMx = mxRaw.map((s) => {
      const m = s.match(/^(\d+)\s+(.+?)\.?$/)
      return m ? { priority: parseInt(m[1], 10), value: m[2].toLowerCase() } : null
    }).filter(Boolean).sort((a, b) => a.priority - b.priority)
    const want = DNS_BASELINE.mx.slice().sort((a, b) => a.priority - b.priority)
    if (liveMx.length !== want.length) drift.push({ type: 'MX', issue: 'count_mismatch', expected: want.length, actual: liveMx.length, live: liveMx })
    else for (let i = 0; i < want.length; i++) {
      if (liveMx[i].priority !== want[i].priority || liveMx[i].value !== want[i].value) {
        drift.push({ type: 'MX', issue: 'record_mismatch', expected: want[i], actual: liveMx[i] })
      }
    }

    // SPF (TXT @ — quoted strings from DoH)
    const txtRoot = (await dohResolve(d, 'TXT')).map((s) => s.replace(/^"|"$/g, ''))
    const spf = txtRoot.find((t) => t.startsWith('v=spf1'))
    if (!spf) drift.push({ type: 'SPF', issue: 'missing', expected: DNS_BASELINE.spfMustInclude })
    else for (const must of DNS_BASELINE.spfMustInclude) {
      if (!spf.includes(must)) drift.push({ type: 'SPF', issue: 'missing_include', expected: must, actual: spf })
    }

    // DMARC (TXT _dmarc)
    const dmarcTxt = (await dohResolve(`_dmarc.${d}`, 'TXT')).map((s) => s.replace(/^"|"$/g, ''))
    const dmarc = dmarcTxt.find((t) => t.startsWith(DNS_BASELINE.dmarcMustStartWith))
    if (!dmarc) drift.push({ type: 'DMARC', issue: 'missing', expected: DNS_BASELINE.dmarcMustStartWith })

    return { ok: drift.length === 0, drift, checkedAt: new Date().toISOString(), live: { mx: liveMx, spf, dmarc: dmarc || null } }
  } catch (e) {
    return { ok: false, drift: [{ type: 'LOOKUP', issue: 'doh_failed', message: e.message }], checkedAt: new Date().toISOString() }
  }
}

// Aggregate audit_logs for anomaly signals.
async function auditAnomalyCheck(db) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const logs = await db.collection('audit_logs').find({ at: { $gte: since } }).toArray()
  const totalEvents = logs.length
  const uniqueIps = new Set(logs.map((l) => l.ip || 'unknown')).size
  const denied = logs.filter((l) => l.action && l.action.startsWith('DENIED')).length
  const byIp = {}
  for (const l of logs) byIp[l.ip] = (byIp[l.ip] || 0) + 1
  const topIp = Object.entries(byIp).sort((a, b) => b[1] - a[1])[0] || ['none', 0]

  // Anomaly thresholds — tune as we learn normal patterns.
  const flags = []
  if (denied >= 5) flags.push({ severity: 'high', signal: 'auth_brute_force', detail: `${denied} denied admin attempts in 24h` })
  if (topIp[1] >= 200) flags.push({ severity: 'medium', signal: 'ip_volume_spike', detail: `${topIp[0]} made ${topIp[1]} admin requests in 24h` })
  if (uniqueIps >= 10) flags.push({ severity: 'low', signal: 'unusual_ip_diversity', detail: `${uniqueIps} distinct IPs hit admin in 24h (usually 1-2)` })

  return { ok: flags.length === 0, totalEvents, uniqueIps, denied, topIp: { ip: topIp[0], count: topIp[1] }, flags, windowStart: since.toISOString() }
}

// Log a denied admin attempt so brute force shows up in audit_logs.
async function logAdminDenied(request, db, action) {
  try {
    const ip = (request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown').split(',')[0].trim()
    const ua = (request.headers.get('user-agent') || '').slice(0, 200)
    await db.collection('audit_logs').insertOne({ id: uuidv4(), action: `DENIED ${action}`, ip, ua, at: new Date() })
  } catch {}
}

// Send a security alert via Resend. Fails silently — never throws.
async function sendSecurityAlert(subject, body) {
  if (!process.env.RESEND_API_KEY) return { sent: false, reason: 'no_resend_key' }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'WorkflowStacks Security <hello@workflowstacks.com>',
        to: ['rahul@workflowstacks.com'],
        subject: `[SECURITY] ${subject}`,
        text: body,
      }),
    })
    return { sent: r.ok, status: r.status }
  } catch (e) {
    return { sent: false, reason: e.message }
  }
}

// Slug generation — Pattern C (name-first, owner-name on collision).
// Lowercase, hyphens, no diacritics/emoji, max 60 chars on a word boundary.
function slugify(raw) {
  if (!raw) return ''
  let s = String(raw).toLowerCase()
    // Strip emoji and pictographs
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    // Replace non-alphanumeric with hyphens (keep dots+digits in things like llama.cpp -> llama-cpp)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (s.length <= 60) return s
  // Truncate at a hyphen boundary so we never end mid-word
  const cut = s.slice(0, 60)
  const last = cut.lastIndexOf('-')
  return last > 30 ? cut.slice(0, last) : cut
}

// Pick a unique slug for a skill, deferring to the DB to check collisions.
// Order: name → owner-name → owner-name-2 → owner-name-3 …
async function uniqueSlug(database, name, owner, currentId = null) {
  const base = slugify(name)
  if (!base) return slugify(owner + '-' + (currentId || 'skill')) || ('skill-' + Date.now())
  // Try base first
  const baseHit = await database.collection('skills').findOne({ slug: base, id: { $ne: currentId } })
  if (!baseHit) return base
  // Try owner-base
  const ownerSlug = owner ? slugify(owner + '-' + name) : null
  if (ownerSlug) {
    const ownerHit = await database.collection('skills').findOne({ slug: ownerSlug, id: { $ne: currentId } })
    if (!ownerHit) return ownerSlug
    // Try owner-base-2, -3, …
    for (let i = 2; i < 50; i++) {
      const candidate = ownerSlug + '-' + i
      const hit = await database.collection('skills').findOne({ slug: candidate, id: { $ne: currentId } })
      if (!hit) return candidate
    }
  }
  // Last resort fallback
  return base + '-' + Date.now().toString(36).slice(-4)
}

function tooLong(obj, limits = { email: 254, default: 2000 }) {
  for (const [k, v] of Object.entries(obj || {})) {
    if (typeof v !== 'string') continue
    const max = limits[k] || limits.default
    if (v.length > max) return `${k} too long (max ${max})`
  }
  return null
}

// Build GitHub API headers (token optional — works on free unauthenticated tier)
function ghHeaders(accept = 'application/vnd.github+json', token = process.env.GITHUB_TOKEN) {
  const headers = {
    'Accept': accept,
    'User-Agent': 'WorkflowStacks'
  };
  if (token) {
    headers['Authorization'] = `token ${token}`;
  }
  return headers;
}

// Enhanced GitHub scraper - trending, maintained, founder-relevant repos
// opts: { limit, sort ('updated'|'stars'), sinceDays } — defaults pull the NEWEST content.
async function scrapeGitHub(topicQueries, opts = {}) {
  const { limit = 8, sort = 'updated', sinceDays = 120 } = typeof opts === 'number' ? { limit: opts } : opts;
  const skills = [];
  const seenRepos = new Set(); // Avoid duplicates
  const hasToken = !!process.env.GITHUB_TOKEN;
  // Only fetch READMEs when authenticated — keeps us under the 60 req/hr free limit
  const fetchReadmes = hasToken;

  // Dynamic recency window relative to NOW so it never goes stale
  const cutoff = new Date(Date.now() - sinceDays * 86400000).toISOString().slice(0, 10);
  const ghSort = sort === 'stars' ? 'stars' : 'updated'; // 'updated' = freshest first

  for (const queryConfig of topicQueries) {
    try {
      const { query, category, minStars = 50 } = queryConfig;

      // "pushed" within a rolling window = recently active/trending repos
      const dateFilter = `pushed:>=${cutoff}`;
      const searchQuery = `${query} ${dateFilter} stars:>${minStars}`;

      const response = await fetch(
        `https://api.github.com/search/repositories?q=${encodeURIComponent(searchQuery)}&sort=${ghSort}&order=desc&per_page=${limit}`,
        { headers: ghHeaders() }
      );

      if (!response.ok) {
        console.log(`GitHub API error for ${query}: ${response.status}`);
        // Back off harder on rate-limit so remaining queries can still succeed
        if (response.status === 403) await new Promise(r => setTimeout(r, 2000));
        continue;
      }

      const data = await response.json();

      for (const repo of data.items || []) {
        // Skip duplicates and archived repos
        if (seenRepos.has(repo.full_name) || repo.archived) continue;
        seenRepos.add(repo.full_name);

        // Trust gate: never list fork-farms or account-automation spam
        if (isSpamRepo(repo)) continue;

        // Fetch README only when we have a token; otherwise fall back to description
        let readmePreview = repo.description || '';
        if (fetchReadmes) {
          try {
            const readmeResponse = await fetch(
              `https://api.github.com/repos/${repo.full_name}/readme`,
              { headers: ghHeaders('application/vnd.github.raw+json') }
            );
            if (readmeResponse.ok) {
              const readmeText = await readmeResponse.text();
              readmePreview = readmeText.substring(0, 600);
            }
          } catch (e) {
            console.log('Error fetching README:', e.message);
          }
        }

        // Calculate popularity score (0-100)
        const daysSinceUpdate = (Date.now() - new Date(repo.updated_at)) / (1000 * 60 * 60 * 24);
        const recencyBonus = daysSinceUpdate < 7 ? 20 : daysSinceUpdate < 30 ? 10 : 0;
        const starScore = Math.min(50, (repo.stargazers_count / 1000) * 10);
        const forkScore = Math.min(20, (repo.forks_count / 100) * 10);
        const popularityScore = starScore + forkScore + recencyBonus;

        const skill = {
          id: uuidv4(),
          name: repo.name,
          description: repo.description || 'No description available',
          category: category,
          content_type: classifyContentType(repo),
          price: 0,
          source_url: repo.html_url,
          github_url: repo.html_url,
          github_stars: repo.stargazers_count,
          github_forks: repo.forks_count,
          github_topics: repo.topics || [],
          popularity_score: parseFloat(popularityScore.toFixed(2)),
          creator: repo.owner.login,
          creator_type: repo.owner.type,
          creator_avatar: repo.owner.avatar_url,
          is_premium: false,
          readme_preview: readmePreview,
          language: repo.language,
          last_updated: new Date(repo.updated_at),
          created_at: new Date(repo.created_at),
          updated_at: new Date(repo.updated_at),
          added_at: new Date() // when this skill entered the marketplace (powers "New")
        };

        skills.push(skill);
      }
      
      // Delay between queries to respect the search rate limit (10/min unauthenticated)
      await new Promise(resolve => setTimeout(resolve, process.env.GITHUB_TOKEN ? 300 : 1500));

    } catch (error) {
      console.error(`Error scraping query ${queryConfig.query}:`, error.message);
    }
  }

  return skills;
}

// Fallback prettifier for skills whose AI-rewritten title_human hasn't landed yet.
// Cleans hyphens/underscores, fixes obvious all-caps acronyms, title-cases — so
// "GitHubDaily" stays as-is, "applied-ml" → "Applied ML", "google-ads-mcp" →
// "Google Ads MCP". Never overrides an existing title_human.
const COMMON_ACRONYMS = new Set(['mcp', 'ai', 'llm', 'cli', 'sdk', 'api', 'ui', 'ux', 'ml', 'cv', 'nlp', 'rag', 'os', 'db', 'qa', 'seo', 'aeo', 'geo', 'crm', 'cms', 'pdf', 'aws', 'gcp', 'http', 'json', 'yaml', 'sql']);
function prettyName(raw) {
  if (!raw) return '';
  // Preserve known good styling (camelCase, mixed case with internal caps, dotted names like llama.cpp).
  if (/[a-z][A-Z]/.test(raw) || /\./.test(raw)) return raw;
  return raw
    .replace(/[-_]+/g, ' ')
    .split(' ')
    .map((w) => {
      const lw = w.toLowerCase();
      if (COMMON_ACRONYMS.has(lw)) return lw.toUpperCase();
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(' ')
    .trim();
}
function prettyDesc(raw) {
  if (!raw) return '';
  // Strip leading emoji + whitespace; capitalize first letter; trim CJK-only filler.
  let s = raw.replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\s]+/u, '').trim();
  if (!s) return raw;
  s = s.charAt(0).toUpperCase() + s.slice(1);
  return s.length > 200 ? s.slice(0, 197) + '…' : s;
}
// Fields only the single-skill detail view needs — excluded from list/catalog
// queries (they're large free-text blobs and were being fetched+serialized
// for every skill on every /skills page load, then discarded client-side).
// NOTE: use_guide is deliberately kept — app/sitemap.js's quality gate reads
// it (guideRichness()) from these same list responses; it's a small
// structured object, not a free-text blob like the ones excluded here.
const LIST_PROJECTION = {
  readme_preview: 0, description_original: 0, name_original: 0, rewritten_at: 0,
  codeflow: 0, // detail-page only (several KB per skill)
};

// Older rewritten descriptions froze template filler into prose: a trailing
// "168k GitHub stars." / "70k+ stars." / "Popular." sentence (a number that
// goes stale the day it is written — stars are already structured metadata on
// every card) and a generic "For founders ..." audience line stamped on a
// Docker updater and a trading bot alike. Scrub both at read time so every
// surface (site, MCP search_skills, llms.txt) stops repeating them, without a
// catalog rewrite.
const STAR_SENTENCE = /(^|\.\s+)(?:[^.]{0,40}?\b(?:backed by|with)\s+)?[\d.,]+k?\+?\s+(?:GitHub\s+)?stars\.?(?=\s|$)/gi;
const FILLER_SENTENCE = /(^|\.\s+)(?:Popular|For (?:busy )?founders[^.]{0,60})\.(?=\s|$)/gi;
// Mid-sentence variants the live catalog actually shows: ", with 191k+ GitHub
// stars" / ", backed by 31k+ GitHub stars" and "platform for founders, with".
const STAR_CLAUSE = /,?\s*(?:backed by|with|boasting|and)\s+(?:over\s+)?[\d.,]+k?\+?\s+(?:GitHub\s+)?stars(?=[,.;]|\s|$)/gi;
const FOUNDER_CLAUSE = /\s+for (?:busy |startup |indie )?founders(?=[,.;]|\s+with\b)/gi;
function scrubBoilerplate(desc) {
  if (!desc || typeof desc !== 'string') return desc;
  const out = desc
    .replace(STAR_SENTENCE, (m, lead) => (lead === '' ? '' : '.'))
    .replace(FILLER_SENTENCE, (m, lead) => (lead === '' ? '' : '.'))
    .replace(STAR_CLAUSE, '')
    .replace(FOUNDER_CLAUSE, '')
    .replace(/,\s*([.;])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/\.\s*\./g, '.')
    .trim();
  return out || desc;
}

// Apply to a skills array — adds title_human/description_human ONLY if missing.
function applyFallback(skills) {
  return (skills || []).map((s) => ({
    ...s,
    title_human: s.title_human || prettyName(s.name),
    description_human: scrubBoilerplate(s.description_human) || prettyDesc(s.description),
  }));
}

// ---------------------------------------------------------------------------
// Newsletter growth loop — shared pieces behind the weekly digest, the public
// /hot and /newsletter/issues endpoints, the README badge, the welcome email
// and the featured-creator notifications. One definition of "hot" so every
// surface (email, homepage strip, /hot page, badge) agrees.
// ---------------------------------------------------------------------------
const SITE = 'https://workflowstacks.com';

// Sources a signup may claim. Whitelisted so the field stays queryable:
// /subscribers reports a per-source breakdown, which is how we learn which
// surface actually converts before investing further in it.
const SUBSCRIBE_SOURCES = [
  'newsletter', 'template-download', 'skill-page', 'footer', 'blog', 'hot-list', 'home',
  'exit-intent', 'best-page', 'creator-share', 'cli', 'mcp', 'switch-weekly', 'newsletter-page',
];

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Tag every email-driven visit so analytics can attribute it to the send.
function withUtm(url, campaign, content = null) {
  try {
    const u = new URL(url);
    u.searchParams.set('utm_source', 'newsletter');
    u.searchParams.set('utm_medium', 'email');
    u.searchParams.set('utm_campaign', campaign);
    if (content) u.searchParams.set('utm_content', content);
    return u.toString();
  } catch { return url; }
}

function fmtCompact(n) {
  const v = Number(n) || 0;
  if (v >= 1e6) return `${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(v >= 1e4 ? 0 : 1)}k`;
  return String(v);
}

function skillPath(s) { return `${SITE}/skills/${s.slug || s.id}`; }
function skillLabel(s) { return s.title_human || s.name || s.slug || ''; }
function skillBlurb(s, max = 110) {
  const b = (s.use_guide && s.use_guide.whatItDoes) || s.description_human || s.description || '';
  return b.length > max ? b.slice(0, max - 3) + '…' : b;
}

// Only what the lists render. Keeps /hot, the stored issue and the homepage
// strip small — stars_history alone is up to 90 entries per skill.
const WEEKLY_FIELDS = {
  _id: 0, id: 1, slug: 1, name: 1, title_human: 1, description: 1, description_human: 1,
  'use_guide.whatItDoes': 1, category: 1, github_stars: 1, github_forks: 1, github_url: 1,
  creator: 1, velocity_7d: 1, velocity_provisional: 1, added_at: 1, last_updated: 1,
};

// Hot = most stars gained in the last 7 days (velocity_7d, written by
// /refresh-stars). Top = most stars overall, minus anything already in Hot.
// Rising = added in the last 30 days, minus anything above.
async function getWeeklyLists(database, { category = null, hotLimit = 5, topLimit = 8, risingLimit = 5 } = {}) {
  const base = { published: { $ne: false }, ...TOOLS_ONLY };
  if (category) base.category = category;
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const col = database.collection('skills');
  const q = (filter, sort, limit) => (limit > 0
    ? col.find(filter, { projection: WEEKLY_FIELDS }).sort(sort).limit(limit).toArray()
    : Promise.resolve([]));
  const [hot, top, rising] = await Promise.all([
    q({ ...base, velocity_7d: { $gt: 0 } }, { velocity_7d: -1, github_stars: -1 }, hotLimit),
    q(base, { github_stars: -1 }, topLimit + hotLimit),
    q({ ...base, added_at: { $gte: thirtyDaysAgo } }, { github_stars: -1 }, risingLimit + hotLimit),
  ]);
  const used = new Set(hot.map((s) => s.id));
  const topOut = top.filter((s) => !used.has(s.id)).slice(0, topLimit);
  topOut.forEach((s) => used.add(s.id));
  const risingOut = rising.filter((s) => !used.has(s.id)).slice(0, risingLimit);
  return { hot, top: topOut, rising: risingOut };
}

function hotShareText(hot) {
  if (!hot.length) return `The fastest-growing open-source AI skills this week, ranked by GitHub star growth: ${SITE}/hot`;
  const lines = hot.slice(0, 5).map((s, i) => `${i + 1}. ${skillLabel(s)} (+${s.velocity_7d}★)`);
  return `🔥 Hottest open-source AI skills this week, ranked by GitHub star growth:\n\n${lines.join('\n')}\n\nFull list + Monday digest: ${SITE}/hot`;
}

function tweetUrl(text, url = null) {
  const u = new URL('https://twitter.com/intent/tweet');
  u.searchParams.set('text', text);
  if (url) u.searchParams.set('url', url);
  return u.toString();
}

// sendEmail lives in lib/email.js: one recipient per call, List-Unsubscribe
// headers on every send, returns { ok, error }.

async function postDiscord(content) {
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url) return false;
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, username: 'WorkflowStacks Hot' }),
      signal: AbortSignal.timeout(8_000),
    });
    return r.ok;
  } catch { return false; }
}

// Why this address is on the list, from the stored `source` field (see
// SUBSCRIBE_SOURCES). Generic when the document predates attribution.
function subscriptionReason(source) {
  const s = String(source || '').trim();
  if (!s) return 'You’re receiving this because you subscribed to WorkflowStacks.';
  if (s === 'template-download') return 'You’re receiving this because you downloaded a WorkflowStacks template and asked for more (source: template-download).';
  if (s === 'fake-door') return 'You’re receiving this because you asked to hear when a WorkflowStacks tool ships (source: fake-door).';
  if (s === 'cli') return 'You’re receiving this because you subscribed from the WorkflowStacks CLI (source: cli).';
  if (s === 'mcp') return 'You’re receiving this because you subscribed through the WorkflowStacks MCP connector (source: mcp).';
  return `You’re receiving this because you subscribed at workflowstacks.com (source: ${escapeHtml(s)}).`;
}

// Shared email footer: forward + share (the cheapest referral loop an email
// has), read online, switch the daily send off, unsubscribe. The unsubscribe
// links carry the signed token from lib/email.js; the page validates it.
function emailFooter(email, { campaign, shareText, shareUrl, readOnlineUrl = null, source = null }) {
  const unsubUrl = unsubscribeUrl(email);
  const weeklyUrl = unsubscribeUrl(email, { mode: 'weekly' });
  const sep = shareUrl.includes('?') ? '&' : '?';
  const fwdUrl = `mailto:?subject=${encodeURIComponent('Worth a look: ' + shareText.split('\n')[0].slice(0, 80))}&body=${encodeURIComponent(shareText + '\n\n' + shareUrl + sep + 'ref=forward')}`;
  const xUrl = tweetUrl(shareText, `${shareUrl}${sep}ref=share`);
  const why = subscriptionReason(source);
  return `
    <tr><td style="text-align:center;padding-top:22px;font-size:12px;color:#8a8a8a;line-height:1.7;">
      <a href="${fwdUrl}" style="color:#C6F24E;text-decoration:none;font-weight:600;">Forward this to a builder friend</a>
      &nbsp;·&nbsp; <a href="${xUrl}" style="color:#C6F24E;text-decoration:none;font-weight:600;">Share on X</a>
      ${readOnlineUrl ? `&nbsp;·&nbsp; <a href="${readOnlineUrl}" style="color:#8a8a8a;">Read online</a>` : ''}
    </td></tr>
    <tr><td style="text-align:center;padding-top:14px;font-size:12px;color:#555;line-height:1.7;">
      ${why}<br>
      ${campaign === 'daily' ? `<a href="${weeklyUrl}" style="color:#555;">Switch to the Monday digest only</a> &nbsp;·&nbsp; ` : ''}<a href="${unsubUrl}" style="color:#555;">Unsubscribe</a>
    </td></tr>`;
}

const EMAIL_H2 = 'color:#fff;font-size:16px;margin:28px 0 4px;text-transform:uppercase;letter-spacing:0.5px;';
const EMAIL_HEAD = '<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
const EMAIL_BODY = 'margin:0;padding:0;background:#0f0f0f;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',sans-serif;color:#e5e5e5;';

// The daily email. Everything in it comes from the guide we already wrote for
// the skill page, so there is nothing generated at send time to get wrong.
function dailyEmailHtml(skill, reason, email, source = null) {
  const g = skill.use_guide || {};
  const name = skillLabel(skill);
  const what = g.whatItDoes || skill.description_human || skill.description || '';
  const when = (Array.isArray(g.whenToUse) ? g.whenToUse : []).filter((x) => typeof x === 'string' && x.trim()).slice(0, 3);
  const guideUrl = withUtm(skillPath(skill), 'daily', 'guide');
  const ctaUrl = `https://claude.ai/new?q=${encodeURIComponent('Act as ' + name + '. ' + what)}`;
  const block = (label, body) => `
      <p style="margin:24px 0 6px;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:1px;">${label}</p>
      ${body}`;
  const code = (text) => `<div style="background:#0f0f0f;border-radius:8px;padding:14px 16px;"><code style="font-family:monospace;font-size:13px;color:#6ee7b7;white-space:pre-wrap;word-break:break-word;">${escapeHtml(text)}</code></div>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>${EMAIL_HEAD}<title>WorkflowStacks</title></head>
<body style="${EMAIL_BODY}">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;padding:40px 20px;">
    <tr><td style="text-align:center;padding-bottom:32px;">
      <span style="font-size:22px;font-weight:700;color:#fff;letter-spacing:-0.5px;">WorkflowStacks</span>
    </td></tr>
    <tr><td style="background:#1a1a1a;border-radius:12px;padding:32px;">
      <p style="margin:0 0 8px;font-size:13px;color:#888;text-transform:uppercase;letter-spacing:1px;">Today&rsquo;s AI skill</p>
      <h1 style="margin:0 0 12px;font-size:28px;font-weight:700;color:#fff;line-height:1.2;">${escapeHtml(name)}</h1>
      <p style="margin:0 0 16px;font-size:13px;color:#C6F24E;line-height:1.5;"><strong>Why today:</strong> ${escapeHtml(reason)}</p>
      <p style="margin:0;font-size:16px;color:#ccc;line-height:1.6;">${escapeHtml(what)}</p>
      ${when.length ? block('Use it when', `<ul style="margin:0;padding-left:18px;font-size:15px;color:#ccc;line-height:1.6;">${when.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>`) : ''}
      ${g.install ? block('Install', code(g.install)) : ''}
      ${g.examplePrompt ? block('Try this prompt', code(g.examplePrompt)) : ''}
      ${g.gotcha ? block('Watch out for', `<p style="margin:0;font-size:15px;color:#ccc;line-height:1.6;">${escapeHtml(g.gotcha)}</p>`) : ''}
      <p style="margin:24px 0;font-size:14px;color:#888;">⭐ ${(skill.github_stars || 0).toLocaleString('en-US')} stars on GitHub</p>
      <a href="${ctaUrl}" style="display:inline-block;background:#7c3aed;color:#fff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 28px;border-radius:8px;margin-bottom:12px;">Open in Claude →</a>
      <br>
      <a href="${guideUrl}" style="display:inline-block;margin-top:8px;font-size:14px;color:#888;text-decoration:underline;">View full guide</a>
    </td></tr>
    ${emailFooter(email, { campaign: 'daily', shareText: `${name} — today's open-source AI skill on WorkflowStacks`, shareUrl: skillPath(skill), source })}
  </table>
</body>
</html>`;
}

function hotRowHtml(s, i, campaign) {
  const badge = `#${i + 1} · +${s.velocity_7d}★ this week${s.velocity_provisional ? ' (early data)' : ''}`;
  return `
    <tr><td style="padding:12px 0;border-bottom:1px solid #262626;">
      <div style="color:#737373;font-size:11px;font-weight:700;letter-spacing:0.5px;margin-bottom:2px;">${badge}</div>
      <a href="${withUtm(skillPath(s), campaign, 'hot')}" style="color:#fff;font-weight:600;text-decoration:none;font-size:15px;">${escapeHtml(skillLabel(s))}</a>
      <div style="color:#a3a3a3;font-size:13px;margin-top:3px;">${escapeHtml(skillBlurb(s))}</div>
    </td></tr>`;
}

function plainRowHtml(s, campaign, content) {
  return `
    <tr><td style="padding:8px 0;border-bottom:1px solid #262626;">
      <a href="${withUtm(skillPath(s), campaign, content)}" style="color:#e5e5e5;font-weight:600;text-decoration:none;font-size:14px;">${escapeHtml(skillLabel(s))}</a>
      <span style="color:#737373;font-size:12px;"> · ${(s.github_stars || 0).toLocaleString()}★</span>
      <div style="color:#a3a3a3;font-size:12px;margin-top:2px;">${escapeHtml(skillBlurb(s))}</div>
    </td></tr>`;
}

// The weekly Hot / Top / Rising email. Also used (with an intro) as the
// welcome email, so a new subscriber sees the product within a minute.
function weeklyEmailHtml({ email, lists, issueUrl, campaign = 'weekly-hot', intro = null, source = null }) {
  const { hot, top, rising } = lists;
  const hotRows = hot.length
    ? hot.map((s, i) => hotRowHtml(s, i, campaign)).join('')
    : `<tr><td style="padding:10px 0;color:#737373;font-size:13px;">Still gathering velocity data — check back next week.</td></tr>`;
  const topRows = top.map((s) => plainRowHtml(s, campaign, 'top')).join('');
  const risingRows = rising.map((s) => plainRowHtml(s, campaign, 'rising')).join('');
  const shareText = hotShareText(hot);
  return `<!DOCTYPE html><html lang="en"><head>${EMAIL_HEAD}<title>WorkflowStacks Weekly</title></head>
<body style="${EMAIL_BODY}">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;padding:40px 20px;">
    <tr><td style="text-align:center;padding-bottom:28px;"><span style="font-size:22px;font-weight:700;color:#fff;">WorkflowStacks Weekly</span></td></tr>
    <tr><td style="background:#1a1a1a;border-radius:12px;padding:28px;">
      ${intro ? `<p style="color:#e5e5e5;font-size:15px;line-height:1.6;margin:0 0 22px;">${intro}</p>` : ''}
      <h1 style="color:#C6F24E;font-size:16px;margin:0 0 4px;text-transform:uppercase;letter-spacing:0.5px;">🔥 Hot this week</h1>
      <p style="color:#737373;font-size:12px;margin:0 0 14px;">Ranked by GitHub star growth this week, not total stars.</p>
      <table width="100%" cellpadding="0" cellspacing="0">${hotRows}</table>
      ${topRows ? `<h2 style="${EMAIL_H2}">⭐ Top overall</h2><table width="100%" cellpadding="0" cellspacing="0">${topRows}</table>` : ''}
      ${risingRows ? `<h2 style="${EMAIL_H2}">🌱 New &amp; rising</h2><table width="100%" cellpadding="0" cellspacing="0">${risingRows}</table>` : ''}
      <div style="text-align:center;margin-top:26px;">
        <a href="${withUtm(`${SITE}/hot`, campaign, 'cta')}" style="display:inline-block;background:#C6F24E;color:#0A0C0D;font-weight:600;text-decoration:none;padding:11px 22px;border-radius:8px;font-size:14px;">See the full Hot list</a>
      </div>
    </td></tr>
    ${emailFooter(email, { campaign, shareText, shareUrl: `${SITE}/hot`, readOnlineUrl: issueUrl, source })}
  </table>
</body></html>`;
}

// Sent once, after the address confirms (see POST /confirm). `sub` is the
// subscriber document, so the footer can say where the signup came from.
async function sendWelcomeEmail(database, sub) {
  if (!process.env.RESEND_API_KEY) return false;
  const lists = await getWeeklyLists(database, { hotLimit: 3, topLimit: 3, risingLimit: 0 });
  const intro = 'You’re in. Every Monday you’ll get the five open-source AI skills gaining the most GitHub stars, plus the top overall and what’s new. Here’s where things stand right now — forward it to one builder who’d want it.';
  const html = weeklyEmailHtml({ email: sub.email, lists, issueUrl: `${SITE}/hot`, campaign: 'welcome', intro, source: sub.source });
  const r = await sendEmail({ to: sub.email, subject: '✅ You’re in — here’s what’s hot right now', html });
  if (!r.ok) console.error('Welcome email failed for', sub.email, r.error);
  return r.ok;
}

// "Your repo is #N this week" — badge markdown for the README plus a
// ready-to-post line. One-time per feature; nothing else is sent.
function creatorEmailHtml({ label, rank, velocity, url, badgeMd, share, slug }) {
  const xUrl = tweetUrl(share);
  return `<!DOCTYPE html><html lang="en"><head>${EMAIL_HEAD}<title>You’re featured on WorkflowStacks</title></head>
<body style="${EMAIL_BODY}">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;padding:40px 20px;">
    <tr><td style="text-align:center;padding-bottom:28px;"><span style="font-size:22px;font-weight:700;color:#fff;">WorkflowStacks</span></td></tr>
    <tr><td style="background:#1a1a1a;border-radius:12px;padding:28px;">
      <p style="color:#737373;font-size:12px;text-transform:uppercase;letter-spacing:0.5px;margin:0 0 6px;">Hot this week · #${rank}</p>
      <h1 style="color:#fff;font-size:22px;margin:0 0 12px;line-height:1.3;">${escapeHtml(label)} is #${rank} on this week’s Hot list</h1>
      <p style="color:#ccc;font-size:15px;line-height:1.6;margin:0 0 18px;">It gained <strong style="color:#C6F24E;">+${velocity}★</strong> on GitHub this week, which put it at #${rank} across the whole WorkflowStacks catalog, ranked by star growth rather than total stars. Its page: <a href="${url}?utm_source=creator-email&amp;utm_medium=email" style="color:#C6F24E;">${url}</a></p>
      <p style="color:#e5e5e5;font-size:14px;font-weight:600;margin:18px 0 6px;">Show it off in your README</p>
      <div style="background:#0f0f0f;border-radius:8px;padding:12px 14px;margin:0 0 8px;"><img src="${SITE}/api/badge/${slug}.svg" alt="Featured on WorkflowStacks" height="20" style="height:20px;"></div>
      <div style="background:#0f0f0f;border-radius:8px;padding:12px 14px;"><code style="font-family:monospace;font-size:12px;color:#6ee7b7;word-break:break-all;">${escapeHtml(badgeMd)}</code></div>
      <p style="color:#e5e5e5;font-size:14px;font-weight:600;margin:22px 0 6px;">Or tell your users</p>
      <div style="background:#0f0f0f;border-radius:8px;padding:12px 14px;color:#ccc;font-size:13px;line-height:1.6;">${escapeHtml(share)}</div>
      <div style="text-align:center;margin-top:22px;">
        <a href="${xUrl}" style="display:inline-block;background:#C6F24E;color:#0A0C0D;font-weight:600;text-decoration:none;padding:11px 22px;border-radius:8px;font-size:14px;">Post it on X</a>
      </div>
      <p style="color:#737373;font-size:12px;line-height:1.6;margin:22px 0 0;">Want to update the listing or claim it? <a href="${SITE}/submit" style="color:#737373;">Claim your listing</a>. This is a one-time note — you won’t hear from us again unless your repo is featured again.</p>
    </td></tr>
  </table>
</body></html>`;
}

// Flat shields-style badge. Left: brand. Right: this week's rank while it is
// fresh, otherwise the star count. Creators paste it into their README; every
// badge is a link from a GitHub repo back to the skill page.
function badgeSvg(leftText, rightText) {
  const w = (t) => Math.round(t.length * 6.4) + 12;
  const lw = w(leftText), rw = w(rightText), tw = lw + rw;
  const l = escapeHtml(leftText), r = escapeHtml(rightText);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${tw}" height="20" role="img" aria-label="${l}: ${r}">
<title>${l}: ${r}</title>
<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>
<clipPath id="c"><rect width="${tw}" height="20" rx="3" fill="#fff"/></clipPath>
<g clip-path="url(#c)"><rect width="${lw}" height="20" fill="#0A0C0D"/><rect x="${lw}" width="${rw}" height="20" fill="#C6F24E"/><rect width="${tw}" height="20" fill="url(#s)"/></g>
<g text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="110" text-rendering="geometricPrecision">
<text x="${lw * 5}" y="140" transform="scale(.1)" fill="#fff" textLength="${(lw - 10) * 10}">${l}</text>
<text x="${(lw + rw / 2) * 10}" y="140" transform="scale(.1)" fill="#0A0C0D" textLength="${(rw - 10) * 10}">${r}</text>
</g></svg>`;
}


export async function GET(request) {
  const { pathname } = new URL(request.url);
  const path = pathname.replace('/api', '') || '/';

  try {
    // Gate admin/expensive endpoints. Log denied attempts to audit_logs so
    // brute-force patterns surface in the daily security check.
    if (ADMIN_PATHS.includes(path)) {
      const denied = requireAdmin(request);
      if (denied) { try { const db = await connectDB(); await logAdminDenied(request, db, `GET ${path}`) } catch {} ; return denied; }
    }

    const database = await connectDB();
    if (ADMIN_PATHS.includes(path)) await logAdmin(request, database, `GET ${path}`);

    // Root endpoint
    if (path === '/' || path === '') {
      return Response.json({ message: 'WorkflowStacks API v1.0' });
    }

    // Public: the three weekly lists behind the digest, the homepage strip,
    // /hot and the /best/<category> pages. Cached at the edge for 10 minutes.
    if (path === '/hot') {
      const { searchParams } = new URL(request.url);
      const category = (searchParams.get('category') || '').trim().slice(0, 40) || null;
      const lists = await getWeeklyLists(database, { category, hotLimit: 10, topLimit: 10, risingLimit: 8 });
      return Response.json(
        { ...lists, share_text: hotShareText(lists.hot), generated_at: new Date().toISOString() },
        { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' } }
      );
    }

    // Public: the weekly-issue archive. Each send of /newsletter/send-hot is
    // stored with its lists so it renders as a page at /newsletter/<issue>.
    if (path === '/newsletter/issues') {
      const docs = await database.collection('newsletter_sends')
        .find({ type: 'weekly-hot', issue: { $exists: true } }, { projection: { _id: 0, issue: 1, sent_at: 1, subject: 1, hot_count: 1, top_count: 1, rising_count: 1, 'items.hot': 1 } })
        .sort({ sent_at: -1 }).limit(104).toArray();
      const issues = docs.map((d) => ({
        issue: d.issue, sent_at: d.sent_at, subject: d.subject || null,
        hot_count: d.hot_count || 0, top_count: d.top_count || 0, rising_count: d.rising_count || 0,
        hot_preview: ((d.items && d.items.hot) || []).slice(0, 3).map((s) => ({ slug: s.slug || s.id, name: skillLabel(s), velocity_7d: s.velocity_7d })),
      }));
      return Response.json({ issues }, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' } });
    }
    if (path.startsWith('/newsletter/issues/')) {
      const issue = decodeURIComponent(path.slice('/newsletter/issues/'.length)).slice(0, 20);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(issue)) return Response.json({ error: 'Issue not found' }, { status: 404 });
      const doc = await database.collection('newsletter_sends').findOne({ type: 'weekly-hot', issue }, { projection: { _id: 0 } });
      if (!doc) return Response.json({ error: 'Issue not found' }, { status: 404 });
      return Response.json({ issue: doc }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } });
    }

    // Public: "Featured on WorkflowStacks" README badge (SVG). Shows this
    // week's Hot rank for 8 days after a feature, otherwise the star count.
    if (path.startsWith('/badge/')) {
      const key = decodeURIComponent(path.slice('/badge/'.length)).replace(/\.svg$/i, '').slice(0, 120);
      const skill = key
        ? await database.collection('skills').findOne({ $or: [{ slug: key }, { id: key }] }, { projection: { github_stars: 1, hot_rank: 1, hot_rank_at: 1 } })
        : null;
      let right = 'featured';
      if (skill) {
        const fresh = skill.hot_rank && skill.hot_rank_at && (Date.now() - new Date(skill.hot_rank_at).getTime()) < 8 * 24 * 60 * 60 * 1000;
        if (fresh) right = `#${skill.hot_rank} hot this week`;
        else if (skill.github_stars > 0) right = `★ ${fmtCompact(skill.github_stars)} · featured`;
      }
      return new Response(badgeSvg('WorkflowStacks', right), {
        headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
      });
    }

    
    // Get all skills
    // Smart search — logs query, falls back to GitHub auto-discovery when local
    // results are thin, then silently ingests matches so the next search finds them.
    if (path === '/search') {
      const { searchParams } = new URL(request.url);
      const q = (searchParams.get('q') || '').trim();
      if (!q) return Response.json({ skills: [], query: '' });
      if (q.length > 200) return Response.json({ error: 'query too long' }, { status: 400 });

      // 1. Log the query (anonymous — just text + timestamp) for trending analytics
      try {
        await database.collection('search_queries').insertOne({
          id: uuidv4(),
          q: q.toLowerCase(),
          at: new Date(),
        });
      } catch {}

      // 2. Local search first (fast)
      const qSafe = escapeRegex(q);
      const local = await database.collection('skills').find({
        published: { $ne: false },
        $or: [
          { name: { $regex: qSafe, $options: 'i' } },
          { title_human: { $regex: qSafe, $options: 'i' } },
          { description: { $regex: qSafe, $options: 'i' } },
          { description_human: { $regex: qSafe, $options: 'i' } },
          { github_topics: { $in: [q.toLowerCase()] } },
        ],
      })
        .sort({ github_stars: -1 })
        .limit(20)
        .toArray();

      // 3. If we have plenty of local results, return immediately.
      if (local.length >= 6) {
        return Response.json({ skills: applyFallback(local), query: q, discovered: 0 });
      }

      // 4. Few or no local results → search GitHub directly (with auth token if set)
      // and silently ingest the top matches so the next searcher finds them.
      // Use GitHub's relevance-ranked search (no sort=stars — that surfaces
      // mega awesome-lists instead of real tools). Tight: name OR description
      // only (not readme), 20+ stars (real but niche tools surface), and we
      // exclude awesome-* lists which are reference lists, not usable tools.
      let discovered = 0;
      let ghIngested = []; // track repos we just added, so we return them even if regex doesn't match
      try {
        const ghQuery = encodeURIComponent(q + ' in:name,description stars:>20 NOT awesome');
        const ghRes = await fetch(`https://api.github.com/search/repositories?q=${ghQuery}&per_page=10`, {
          headers: ghHeaders(),
        });
        if (ghRes.ok) {
          const ghData = await ghRes.json();
          const repos = (ghData.items || [])
            // Defense in depth — exclude obvious curated lists by name.
            .filter((r) => !/^awesome[-_]/i.test(r.name) && !/^free[-_]for[-_]dev/i.test(r.name) && !/^public[-_]apis$/i.test(r.name))
            .slice(0, 8);
          // Skip ones already in catalog
          const existingUrls = new Set(local.map(s => s.github_url));
          for (const repo of repos) {
            if (existingUrls.has(repo.html_url)) continue;
            if (isSpamRepo(repo)) continue;
            const id = uuidv4();
            const slug = await uniqueSlug(database, repo.name, repo.owner?.login);
            const doc = {
              id,
              slug,
              name: repo.name,
              description: repo.description || '',
              category: 'ai-agent', // default; reclassify cron will fix
              content_type: classifyContentType(repo),
              price: 0,
              source_url: repo.html_url,
              github_url: repo.html_url,
              github_stars: repo.stargazers_count,
              github_forks: repo.forks_count,
              github_topics: repo.topics || [],
              popularity_score: repo.stargazers_count + repo.forks_count * 5,
              creator: repo.owner?.login,
              creator_type: repo.owner?.type,
              creator_avatar: repo.owner?.avatar_url,
              is_premium: false,
              readme_preview: repo.description || '',
              language: repo.language,
              last_updated: repo.pushed_at,
              created_at: repo.created_at,
              updated_at: new Date(),
              added_at: new Date(),
              published: true, // auto-discovered = user signaled intent
              rewrite_status: 'pending', // daily cron will rewrite title/desc
              auto_discovered: true,
              discovered_for_query: q,
              stars_refreshed_at: new Date(),
            };
            await database.collection('skills').updateOne(
              { github_url: repo.html_url },
              { $setOnInsert: doc },
              { upsert: true }
            );
            ghIngested.push(repo.html_url);
            discovered++;
          }
        }
      } catch (e) {
        // GitHub failure is silent — don't break the search UX
      }

      // 5. Return: the just-ingested GitHub matches (already relevance-ranked by
      // GitHub) PLUS any existing local matches, deduped. Skipping the regex
      // re-search means we trust GitHub's relevance ranking for query terms
      // that aren't substrings of any name/description in our catalog yet.
      let merged = local.slice();
      const seen = new Set(local.map((s) => s.github_url));
      if (ghIngested.length) {
        const fresh = await database.collection('skills')
          .find({ github_url: { $in: ghIngested } })
          .toArray();
        for (const s of fresh) {
          if (!seen.has(s.github_url)) {
            merged.push(s);
            seen.add(s.github_url);
          }
        }
      }
      merged.sort((a, b) => (b.github_stars || 0) - (a.github_stars || 0));
      merged = merged.slice(0, 20);

      return Response.json({ skills: applyFallback(merged), query: q, discovered });
    }

    // Admin — top recent search queries (last 7 days)
    if (path === '/search-trends') {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const trends = await database.collection('search_queries').aggregate([
        { $match: { at: { $gte: sevenDaysAgo } } },
        { $group: { _id: '$q', count: { $sum: 1 }, lastSeen: { $max: '$at' } } },
        { $sort: { count: -1 } },
        { $limit: 50 },
      ]).toArray();
      return Response.json({ trends, count: trends.length });
    }

    // Admin/cron — auto-discover catalog additions from trending search queries
    if (path === '/auto-discover-from-searches') {
      const { searchParams } = new URL(request.url);
      const limit = Math.min(20, parseInt(searchParams.get('limit') || '10', 10));
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      // Top recent queries that had < 6 results in our catalog (still worth enriching)
      const topQueries = await database.collection('search_queries').aggregate([
        { $match: { at: { $gte: sevenDaysAgo } } },
        { $group: { _id: '$q', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: limit },
      ]).toArray();

      let totalAdded = 0;
      const results = [];
      for (const t of topQueries) {
        const q = t._id;
        try {
          const ghQuery = encodeURIComponent(q + ' in:name,description stars:>50');
          const ghRes = await fetch(`https://api.github.com/search/repositories?q=${ghQuery}&sort=stars&order=desc&per_page=5`, { headers: ghHeaders() });
          if (!ghRes.ok) continue;
          const data = await ghRes.json();
          let added = 0;
          for (const repo of (data.items || [])) {
            const slug = await uniqueSlug(database, repo.name, repo.owner?.login);
            const doc = {
              id: uuidv4(),
              slug,
              name: repo.name,
              description: repo.description || '',
              category: 'ai-agent',
              price: 0,
              source_url: repo.html_url,
              github_url: repo.html_url,
              github_stars: repo.stargazers_count,
              github_forks: repo.forks_count,
              github_topics: repo.topics || [],
              creator: repo.owner?.login,
              creator_type: repo.owner?.type,
              creator_avatar: repo.owner?.avatar_url,
              language: repo.language,
              last_updated: repo.pushed_at,
              created_at: repo.created_at,
              updated_at: new Date(),
              added_at: new Date(),
              published: true,
              rewrite_status: 'pending',
              auto_discovered: true,
              discovered_for_query: q,
            };
            const r = await database.collection('skills').updateOne(
              { github_url: repo.html_url },
              { $setOnInsert: doc },
              { upsert: true }
            );
            if (r.upsertedCount > 0) added++;
          }
          results.push({ q, added, searches: t.count });
          totalAdded += added;
          // Polite delay
          await new Promise((r) => setTimeout(r, 400));
        } catch {}
      }
      return Response.json({ success: true, totalAdded, queries: results.length, results });
    }

    if (path === '/skills') {
      const { searchParams } = new URL(request.url);
      const category = searchParams.get('category');
      const search = searchParams.get('search');

      // ?new=true — return the 8 most recently updated skills (freshest GitHub
      // pushes). Falls back to sort by last_updated since most skills share the
      // same added_at batch timestamp. "New" here means "active on GitHub recently."
      if (searchParams.get('new') === 'true') {
        const newSkills = await database.collection('skills')
          .find({ published: { $ne: false }, last_updated: { $exists: true }, ...TOOLS_ONLY })
          .sort({ last_updated: -1, github_stars: -1 })
          .limit(8)
          .toArray();
        return Response.json({ skills: applyFallback(newSkills) });
      }

      // Quality gate: only show published listings (unless ?all=true).
      // Learning material lives on the /learn shelf (?type=resource), never
      // in the skills library — mega-list repos were drowning real tools.
      const showAll = searchParams.get('all') === 'true';
      let visible = showAll ? {} : { published: { $ne: false } };
      let query = showAll ? {} : { ...TOOLS_ONLY };
      if (searchParams.get('type') === 'resource') {
        visible = { published: { $ne: false } };
        query = { content_type: 'resource' };
      }
      if (category && category !== 'all') {
        query.category = category;
      }
      // ?free=true — marketplace "Free only" toggle: hide paid creator listings.
      if (searchParams.get('free') === 'true') {
        query.is_premium = { $ne: true };
      }
      const tokens = search ? tokenizeSearch(search) : [];
      const forms = search ? queryForms(search) : null;
      // Exact identifier lookups (built below) reuse the base filters without
      // the token clauses, and are fetched on their own further down.
      let exactQuery = null;
      if (search) {
        // Per-token matching across the fields a visitor actually thinks in.
        // Previously the ENTIRE phrase was one regex over name/description, so
        // any ordinary multi-word query ("scrape websites") returned nothing
        // while its single tokens ("scraper") matched — the marketplace search
        // box, the MCP connector and the builder all hit this path. OR across
        // tokens and fields guarantees recall; the existing trending/stars
        // sort keeps the best matches on top (same shape as /api/search-skills).
        const fields = ['name', 'title_human', 'description', 'description_human', 'category', 'github_topics'];
        let tokenOr;
        if (tokens.length) {
          tokenOr = tokens.flatMap((t) => {
            const re = escapeRegex(t);
            return fields.map((f) => ({ [f]: { $regex: re, $options: 'i' } }));
          });
        } else {
          // Short/noise-only queries ("ai", "go") keep the old whole-phrase match.
          const searchSafe = escapeRegex(search);
          tokenOr = [
            { name: { $regex: searchSafe, $options: 'i' } },
            { description: { $regex: searchSafe, $options: 'i' } }
          ];
        }
        if (forms) {
          // A query that IS a listing's slug, name or title — in any spelling:
          // "lemo-opuscar", "Lemo Opuscar", "lemoopuscar" — must find that
          // listing. The token clauses alone cannot promise that: the joined
          // spelling matches no token, and a hit ranks like any listing that
          // mentions both words. So exact matches get their own clause here
          // and their own fetch (exactQuery), and rankSearchMatches() puts
          // them first.
          //
          // The exact clause does not require `published`. A new repo stays
          // published:false until the rewrite judge passes its copy — 1,406
          // of 4,284 listings on 2026-12-08, lemo-opuscar (18,978 stars,
          // added 2026-10-09) among them — yet its page and
          // GET /api/skills/<slug>, and so the MCP's get_skill, serve it. A
          // search for the exact slug is a lookup, not discovery, so it
          // serves it too. What stays out is what was withdrawn on purpose
          // (NOT_WITHDRAWN: trust-gate spam and junk, an admin's
          // hidden_reason, dead repos, blocked submissions). Token matches
          // keep requiring `published`, so drafts do not reach browsing.
          const exactVisible = showAll ? {} : NOT_WITHDRAWN;
          exactQuery = { ...query, ...exactVisible, $or: exactMatchFilter(forms) };
          query.$or = [
            { ...visible, $or: tokenOr },
            { ...exactVisible, $or: exactMatchFilter(forms) },
          ];
        } else {
          Object.assign(query, visible);
          query.$or = tokenOr;
        }
      } else {
        Object.assign(query, visible);
      }
      // Optional server-side pre-filter — lets a caller like the sitemap
      // (which only wants the small slice passing its quality gate) avoid
      // fetching+discarding thousands of docs just to find a few hundred.
      const minScore = parseFloat(searchParams.get('minScore'));
      if (Number.isFinite(minScore)) query.rewrite_score = { $gte: minScore };
      const minStars = parseInt(searchParams.get('minStars'), 10);
      if (Number.isFinite(minStars)) query.github_stars = { $gte: minStars };

      // `limit` is already part of the contract other pages assume (builder,
      // sitemap) — implement it so callers that only need a page of results
      // stop paying for a full-collection fetch+sort+serialize every time.
      // Default cap (no `limit` given) protects against the collection's
      // continued daily growth silently reintroducing a slow unbounded scan+sort.
      const limitParam = parseInt(searchParams.get('limit'), 10);
      const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 2000) : 3000;
      const offsetParam = parseInt(searchParams.get('offset'), 10);
      const offset = Number.isFinite(offsetParam) && offsetParam > 0 ? offsetParam : 0;

      const col = database.collection('skills');
      // Callers of the list endpoint (catalog grid, builder, sitemap) never
      // read these — they're only needed by the single-skill detail fetch —
      // so drop them here to cut payload size and serialization time.
      const sortKey = searchParams.get('sort');

      let skills, total;
      if (sortKey === 'gems') {
        // "Hidden gems" is a computed score (quality + freshness - fame), not
        // a stored field, so it needs an aggregation instead of a plain sort.
        const pipeline = [
          { $match: query },
          { $addFields: {
              _rewriteScore: { $ifNull: ['$rewrite_score', 7] },
              _stars: { $ifNull: ['$github_stars', 0] },
              // last_updated is a Date on most docs but a plain ISO string on
              // some older/backfilled ones — $subtract can't mix the two, so
              // normalize first (onError/onNull covers missing + unparsable).
              _lastUpdatedDate: { $convert: { input: '$last_updated', to: 'date', onError: null, onNull: null } },
          }},
          { $addFields: {
              _daysAgo: {
                $cond: [
                  { $ifNull: ['$_lastUpdatedDate', false] },
                  { $divide: [{ $subtract: ['$$NOW', '$_lastUpdatedDate'] }, 86400000] },
                  1e9,
                ],
              },
          }},
          { $addFields: {
              _freshness: { $max: [0, { $divide: [{ $subtract: [30, '$_daysAgo'] }, 30] }] },
              _fameDamp: { $cond: [{ $gt: ['$_stars', 15000] }, 0, { $subtract: [1, { $divide: ['$_stars', 15000] }] }] },
          }},
          { $addFields: {
              _gemScore: { $add: [
                { $multiply: ['$_rewriteScore', 2] },
                { $multiply: ['$_freshness', 5] },
                { $multiply: ['$_fameDamp', 5] },
              ]},
          }},
          { $sort: { _gemScore: -1 } },
          { $skip: offset },
          { $limit: limit },
          { $project: { ...LIST_PROJECTION, _rewriteScore: 0, _stars: 0, _lastUpdatedDate: 0, _daysAgo: 0, _freshness: 0, _fameDamp: 0, _gemScore: 0 } },
        ];
        [skills, total] = await Promise.all([
          col.aggregate(pipeline).toArray(),
          col.countDocuments(query),
        ]);
      } else {
        const SORT_SPECS = {
          trending: { popularity_score: -1, github_stars: -1 },
          popular: { github_stars: -1 },
          newest: { added_at: -1, created_at: -1 },
          updated: { last_updated: -1 },
          quality: { rewrite_score: -1, github_stars: -1 },
        };
        const sortSpec = SORT_SPECS[sortKey] || SORT_SPECS.trending;
        if (tokens.length >= 1) {
          // The OR-across-tokens query buys recall, but sorting the matches
          // by stars alone let one common token ("automation") drown the one
          // that carried the intent ("n8n"): a live audit of "n8n automation"
          // got a trading bot and a Docker updater. Re-rank a bounded window
          // by how many distinct tokens each doc matches (name/title/slug
          // count most), then fall back to the requested sort — with exact
          // slug/name/title matches first (rankSearchMatches, in
          // lib/search-tokens.js, where it is unit-tested). Exact matches are
          // fetched separately: among hundreds of partial matches a low-star
          // exact match can sit outside the window.
          const window = Math.min(offset + limit + 150, 400);
          const [candidates, count, exact] = await Promise.all([
            col.find(query, { projection: LIST_PROJECTION }).sort(sortSpec).limit(window).toArray(),
            col.countDocuments(query),
            exactQuery ? col.find(exactQuery, { projection: LIST_PROJECTION }).limit(5).toArray() : [],
          ]);
          const seen = new Set(exact.map((e) => String(e._id)));
          const pool = [...exact, ...candidates.filter((c) => !seen.has(String(c._id)))];
          skills = rankSearchMatches(pool, { tokens, forms }).slice(offset, offset + limit);
          total = count;
        } else {
          [skills, total] = await Promise.all([
            col.find(query, { projection: LIST_PROJECTION }).sort(sortSpec).skip(offset).limit(limit).toArray(),
            col.countDocuments(query),
          ]);
        }
      }

      return Response.json({ skills: applyFallback(skills), total, hasMore: offset + skills.length < total });
    }

    // Get skill by slug or ID
    if (path.startsWith('/skills/')) {
      const key = path.split('/')[2];
      // Try slug first (the new canonical), then uuid for back-compat
      const skill = await database.collection('skills').findOne({ slug: key })
        || await database.collection('skills').findOne({ id: key });

      if (!skill) {
        return Response.json({ error: 'Skill not found' }, { status: 404 });
      }

      return Response.json({ skill: applyFallback([skill])[0] });
    }
    
    // Ingest from GitHub - Latest & Most Popular
    if (path === '/ingest') {
      // Founder-focused queries spanning every niche — trending & maintained repos
      const topicQueries = [
        // --- AI agents, MCP & Claude skills (core marketplace) ---
        { query: 'topic:mcp-server OR model-context-protocol', category: 'mcp-server', minStars: 30 },
        { query: 'topic:claude-skill OR claude anthropic tool', category: 'claude-skill', minStars: 20 },
        { query: 'ai-agent OR autonomous-agent llm', category: 'ai-agent', minStars: 200 },
        { query: 'topic:rag retrieval-augmented-generation', category: 'ai-agent', minStars: 150 },

        // --- Marketing & growth ---
        { query: 'ai copywriting OR content-generation marketing', category: 'marketing', minStars: 80 },
        { query: 'seo tools OR topic:seo', category: 'marketing', minStars: 150 },
        { query: 'social-media automation', category: 'marketing', minStars: 100 },

        // --- Performance marketing & paid ads (Meta / Google / TikTok) ---
        // Lower thresholds + repo-name targeting — paid-ads SDKs are a niche slice
        // of OSS, so a 200-star bar excludes the entire category.
        { query: 'facebook-business-sdk OR facebook-python-business-sdk', category: 'performance-marketing', minStars: 5 },
        { query: 'meta-ads-mcp OR facebook-ads-mcp OR meta-business-mcp', category: 'performance-marketing', minStars: 1 },
        { query: 'google-ads-api OR google-ads-python OR google-ads-mcp', category: 'performance-marketing', minStars: 5 },
        { query: 'tiktok-business OR tiktok-ads-api OR tiktok-marketing-api', category: 'performance-marketing', minStars: 5 },
        { query: 'linkedin-ads-api OR linkedin-marketing OR linkedin-api', category: 'performance-marketing', minStars: 10 },
        { query: 'ad-creative-ai OR ad-copy-ai OR generative-ads', category: 'performance-marketing', minStars: 10 },
        { query: 'paid-social-automation OR campaign-optimization OR ppc-automation', category: 'performance-marketing', minStars: 10 },

        // --- Google ecosystem: Looker, Flow (Veo), Opal/Opus, Gemini tools ---
        { query: 'looker-open-source OR looker-sdk OR looker-mcp', category: 'analytics', minStars: 1 },
        { query: 'looker-studio OR lookml OR looker-dashboard', category: 'analytics', minStars: 5 },
        { query: 'google-flow OR veo-3 OR veo3 OR gemini-flow', category: 'ai-agent', minStars: 5 },
        { query: 'veo-mcp OR flow-mcp OR ai-video-generation google', category: 'ai-agent', minStars: 1 },
        { query: 'google-opal OR opal-app-builder OR google-stitch', category: 'ai-agent', minStars: 1 },
        { query: 'opus-codec OR opus-mcp OR opus-tools', category: 'ai-agent', minStars: 5 },
        { query: 'gemini-cli OR gemini-mcp OR vertex-ai-mcp', category: 'ai-agent', minStars: 5 },

        // --- Marketing analytics, attribution & BI dashboards ---
        { query: 'open-source bi OR business-intelligence dashboard', category: 'analytics', minStars: 800 },
        { query: 'marketing-attribution OR multi-touch-attribution', category: 'analytics', minStars: 30 },
        { query: 'ga4 OR google-analytics mcp OR ga4-api', category: 'analytics', minStars: 30 },
        { query: 'metabase OR superset OR lightdash OR redash', category: 'analytics', minStars: 1000 },
        { query: 'performance-reporting OR marketing-dashboard OR kpi-dashboard', category: 'analytics', minStars: 30 },

        // --- Market research, competitor intel & web research ---
        { query: 'competitor-analysis OR market-research-ai OR competitor-intelligence', category: 'market-research', minStars: 30 },
        { query: 'web-research-agent OR research-assistant OR deep-research', category: 'market-research', minStars: 100 },
        { query: 'web-scraping research OR firecrawl OR trafilatura', category: 'market-research', minStars: 200 },
        { query: 'reddit-scraper OR youtube-research OR social-listening', category: 'market-research', minStars: 50 },
        { query: 'survey-analysis OR customer-feedback-ai OR voice-of-customer', category: 'market-research', minStars: 30 },

        // --- Sales & outreach ---
        { query: 'cold-email OR lead-generation OR outreach automation', category: 'sales', minStars: 50 },
        { query: 'open-source crm', category: 'sales', minStars: 200 },

        // --- Build / ship product (SaaS founders) ---
        { query: 'saas boilerplate nextjs OR saas-starter', category: 'saas-starter', minStars: 200 },
        { query: 'stripe subscription billing saas', category: 'saas-starter', minStars: 80 },

        // --- Automation / no-code ---
        { query: 'workflow-automation OR n8n OR no-code', category: 'automation', minStars: 300 },

        // --- Analytics, support, design ---
        { query: 'open-source product-analytics', category: 'analytics', minStars: 250 },
        { query: 'ai customer-support chatbot', category: 'support', minStars: 150 },
        { query: 'ai design OR ui-generator OR figma', category: 'design', minStars: 100 },

        // --- Prompts & founder resources ---
        { query: 'prompt-engineering OR awesome-prompts OR system-prompts', category: 'prompt', minStars: 300 },
        { query: 'awesome startup OR indie-hackers OR founder resources', category: 'founder-resource', minStars: 200 },

        // --- Emerging 2026/2027 categories (forward-looking) ---
        { query: 'computer-use OR browser-use OR topic:computer-use-agent', category: 'computer-use', minStars: 80 },
        { query: 'voice-agent OR realtime-voice OR text-to-speech agent', category: 'voice-ai', minStars: 100 },
        { query: 'agent-memory OR long-term-memory llm OR topic:memory', category: 'agent-memory', minStars: 80 },
        { query: 'llm-evaluation OR llm-observability OR ai-guardrails', category: 'ai-evals', minStars: 100 },
        { query: 'on-device llm OR local-llm OR edge-ai', category: 'local-ai', minStars: 150 },
        { query: 'multi-agent OR agent-orchestration OR autonomous agents', category: 'multi-agent', minStars: 200 }
      ];

      // Read options: /ingest?sort=updated&days=120  (defaults pull NEWEST content)
      const { searchParams } = new URL(request.url);
      const sort = searchParams.get('sort') || 'updated';
      const sinceDays = parseInt(searchParams.get('days') || '120', 10);

      const scrapedSkills = await scrapeGitHub(topicQueries, { limit: 8, sort, sinceDays });

      // SAFE UPSERT — refresh metadata for known repos, add new ones, and NEVER
      // overwrite curated fields (title_human/description_human/category) or wipe data.
      let inserted = 0;
      let refreshed = 0;
      for (const s of scrapedSkills) {
        // Pick a slug only when this repo isn't already in the catalog (skipped for known repos).
        const existing = await database.collection('skills').findOne({ github_url: s.github_url }, { projection: { slug: 1 } });
        const slug = existing?.slug ? null : await uniqueSlug(database, s.name, s.creator);
        const res = await database.collection('skills').updateOne(
          { github_url: s.github_url },
          {
            // Always refresh live GitHub metadata
            $set: {
              name: s.name,
              description: s.description,
              github_stars: s.github_stars,
              github_forks: s.github_forks,
              github_topics: s.github_topics,
              language: s.language,
              popularity_score: s.popularity_score,
              last_updated: s.last_updated,
              updated_at: s.updated_at
            },
            // Only set on first insert — preserves rewrites & reclassified category
            $setOnInsert: {
              id: s.id,
              ...(slug ? { slug } : {}),
              category: s.category,
              creator: s.creator,
              creator_avatar: s.creator_avatar,
              price: 0,
              is_premium: false,
              source_url: s.source_url,
              readme_preview: s.readme_preview,
              created_at: s.created_at,
              added_at: new Date(),
              // Quality gate: new repos stay hidden until rewritten + judged
              published: false,
              rewrite_status: 'pending'
            }
          },
          { upsert: true }
        );
        if (res.upsertedCount > 0) inserted++;
        else refreshed++;
      }

      return Response.json({
        message: 'Ingestion complete — newest GitHub content pulled (safe upsert, rewrites preserved).',
        scraped: scrapedSkills.length,
        newlyAdded: inserted,
        refreshed,
        sort,
        sinceDays,
        note: inserted > 0 ? `Run /api/agent-rewrite?pending=true to rewrite the ${inserted} new skill(s).` : 'No new repos this run.'
      });
    }
    
    // Get trending skills (high popularity score, recently updated)
    if (path === '/trending') {
      const skills = await database.collection('skills')
        .find({ popularity_score: { $exists: true }, published: { $ne: false }, ...TOOLS_ONLY })
        .sort({ popularity_score: -1, last_updated: -1 })
        .limit(12)
        .toArray();

      return Response.json({ skills: applyFallback(skills) });
    }

    // Get hot skills (most stars, updated in last 30 days)
    if (path === '/hot') {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const skills = await database.collection('skills')
        .find({
          last_updated: { $gte: thirtyDaysAgo },
          github_stars: { $exists: true },
          published: { $ne: false },
          ...TOOLS_ONLY
        })
        .sort({ github_stars: -1 })
        .limit(12)
        .toArray();

      return Response.json({ skills: applyFallback(skills) });
    }

    // Get new skills (most recently added to the marketplace)
    if (path === '/new') {
      // Prefer added_at (when it entered the marketplace); fall back to recency
      // of repo activity so the section is never empty for older data.
      let skills = await database.collection('skills')
        .find({ added_at: { $exists: true }, published: { $ne: false } })
        .sort({ added_at: -1 })
        .limit(12)
        .toArray();

      if (skills.length === 0) {
        skills = await database.collection('skills')
          .find({ published: { $ne: false } })
          .sort({ last_updated: -1, created_at: -1 })
          .limit(12)
          .toArray();
      }

      return Response.json({ skills: applyFallback(skills) });
    }
    
    // Re-classify skills into correct categories by keyword (fixes mis-tags)
    if (path === '/reclassify') {
      const classify = (s) => {
        const t = `${s.name} ${s.description || ''} ${(s.github_topics || []).join(' ')}`.toLowerCase();
        const name = (s.name || '').toLowerCase();
        const topics = (s.github_topics || []).map((x) => String(x).toLowerCase());
        const has = (...kw) => kw.some((k) => t.includes(k));
        const hasTopic = (...kw) => kw.some((k) => topics.includes(k));
        const isName = (...kw) => kw.some((k) => name === k);

        // Strong product-name signals win first (avoids generic-keyword bleed)
        if (isName('n8n') || has('workflow-automation', 'zapier alternative')) return 'automation';
        // MCP must be an explicit signal, not a stray "mcp" substring (e.g. n8n mentions MCP support)
        if (hasTopic('mcp', 'mcp-server', 'model-context-protocol') || has('model-context-protocol', 'mcp-server', 'mcp server')) return 'mcp-server';
        if (hasTopic('claude', 'anthropic', 'claude-skill') || has('claude skill', 'anthropic claude')) return 'claude-skill';
        if (has('prompt engineering', 'awesome-prompts', 'system-prompt', 'prompt library')) return 'prompt';
        if (has('puppeteer', 'playwright', 'selenium', 'scraper', 'scraping', 'browser-automation', 'testing', 'e2e', 'ansible', 'kubernetes', 'devops', 'home-assistant')) return 'devtools';
        if (has('crm', 'cold-email', 'cold email', 'lead-generation', 'lead generation', 'outreach', 'prospect', 'sales pipeline', 'erpnext')) return 'sales';
        // Performance marketing — Meta / Google / TikTok ads, ad-creative tooling.
        // Use unique multi-word phrases (no bare "ads" — too generic, catches every
        // ads-blocker / banner repo).
        if (has('facebook ads', 'meta ads', 'meta-ads', 'facebook-ads', 'google ads', 'google-ads', 'adwords', 'tiktok ads', 'linkedin ads', 'meta-business', 'facebook-business', 'ads-api', 'ad creative', 'ad-creative', 'ads automation', 'ads-automation', 'paid social', 'paid-social', 'ppc automation', 'campaign optimization', 'ad copy ai', 'ad-copy')) return 'performance-marketing';
        // Market research, competitor intel, web research agents. Avoid bare
        // "research" / "survey" / "agents" which match scientific & generic tools.
        if (has('competitor analysis', 'competitor-analysis', 'market research', 'market-research', 'competitor intelligence', 'competitor-intelligence', 'web research agent', 'web-research-agent', 'deep research agent', 'deep-research-agent', 'voice of customer', 'voice-of-customer', 'customer feedback', 'social listening', 'social-listening', 'reddit-scraper', 'reddit scraper', 'review-mining', 'product-research', 'product research')) return 'market-research';
        if (has('seo', 'copywriting', 'content-generation', 'social-media', 'social media', 'newsletter', 'marketing')) return 'marketing';
        if (has('saas boilerplate', 'saas-starter', 'boilerplate', 'stripe', 'subscription billing', 'starter kit')) return 'saas-starter';
        if (has('n8n', 'workflow', 'automation', 'zapier', 'no-code', 'low-code')) return 'automation';
        if (has('analytics', 'dashboard', 'metrics', 'tracking', 'telemetry', 'business intelligence', 'business-intelligence', 'bi-tool', 'metabase', 'superset', 'lightdash', 'redash', 'data visualization', 'data-visualization', 'kpi', 'reporting', 'attribution', 'ga4', 'google analytics', 'mixpanel', 'amplitude', 'product analytics', 'product-analytics')) return 'analytics';
        if (has('helpdesk', 'customer-support', 'customer support', 'ticketing', 'chatbot')) return 'support';
        if (has('figma', 'ui-generator', 'icon', 'design system', 'tailwind')) return 'design';
        // --- Emerging 2026/2027 categories (checked before the broad ai-agent rule) ---
        if (has('computer-use', 'computer use', 'browser-use', 'browser agent', 'gui agent', 'desktop agent', 'web automation agent', 'operator agent')) return 'computer-use';
        if (has('voice agent', 'text-to-speech', 'speech-to-text', 'realtime voice', 'voice assistant', 'speech synthesis', 'voice ai', 'whisper')) return 'voice-ai';
        if (has('agent memory', 'long-term memory', 'persistent memory', 'memory layer', 'mem0', 'vector memory')) return 'agent-memory';
        if (has('llm eval', 'evaluation framework', 'llm observability', 'llm tracing', 'guardrail', 'red-team', 'ai governance', 'prompt injection', 'llm-as-judge')) return 'ai-evals';
        if (has('on-device', 'local llm', 'local-first', 'edge inference', 'llama.cpp', 'offline ai', 'gguf')) return 'local-ai';
        if (has('multi-agent', 'multi agent', 'agent swarm', 'agent orchestration', 'crewai', 'agent team')) return 'multi-agent';
        if (has('rag', 'retrieval', 'ai-agent', 'autonomous-agent', 'autonomous agent', 'llm', 'transformer', 'ollama', 'langchain', 'agent framework')) return 'ai-agent';
        return s.category || 'ai-tool';
      };
      const all = await database.collection('skills').find({}).toArray();
      let changed = 0;
      for (const s of all) {
        const cat = classify(s);
        if (cat !== s.category) {
          await database.collection('skills').updateOne({ id: s.id }, { $set: { category: cat } });
          changed++;
        }
      }
      return Response.json({ success: true, total: all.length, recategorized: changed });
    }

    // Backfill slugs for every existing skill (admin only)
    if (path === '/backfill-slugs') {
      const { searchParams } = new URL(request.url);
      const force = searchParams.get('force') === 'true'; // if true, regenerate even existing slugs
      // `{ slug: { $exists: false } }` alone misses the rows where the field
      // is present but empty or null, which then keep resolving to
      // /skills/<uuid> after a backfill that reported success.
      const MISSING_SLUG = { $or: [{ slug: { $exists: false } }, { slug: null }, { slug: '' }] };
      const skills = await database.collection('skills')
        .find(force ? {} : MISSING_SLUG)
        .toArray();
      let assigned = 0;
      let skipped = 0;
      for (const s of skills) {
        if (s.slug && !force) { skipped++; continue }
        const slug = await uniqueSlug(database, s.name || s.title_human, s.creator, s.id);
        if (!slug) { skipped++; continue }
        await database.collection('skills').updateOne(
          { id: s.id },
          { $set: { slug, slug_assigned_at: new Date() } }
        );
        assigned++;
      }
      return Response.json({ success: true, total: skills.length, assigned, skipped });
    }

    // Remove fake sample skills + test data (admin only)
    if (path === '/cleanup') {
      // Fake AgentPowers placeholder skills (not real GitHub repos)
      const fakes = await database.collection('skills').deleteMany({
        $or: [
          { creator: 'AgentPowers' },
          { github_url: { $regex: 'agentpowers', $options: 'i' } }
        ]
      });
      // Astronomy / cartography tools mis-tagged by "survey" keyword overlap.
      // They are real repos, just not marketplace-relevant. Unpublish (reversible).
      const sciency = await database.collection('skills').updateMany(
        { name: { $in: ['lftools', 'rubin_sim'] } },
        { $set: { published: false, hidden_reason: 'off-topic (sci/astronomy)' } }
      );
      // Test uploads created during QA
      const tests = await database.collection('skills').deleteMany({
        source: 'user',
        name: { $regex: '^Test Upload', $options: 'i' }
      });
      // Test subscriber
      const subs = await database.collection('subscribers').deleteMany({
        email: 'founder@example.com'
      });
      // Integrity migration (2026-07-15): strip fabricated metrics. `installs`
      // and `rating` were synthesized from stars — the site promises real
      // numbers only. Idempotent: matches 0 docs after the first run.
      const metrics = await database.collection('skills').updateMany(
        { $or: [{ installs: { $exists: true } }, { rating: { $exists: true } }] },
        { $unset: { installs: '', rating: '' } }
      );
      // Retro trust-gate pass: apply the same rules the scrapers now enforce
      // to everything already in the catalog. Spam gets hidden (reversible);
      // learning mega-repos get reshelved as content_type:'resource' so their
      // pages stay live but they leave the skills library and recommender.
      let retroHidden = 0, retroResources = 0, retroTools = 0;
      const unclassified = await database.collection('skills')
        .find(
          { content_type: { $exists: false } },
          { projection: { _id: 1, name: 1, description: 1, github_topics: 1, github_stars: 1, github_forks: 1 } }
        )
        .toArray();
      for (const doc of unclassified) {
        const spamReason = isSpamRepo(doc);
        if (spamReason) {
          await database.collection('skills').updateOne(
            { _id: doc._id },
            { $set: { content_type: 'tool', published: false, hidden: true, hidden_reason: `trust-gate: ${spamReason}` } }
          );
          retroHidden++;
        } else {
          const type = classifyContentType(doc);
          await database.collection('skills').updateOne(
            { _id: doc._id },
            { $set: { content_type: type } }
          );
          if (type === 'resource') retroResources++; else retroTools++;
        }
      }
      // Junk-description pass (2026-12-08). The search auto-discovery path
      // published github.com/sugeth/xxx — a 164 KB IPTV playlist stored as
      // its description — because isSpamRepo() only knew fork-farms and ToS
      // automation. isJunkListing() (lib/catalog-gates.js) now rejects a
      // description that is machine data rather than a sentence; this applies
      // that one rule to what is already listed. Fork-ratio is NOT re-applied
      // here: it ran on every doc once (at ingest or in the pass above) and a
      // repo's ratio drifts. Reversible: hidden, not deleted, with the rule in
      // hidden_reason. Preview the set first: node scripts/trust-gate-audit.mjs
      let junkHidden = 0;
      const junkCandidates = await database.collection('skills')
        .find({ hidden: { $ne: true } }, { projection: { _id: 1, description: 1 } })
        .toArray();
      for (const doc of junkCandidates) {
        const reason = isJunkListing(doc);
        if (!reason) continue;
        await database.collection('skills').updateOne(
          { _id: doc._id },
          { $set: { published: false, hidden: true, hidden_reason: `trust-gate: ${reason}` } }
        );
        junkHidden++;
      }
      const remaining = await database.collection('skills').countDocuments();
      return Response.json({
        success: true,
        removedFakeSamples: fakes.deletedCount,
        removedTestUploads: tests.deletedCount,
        removedTestSubscribers: subs.deletedCount,
        strippedFabricatedMetrics: metrics.modifiedCount,
        trustGate: { hidden: retroHidden, junkHidden, reshelvedAsResources: retroResources, confirmedTools: retroTools },
        skillsRemaining: remaining
      });
    }

    // Add a specific GitHub repo to the catalog by URL — for canonical tools the
    // generic scraper queries miss. ?url=https://github.com/owner/repo&category=...
    // Honest content only: pulls real metadata from the GitHub API.
    if (path === '/add-skill') {
      const { searchParams } = new URL(request.url);
      const ghUrl = searchParams.get('url');
      const category = searchParams.get('category') || 'ai-agent';
      if (!ghUrl) return Response.json({ error: 'url param required' }, { status: 400 });
      const m = ghUrl.match(/github\.com\/([^/]+)\/([^/#?]+)/i);
      if (!m) return Response.json({ error: 'invalid github url' }, { status: 400 });
      const owner = m[1];
      const repo = m[2].replace(/\.git$/, '');
      try {
        const r = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers: ghHeaders() });
        if (!r.ok) return Response.json({ error: `GitHub returned ${r.status}` }, { status: 400 });
        const data = await r.json();
        const id = uuidv4();
        // Only assign slug on first insert — never overwrite an existing one.
        const existing = await database.collection('skills').findOne({ github_url: data.html_url }, { projection: { slug: 1 } });
        const slug = existing?.slug || await uniqueSlug(database, data.name, owner);
        const doc = {
          id,
          slug,
          name: data.name,
          description: data.description || '',
          category,
          content_type: classifyContentType(data),
          price: 0,
          source_url: ghUrl,
          github_url: data.html_url,
          github_stars: data.stargazers_count,
          github_forks: data.forks_count,
          github_topics: data.topics || [],
          popularity_score: data.stargazers_count + data.forks_count * 5,
          creator: owner,
          creator_avatar: `https://github.com/${owner}.png`,
          is_premium: false,
          readme_preview: data.description || '',
          language: data.language,
          last_updated: data.pushed_at,
          created_at: data.created_at,
          updated_at: new Date(),
          added_at: new Date(),
          published: true, // manually added = trust the curator
          rewrite_status: 'pending',
          stars_refreshed_at: new Date(),
        };
        await database.collection('skills').updateOne(
          { github_url: data.html_url },
          { $set: doc },
          { upsert: true }
        );
        return Response.json({ success: true, id, name: data.name, stars: data.stargazers_count, category });
      } catch (e) {
        return Response.json({ error: String(e.message || e) }, { status: 500 });
      }
    }

    // Bulk-publish all real skills in a category — for fresh content areas where
    // the LLM rewrite queue is rate-limited but the GitHub data is already real.
    // ?category=performance-marketing publishes every skill in that category with
    // github_stars > 0 (proof the repo exists). Rewrites fill in polish later.
    if (path === '/publish-category') {
      const { searchParams } = new URL(request.url);
      const cat = searchParams.get('category');
      if (!cat) return Response.json({ error: 'category param required' }, { status: 400 });
      const r = await database.collection('skills').updateMany(
        { category: cat, published: false, github_stars: { $gt: 0 } },
        { $set: { published: true } }
      );
      const nowPublished = await database.collection('skills').countDocuments({ category: cat, published: { $ne: false } });
      return Response.json({ success: true, category: cat, published: r.modifiedCount, totalPublishedInCategory: nowPublished });
    }

    // Refresh live GitHub star/fork counts so displayed numbers don't drift stale.
    // Processes the least-recently-refreshed skills first (capped per run), so the
    // daily cron rotates through the whole catalog over a few runs. Honest by design:
    // we only ever store the real number GitHub returns.
    if (path === '/refresh-stars') {
      const { searchParams } = new URL(request.url);
      const max = Math.min(120, parseInt(searchParams.get('max') || '60', 10));
      // Unauthenticated GitHub calls share 60/hour per Vercel egress IP, which
      // the enrichment steps earlier in the same workflow use up — most repos
      // were skipped and never got the second snapshot velocity_7d needs, so
      // /hot stayed empty. The workflow passes its own job-scoped token here
      // (admin-authenticated route, HTTPS, never stored) when the deployment
      // has no GITHUB_TOKEN of its own.
      const ghToken = process.env.GITHUB_TOKEN || request.headers.get('x-github-token') || undefined;
      // ?scope=published narrows the rotation to browsable listings — the ones
      // the Hot list, the /best pages and the Monday digest rank. velocity_7d
      // needs a snapshot per repo at least weekly; one 80-repo pass a day over
      // the whole catalog (2,000+ repos incl. unpublished and resources) cycles
      // in ~25 days and leaves velocity empty for most skills. The workflow
      // runs several published passes and one catalog-wide pass per day.
      const query = { github_url: { $exists: true, $ne: null } };
      if (searchParams.get('scope') === 'published') Object.assign(query, { published: { $ne: false }, ...TOOLS_ONLY });
      const skills = await database.collection('skills')
        .find(query)
        .sort({ stars_refreshed_at: 1 }) // missing field sorts first → never-refreshed go first
        .limit(max)
        .toArray();

      let refreshed = 0, skipped = 0, changed = 0, hidden = 0, rateLimited = false;
      for (const s of skills) {
        const m = (s.github_url || '').match(/github\.com\/([^/]+)\/([^/#?]+)/i);
        if (!m) { skipped++; continue; }
        const owner = m[1];
        const repo = m[2].replace(/\.git$/, '');
        try {
          const r = await fetch(`https://api.github.com/repos/${owner}/${repo}`, { headers: ghHeaders(undefined, ghToken) });
          // Out of quota: every further call fails the same way, so stop
          // instead of sleeping through the rest of the batch.
          if ((r.status === 403 || r.status === 429) && r.headers.get('x-ratelimit-remaining') === '0') { rateLimited = true; break; }
          // Repo deleted/renamed → hide from the catalog (reversible) so we never show a dead link.
          if (r.status === 404) {
            await database.collection('skills').updateOne(
              { id: s.id },
              { $set: { published: false, dead_repo: true, stars_refreshed_at: new Date() } }
            );
            hidden++; continue;
          }
          if (!r.ok) { skipped++; continue; }
          const data = await r.json();
          if (typeof data.stargazers_count !== 'number') { skipped++; continue; }
          const set = {
            github_stars: data.stargazers_count,
            github_forks: data.forks_count ?? s.github_forks ?? 0,
            stars_refreshed_at: new Date(),
            dead_repo: false,
          };
          if (data.pushed_at) set.last_updated = data.pushed_at;
          if (data.stargazers_count !== s.github_stars) changed++;

          // Compute 7-day star velocity from existing history before appending today's snapshot
          let velocity_7d = null, provisional = true;
          const history = s.stars_history || [];
          const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
          const weekAgoEntry = history.filter(h => new Date(h.date).getTime() <= sevenDaysAgo).slice(-1)[0]
                            || history[0];
          if (weekAgoEntry) {
            velocity_7d = data.stargazers_count - weekAgoEntry.stars;
            provisional = !history.some(h => new Date(h.date).getTime() <= sevenDaysAgo);
          }
          set.velocity_7d = velocity_7d;
          set.velocity_provisional = provisional;

          await database.collection('skills').updateOne(
            { id: s.id },
            { $set: set, $push: { stars_history: { $each: [{ date: new Date(), stars: data.stargazers_count }], $slice: -90 } } }
          );
          refreshed++;
        } catch { skipped++; }
        await new Promise((res) => setTimeout(res, ghToken ? 120 : 800));
      }

      return Response.json({
        success: true,
        message: `Refreshed ${refreshed} skill(s); ${changed} changed; hid ${hidden} dead repo(s).${rateLimited ? ' Stopped: GitHub rate limit.' : ''}`,
        refreshed, changed, hidden, skipped, considered: skills.length, rate_limited: rateLimited, github_token: !!ghToken,
      });
    }

    // De-duplicate skills: remove repeats by github_url and by normalized name,
    // keeping the highest-starred copy (tie-break: prefer an AI-rewritten one).
    if (path === '/dedupe') {
      const all = await database.collection('skills').find({}).toArray();
      const keyUrl = (s) => (s.github_url || '').trim().toLowerCase().replace(/\/+$/, '');
      const keyName = (s) => (s.name_original || s.name || '').trim().toLowerCase();
      const score = (s) =>
        (s.github_stars || 0) + (String(s.rewritten_by || '').match(/openrouter|anthropic|claude/) ? 1e9 : 0);

      const removeIds = new Set();
      for (const keyFn of [keyUrl, keyName]) {
        const groups = {};
        for (const s of all) {
          if (removeIds.has(s.id)) continue;
          const k = keyFn(s);
          if (!k) continue;
          (groups[k] = groups[k] || []).push(s);
        }
        for (const k in groups) {
          const grp = groups[k];
          if (grp.length < 2) continue;
          grp.sort((a, b) => score(b) - score(a)); // best first
          grp.slice(1).forEach((s) => removeIds.add(s.id)); // remove the rest
        }
      }

      const removed = [];
      for (const s of all) {
        if (removeIds.has(s.id)) removed.push({ name: s.name_original || s.name, url: s.github_url });
      }
      if (removeIds.size > 0) {
        await database.collection('skills').deleteMany({ id: { $in: [...removeIds] } });
      }
      const remaining = await database.collection('skills').countDocuments();
      return Response.json({ success: true, removedCount: removeIds.size, removed, remaining });
    }

    // Stats endpoint
    if (path === '/stats') {
      const totalSkills = await database.collection('skills').countDocuments();
      const categories = await database.collection('skills').aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } }
      ]).toArray();

      const [agentsBuilt, subscriberCount, memberCount, publishedSkills] = await Promise.all([
        database.collection('agent_templates').countDocuments(),
        // Unsubscribed and unconfirmed addresses stay in the collection now
        // (status field), so count only the ones that actually receive mail.
        database.collection('subscribers').countDocuments({ status: { $nin: ['pending', 'unsubscribed'] } }),
        database.collection('members').countDocuments(),
        database.collection('skills').countDocuments({ published: { $ne: false } }),
      ]);

      return Response.json({
        totalSkills,
        categories: categories.reduce((acc, cat) => {
          acc[cat._id] = cat.count;
          return acc;
        }, {}),
        agentsBuilt,
        communitySize: subscriberCount + memberCount,
        publishedSkills,
      });
    }
    
    // Get all personas
    if (path === '/personas') {
      const personas = await database.collection('personas')
        .find({})
        .sort({ created_at: -1 })
        .toArray();
      
      return Response.json({ personas });
    }
    
    // Get persona by ID
    if (path.startsWith('/personas/')) {
      const id = path.split('/')[2];
      const persona = await database.collection('personas').findOne({ id });
      
      if (!persona) {
        return Response.json({ error: 'Persona not found' }, { status: 404 });
      }
      
      // Fetch the skills in this persona
      const skills = await database.collection('skills')
        .find({ id: { $in: persona.skillIds } })
        .toArray();
      
      return Response.json({ persona, skills });
    }
    
    // Get all packs
    if (path === '/packs') {
      const packs = await database.collection('skill_packs')
        .find({})
        .sort({ created_at: -1 })
        .toArray();
      
      return Response.json({ packs });
    }
    
    // Get pack by ID with skills
    if (path.startsWith('/packs/')) {
      const id = path.split('/')[2];
      const pack = await database.collection('skill_packs').findOne({ id });
      
      if (!pack) {
        return Response.json({ error: 'Pack not found' }, { status: 404 });
      }
      
      // Fetch the skills in this pack
      const skills = await database.collection('skills')
        .find({ id: { $in: pack.skillIds } })
        .toArray();
      
      return Response.json({ pack, skills });
    }
    
    // Get all playbooks
    if (path === '/playbooks') {
      const playbooks = await database.collection('playbooks')
        .find({})
        .sort({ created_at: -1 })
        .toArray();
      
      return Response.json({ playbooks });
    }
    
    // Get playbook by ID with skills
    if (path.startsWith('/playbooks/')) {
      const id = path.split('/')[2];
      const playbook = await database.collection('playbooks').findOne({ id });
      
      if (!playbook) {
        return Response.json({ error: 'Playbook not found' }, { status: 404 });
      }
      
      // Fetch the skills in this playbook
      const skills = await database.collection('skills')
        .find({ id: { $in: playbook.skillIds } })
        .toArray();
      
      return Response.json({ playbook, skills });
    }
    
    // Get the current device's saved agents (lightweight account)
    if (path === '/my-agents') {
      const { searchParams } = new URL(request.url);
      const userId = searchParams.get('userId');
      if (!userId) return Response.json({ agents: [] });

      const agents = await database.collection('agent_templates')
        .find({ userId })
        .sort({ created_at: -1 })
        .toArray();

      return Response.json({ agents });
    }

    // Get public agent templates
    if (path === '/agents') {
      const { searchParams } = new URL(request.url);
      const sort = searchParams.get('sort');
      const sortSpec = sort === 'new' ? { created_at: -1 } : { copyCount: -1, remixCount: -1, created_at: -1 };
      const agents = await database.collection('agent_templates')
        .find({ isPublic: true, pending_review: { $ne: true } })
        .sort(sortSpec)
        .limit(60)
        .toArray();
      // Paid blueprints never leave the server unlocked (see lib/agent-access).
      return Response.json({ agents: agents.map((a) => stripPrivateFields(redactAgent(a))) });
    }

    // Match a problem (or any query) to the most relevant published skills
    if (path === '/match') {
      const { searchParams } = new URL(request.url);
      const q = (searchParams.get('q') || '').toLowerCase();
      const category = searchParams.get('category') || '';
      const catMap = {
        Sales: ['sales'], Marketing: ['marketing'], Support: ['support'],
        Ops: ['automation', 'devtools', 'mcp-server'], Finance: ['analytics'],
        Product: ['ai-agent', 'saas-starter', 'multi-agent'],
      };
      const cats = catMap[category] || [];
      const words = q.split(/[^a-z0-9]+/).filter((w) => w.length > 3);
      const skills = await database.collection('skills').find({ published: { $ne: false } }).toArray();
      const scored = skills
        .map((s) => {
          const hay = `${s.title_human || ''} ${s.name || ''} ${s.description_human || s.description || ''} ${(s.github_topics || []).join(' ')}`.toLowerCase();
          let score = 0;
          if (cats.includes(s.category)) score += 5;
          for (const w of words) if (hay.includes(w)) score += 2;
          score += Math.min(2, (s.github_stars || 0) / 50000);
          return { s, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
      return Response.json({
        matches: scored.map((x) => ({ id: x.s.id, title: x.s.title_human || x.s.name, category: x.s.category, stars: x.s.github_stars || 0 })),
      });
    }

    // Problems board — founders post workflow bottlenecks (the demand side)
    if (path === '/problems') {
      const { searchParams } = new URL(request.url);
      const cat = searchParams.get('category');
      const q = {};
      if (cat && cat !== 'all') q.category = cat;
      const problems = await database.collection('problems')
        .find(q)
        .sort({ upvotes: -1, created_at: -1 })
        .limit(120)
        .toArray();
      // Attach the matching template's public meta so the board can show a
      // "solve it now" download path. Legacy problems (no stored slug) get
      // matched on the fly — DFY is the fallback when nothing matches.
      const withMatch = problems.map((p) => {
        const slug = p.matched_template_slug || matchTemplate(`${p.title} ${p.description || ''}`)?.slug || null;
        const t = slug ? TEMPLATES[slug] : null;
        return {
          ...p,
          matched_template: t ? { slug: t.slug, title: t.title } : null,
        };
      });
      return Response.json({ problems: withMatch });
    }

    // Admin: review submitted deals + approve them (id=all approves every pending)
    if (path === '/approve-deals') {
      const { searchParams } = new URL(request.url);
      const id = searchParams.get('id');
      if (id && id !== 'all') {
        await database.collection('deals').updateOne({ id }, { $set: { approved: true } });
      } else if (id === 'all') {
        await database.collection('deals').updateMany({ approved: false }, { $set: { approved: true } });
      }
      const pending = await database.collection('deals').find({ approved: false }).sort({ created_at: -1 }).toArray();
      return Response.json({
        pending: pending.map((d) => ({ id: d.id, tool: d.tool, company: d.company, dealType: d.dealType, savingsPct: d.savingsPct, contactEmail: d.contactEmail, link: d.link })),
      });
    }

    // Top tool-deal requests (founders vote for deals they want — your demand radar)
    if (path === '/deals/requests') {
      const requests = await database.collection('deal_requests')
        .find({})
        .sort({ votes: -1, created_at: -1 })
        .limit(30)
        .toArray();
      return Response.json({ requests: requests.map((r) => ({ id: r.id, tool: r.tool, votes: r.votes || 1 })) });
    }

    // Admin demand dashboard — reservations per deal + top requests + emails to pitch vendors
    if (path === '/demand') {
      const denied = requireAdmin(request);
      if (denied) return denied;
      const deals = await database.collection('deals').find({}).toArray();
      const interest = await database.collection('deal_interest').find({}).toArray();
      const byDeal = {};
      for (const i of interest) (byDeal[i.dealId] = byDeal[i.dealId] || []).push(i.email);
      const requests = await database.collection('deal_requests').find({}).sort({ votes: -1 }).limit(30).toArray();
      return Response.json({
        deals: deals.map((d) => ({
          id: d.id, tool: d.tool, status: d.status || (d.approved === false ? 'pending' : 'open'),
          slotsTaken: d.slotsTaken || 0, reservedFree: d.reservedFree || 0, slotsTotal: d.slotsTotal,
          reservations: (byDeal[d.id] || []).length, reservationEmails: byDeal[d.id] || [],
        })).sort((a, b) => b.reservations - a.reservations),
        topRequests: requests.map((r) => ({ tool: r.tool, votes: r.votes || 1 })),
      });
    }

    // Admin — all deals (including unapproved) for /admin Deals tab
    if (path === '/deals/all') {
      const deals = await database.collection('deals')
        .find({})
        .sort({ created_at: -1 })
        .toArray();
      return Response.json({ deals });
    }

    // Admin — list all Done-for-You requests
    if (path === '/dfy-requests') {
      const requests = await database.collection('dfy_requests')
        .find({})
        .sort({ created_at: -1 })
        .toArray();
      return Response.json({ requests, count: requests.length });
    }

    // Admin — DfY pipeline stats and revenue
    if (path === '/dfy-stats') {
      const all = await database.collection('dfy_requests').find({}).toArray();
      const stats = { new: 0, contacted: 0, quoted: 0, paid: 0, delivered: 0, declined: 0, totalPaidUsd: 0 };
      for (const r of all) {
        const st = r.status || 'new';
        if (stats[st] !== undefined) stats[st]++;
        // Unpriced paid rows default to the bottom of the $500+ band that
        // /build-for-me, the builder and /pricing all quote.
        if (r.paid) stats.totalPaidUsd += (typeof r.paid_amount_usd === 'number' ? r.paid_amount_usd : 500);
      }
      return Response.json(stats);
    }

    // Group-buy / affiliate tool deals (only approved, not cancelled, show publicly)
    if (path === '/deals') {
      const deals = await database.collection('deals')
        .find({ approved: { $ne: false }, status: { $ne: 'cancelled' } })
        .sort({ featured: -1, created_at: -1 })
        .toArray();
      return Response.json({
        deals: deals.map((d) => ({
          id: d.id, tool: d.tool, category: d.category, blurb: d.blurb,
          retailPrice: d.retailPrice, groupPrice: d.groupPrice, savingsPct: d.savingsPct,
          // slotsTaken = paid seats (webhook); reservedFree = free "pay later" reservations
          slotsTotal: d.slotsTotal, slotsTaken: d.slotsTaken, reservedFree: d.reservedFree || 0, featured: !!d.featured,
          dealType: d.dealType || 'groupbuy', link: d.link || null, code: d.code || null,
        })),
      });
    }

    // Featured members directory (LinkedIn-based community)
    if (path === '/members') {
      const { searchParams } = new URL(request.url);
      const cat = searchParams.get('category');
      const q = { approved: { $ne: false } };
      if (cat && cat !== 'all') q.category = cat;
      const members = await database.collection('members')
        .find(q)
        .sort({ featured: -1, created_at: -1 })
        .limit(300)
        .toArray();
      // Don't leak internal moderation fields beyond what's needed
      return Response.json({
        members: members.map((m) => ({
          id: m.id, name: m.name, category: m.category, headline: m.headline,
          country: m.country, linkedinUrl: m.linkedinUrl, builds: m.builds,
          featured: !!m.featured, created_at: m.created_at,
        })),
      });
    }

    // A single creator's payout status + earnings (for the /earnings page)
    if (path === '/creator') {
      const { searchParams } = new URL(request.url);
      const handle = (searchParams.get('handle') || '').replace(/^@/, '');
      if (!handle) return Response.json({ connected: false, earnings: 0, salesCount: 0 });
      const c = await database.collection('creators').findOne({ key: handle });
      const paidAgents = await database.collection('agent_templates')
        .find({ creatorName: handle, isPaid: true })
        .project({ id: 1, name: 1, price: 1, sales: 1, revenue: 1 })
        .toArray();
      return Response.json({
        connected: !!c?.stripeAccountId,
        earnings: c?.earnings || 0,
        salesCount: c?.salesCount || 0,
        paidAgents,
      });
    }

    // Creators leaderboard — aggregate public agents by handle
    if (path === '/creators') {
      const rows = await database.collection('agent_templates').aggregate([
        { $match: { isPublic: true } },
        {
          $group: {
            _id: { $ifNull: ['$creatorName', 'anonymous'] },
            agents: { $sum: 1 },
            copies: { $sum: { $ifNull: ['$copyCount', 0] } },
            remixes: { $sum: { $ifNull: ['$remixCount', 0] } },
          },
        },
        { $sort: { copies: -1, remixes: -1, agents: -1 } },
        { $limit: 20 },
      ]).toArray();
      return Response.json({
        creators: rows.map((r) => ({ handle: r._id, agents: r.agents, copies: r.copies, remixes: r.remixes })),
      });
    }
    
    // Get agent template by ID
    if (path.startsWith('/agents/')) {
      const id = path.split('/')[2];
      const agent = await database.collection('agent_templates').findOne({ id, isPublic: true });

      if (!agent) {
        return Response.json({ error: 'Agent not found' }, { status: 404 });
      }

      // Fetch the skills
      const skills = await database.collection('skills')
        .find({ id: { $in: agent.skillIds } })
        .toArray();

      // A paid blueprint is withheld unless ?unlock= carries the token minted
      // by /api/stripe/verify for a paid Checkout session of this agent. Free
      // agents are unaffected; a bad token just gets the public (redacted) doc.
      const unlocked = verifyUnlockToken(agent.id, readUnlockToken(request));
      const body = { agent: stripPrivateFields(unlocked ? agent : redactAgent(agent)), skills, unlocked };
      return unlocked
        ? Response.json(body, { headers: { 'Cache-Control': 'private, no-store' } })
        : Response.json(body);
    }

    // List creator outreach leads — emails discovered by /find-creators
    if (path === '/creator-leads') {
      const leads = await database.collection('creator_leads')
        .find({})
        .sort({ stars: -1 })
        .limit(200)
        .toArray()
      return Response.json({ leads, count: leads.length })
    }

    if (path === '/audit-log') {
      const logs = await database.collection('audit_logs').find({}).sort({ at: -1 }).limit(100).toArray()
      return Response.json({ logs, count: logs.length })
    }

    // Security monitoring — on-demand DNS drift check (admin)
    if (path === '/security/dns-check') {
      const result = await checkDnsBaseline()
      return Response.json(result)
    }

    // Security monitoring — admin auth anomaly summary (admin)
    if (path === '/security/audit-summary') {
      const result = await auditAnomalyCheck(database)
      return Response.json(result)
    }

    // Security monitoring — full check on demand (admin), emails if drift/anomaly
    if (path === '/security/run-now') {
      const dns = await checkDnsBaseline()
      const audit = await auditAnomalyCheck(database)
      let alert = { sent: false, reason: 'no_findings' }
      if (!dns.ok || !audit.ok) {
        const lines = []
        if (!dns.ok) lines.push('DNS drift:', JSON.stringify(dns.drift, null, 2))
        if (!audit.ok) lines.push('Audit anomalies:', JSON.stringify(audit.flags, null, 2))
        alert = await sendSecurityAlert('Manual run — anomaly detected', lines.join('\n\n'))
      }
      await database.collection('security_runs').insertOne({ id: uuidv4(), at: new Date(), source: 'manual', dns, audit, alert })
      return Response.json({ dns, audit, alert })
    }

    // Cron-triggered daily security monitor. Protected by CRON_SECRET header so
    // the URL alone can't trigger emails. Vercel cron includes the secret.
    if (path === '/cron/security-monitor') {
      const cronSecret = process.env.CRON_SECRET
      const provided = request.headers.get('authorization') || ''
      if (cronSecret && provided !== `Bearer ${cronSecret}`) {
        return Response.json({ error: 'Unauthorized — cron secret required' }, { status: 401 })
      }
      const dns = await checkDnsBaseline()
      const audit = await auditAnomalyCheck(database)
      let alert = { sent: false, reason: 'no_findings' }
      if (!dns.ok || !audit.ok) {
        const lines = [`Time: ${new Date().toISOString()}`, '']
        if (!dns.ok) { lines.push('━━ DNS DRIFT ━━'); lines.push(JSON.stringify(dns.drift, null, 2)); lines.push('') }
        if (!audit.ok) { lines.push('━━ AUDIT ANOMALIES ━━'); lines.push(JSON.stringify(audit.flags, null, 2)); lines.push(''); lines.push(`Window: ${audit.windowStart} → now`); lines.push(`Events: ${audit.totalEvents} | Unique IPs: ${audit.uniqueIps} | Denied: ${audit.denied}`) }
        lines.push('', '— WorkflowStacks Security Monitor')
        alert = await sendSecurityAlert('Daily check — anomaly detected', lines.join('\n'))
      }
      await database.collection('security_runs').insertOne({ id: uuidv4(), at: new Date(), source: 'cron', dns, audit, alert })
      return Response.json({ ok: true, dns: { ok: dns.ok, drift: dns.drift }, audit: { ok: audit.ok, flags: audit.flags }, alert })
    }

    if (path === '/admin-overview') {
      const [skills, published, agents, subs, members, problems, deals, leads, apps, sendsToday] = await Promise.all([
        database.collection('skills').countDocuments(),
        database.collection('skills').countDocuments({ published: { $ne: false } }),
        database.collection('agent_templates').countDocuments(),
        database.collection('subscribers').countDocuments(),
        database.collection('members').countDocuments(),
        database.collection('problems').countDocuments(),
        database.collection('deals').countDocuments(),
        database.collection('creator_leads').countDocuments(),
        database.collection('creator_applications').countDocuments({ status: 'pending' }),
        database.collection('newsletter_sends').countDocuments({ sent_at: { $gte: new Date(Date.now() - 24*60*60*1000) } }),
      ])
      return Response.json({ skills, published, agents, subs, members, problems, deals, leads, pendingApps: apps, sendsToday })
    }

    if (path === '/subscribers') {
      const col = database.collection('subscribers')
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      const [subs, total, active, newLast30d, bySource, byFrequency, byStatus] = await Promise.all([
        col.find({}).sort({ created_at: -1 }).limit(500).toArray(),
        col.countDocuments(),
        col.countDocuments(SENDABLE),
        col.countDocuments({ created_at: { $gte: thirtyDaysAgo } }),
        col.aggregate([{ $group: { _id: { $ifNull: ['$source', 'unknown'] }, count: { $sum: 1 } } }, { $sort: { count: -1 } }]).toArray(),
        col.aggregate([{ $group: { _id: { $ifNull: ['$frequency', 'all'] }, count: { $sum: 1 } } }]).toArray(),
        // No status = confirmed before double opt-in existed; counted as active.
        col.aggregate([{ $group: { _id: { $ifNull: ['$status', 'active'] }, count: { $sum: 1 } } }]).toArray(),
      ])
      // by_source is the measurement the growth work hangs on: which surface
      // (skill page, footer, blog, /hot, CLI, creator share…) actually converts.
      // `total` counts every document, pending and unsubscribed included;
      // `active` is how many a send would reach.
      return Response.json({
        subscribers: subs, count: subs.length, total, active, new_last_30d: newLast30d,
        by_source: Object.fromEntries(bySource.map((r) => [r._id, r.count])),
        by_frequency: Object.fromEntries(byFrequency.map((r) => [r._id, r.count])),
        by_status: Object.fromEntries(byStatus.map((r) => [r._id, r.count])),
      })
    }

    if (path === '/newsletter/preview') {
      // Same picker the send uses, so the admin screen shows tomorrow's email
      // and why, not a separate guess.
      const picked = await pickDailyFromDb(database)
      const view = (c) => ({ ...c.skill, pick_score: Number(c.score.toFixed(3)), pick_reason: c.reason, pick_parts: c.parts })
      const subCount = await database.collection('subscribers').countDocuments({ frequency: { $ne: 'weekly' }, ...SENDABLE })
      return Response.json({
        pick: picked.pick ? view(picked.pick) : null,
        candidates: picked.candidates.map(view),
        poolSize: picked.poolSize, recycled: picked.recycled, excludedRecent: picked.excludedRecent,
        subscriberCount: subCount,
      })
    }

    if (path === '/newsletter/sends') {
      const sends = await database.collection('newsletter_sends').find({}).sort({ sent_at: -1 }).limit(50).toArray()
      return Response.json({ sends, count: sends.length })
    }

    // Admin: list all creator applications (sorted newest first)
    if (path === '/creator-applications') {
      const applications = await database.collection('creator_applications')
        .find({})
        .sort({ created_at: -1 })
        .toArray();
      return Response.json({ applications });
    }

    // Admin: send skill-of-the-day newsletter via Resend. `?dry=true` returns
    // the pick and the rendered email without sending or logging anything.
    if (path === '/newsletter/send') {
      const denied = requireAdmin(request);
      if (denied) return denied;
      const dry = new URL(request.url).searchParams.get('dry') === 'true';
      if (!dry && !process.env.RESEND_API_KEY) {
        return Response.json({ ok: false, error: 'RESEND_API_KEY not set' }, { status: 500 });
      }
      // Subscribers who chose the Monday digest only are skipped here, as are
      // unconfirmed and unsubscribed addresses (SENDABLE).
      const subscribers = await database.collection('subscribers').find({ frequency: { $ne: 'weekly' }, ...SENDABLE }).toArray();
      if (!dry && subscribers.length === 0) {
        return Response.json({ ok: false, message: 'No subscribers yet.' });
      }

      const picked = await pickDailyFromDb(database);
      if (!picked.pick) {
        // Nothing on-topic with a real guide is left. Skipping a day costs
        // nothing; mailing an off-topic repo costs subscribers.
        return Response.json({ ok: false, skipped: true, message: 'No eligible skill to feature today.', poolSize: picked.poolSize });
      }
      const { skill, reason, score, parts } = picked.pick;
      const subject = `🔧 Skill of the Day: ${skillLabel(skill)}`;
      const candidates = picked.candidates.map((c) => ({ name: c.skill.name, score: Number(c.score.toFixed(3)) }));

      if (dry) {
        return Response.json({
          ok: true, dry: true, skill: skill.name, subject, reason, score: Number(score.toFixed(3)), parts,
          candidates, poolSize: picked.poolSize, recycled: picked.recycled, wouldSendTo: subscribers.length,
          html: dailyEmailHtml(skill, reason, 'preview@example.com'),
        });
      }

      let sentCount = 0;
      const failures = [];
      const rejected = []; // addresses Resend refused outright (422 on the `to` field)
      let firstDetail = null;
      for (const sub of subscribers) {
        const r = await sendEmail({ to: sub.email, subject, html: dailyEmailHtml(skill, reason, sub.email, sub.source) });
        if (r.ok) { sentCount++; continue; }
        console.error('Daily send failed for', sub.email, r.error, r.detail || '');
        if (!firstDetail && r.detail) firstDetail = r.detail;
        if (r.status === 422 && /`to`|"to"|\bto field|recipient/i.test(r.detail || '')) rejected.push(sub);
        else failures.push(r.error);
      }
      // An address Resend will never accept (three leftover @example.com test
      // rows kept this job red from 21 Sept to 20 Nov 2026) is retired instead
      // of retried forever. Only when other sends went through in the same run:
      // if nothing was delivered the fault is ours, not the recipients'.
      let invalidCount = 0;
      if (rejected.length && sentCount > 0) {
        const now = new Date();
        const res = await database.collection('subscribers').updateMany(
          { _id: { $in: rejected.map((s) => s._id) } },
          { $set: { status: 'unsubscribed', unsubscribed_at: now, unsubscribe_via: 'invalid-address' } }
        );
        invalidCount = res.modifiedCount;
      } else {
        for (const s of rejected) failures.push('resend 422');
      }

      await database.collection('newsletter_sends').insertOne({
        type: 'daily',
        skill_id: skill.id,
        skill_slug: skill.slug || null,
        skill_name: skill.name,
        reason,
        score: Number(score.toFixed(3)),
        parts,
        sent_at: new Date(),
        recipient_count: sentCount,
        failed_count: failures.length,
        invalid_count: invalidCount,
        first_error: failures[0] || null,
      });

      return Response.json({
        ok: failures.length === 0, sent: sentCount, failed: failures.length,
        ...(invalidCount ? { invalid_removed: invalidCount } : {}),
        ...(failures.length ? { first_error: failures[0], errors: [...new Set(failures)].slice(0, 3), detail: firstDetail } : {}),
        skill: skill.name, reason, recycled: picked.recycled,
      });
    }

    // Admin: weekly templates digest — email the whole list the newest working
    // templates + a few notable fresh tools. Turns one-time downloaders into
    // repeat visitors. Called by the GitHub Action on Thursdays (passes
    // x-admin-secret); the Hot list owns Monday and the daily goes every day.
    if (path === '/digest/send') {
      const denied = requireAdmin(request);
      if (denied) return denied;
      if (!process.env.RESEND_API_KEY) {
        return Response.json({ ok: false, error: 'RESEND_API_KEY not set' }, { status: 500 });
      }
      const subscribers = await database.collection('subscribers').find(SENDABLE).toArray();
      if (subscribers.length === 0) return Response.json({ ok: false, message: 'No subscribers yet.' });

      const templates = Object.values(TEMPLATES).slice(0, 5);
      const freshTools = await database.collection('skills')
        .find({ published: { $ne: false }, ...TOOLS_ONLY, github_stars: { $exists: true } })
        .sort({ added_at: -1, github_stars: -1 })
        .limit(4)
        .toArray();

      const tplRows = templates.map((t) => `
        <tr><td style="padding:10px 0;border-bottom:1px solid #262626;">
          <a href="${withUtm('https://workflowstacks.com/templates/' + t.slug, 'digest', 'template')}" style="color:#C6F24E;font-weight:600;text-decoration:none;font-size:15px;">${t.title}</a>
          <div style="color:#a3a3a3;font-size:13px;margin-top:3px;">${t.outcome}</div>
        </td></tr>`).join('');
      const toolRows = freshTools.map((s) => `
        <tr><td style="padding:8px 0;border-bottom:1px solid #262626;">
          <a href="${withUtm(skillPath(s), 'digest', 'tool')}" style="color:#e5e5e5;font-weight:600;text-decoration:none;font-size:14px;">${s.title_human || s.name}</a>
          <span style="color:#737373;font-size:12px;"> · ${(s.github_stars || 0).toLocaleString()}★</span>
        </td></tr>`).join('');

      let sentCount = 0;
      const failures = [];
      for (const sub of subscribers) {
        const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WorkflowStacks</title></head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#e5e5e5;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;padding:40px 20px;">
    <tr><td style="text-align:center;padding-bottom:28px;"><span style="font-size:22px;font-weight:700;color:#fff;">WorkflowStacks</span></td></tr>
    <tr><td style="background:#1a1a1a;border-radius:12px;padding:28px;">
      <h1 style="color:#fff;font-size:20px;margin:0 0 4px;">Working templates you can run this week</h1>
      <p style="color:#a3a3a3;font-size:14px;margin:0 0 20px;">Download, import into n8n, running in ~5 minutes — free.</p>
      <table width="100%" cellpadding="0" cellspacing="0">${tplRows}</table>
      <h2 style="color:#fff;font-size:16px;margin:26px 0 6px;">Fresh tools worth a look</h2>
      <table width="100%" cellpadding="0" cellspacing="0">${toolRows}</table>
      <div style="text-align:center;margin-top:26px;">
        <a href="${withUtm('https://workflowstacks.com/templates', 'digest', 'cta')}" style="display:inline-block;background:#C6F24E;color:#0A0C0D;font-weight:600;text-decoration:none;padding:11px 22px;border-radius:8px;font-size:14px;">Browse all templates</a>
      </div>
    </td></tr>
    ${emailFooter(sub.email, { campaign: 'digest', shareText: 'Free, working n8n templates and the fastest-growing open-source AI skills — WorkflowStacks', shareUrl: 'https://workflowstacks.com/templates', source: sub.source })}
  </table>
</body></html>`;
        const r = await sendEmail({ to: sub.email, subject: '🛠️ New working templates + fresh AI tools this week', html });
        if (r.ok) sentCount++;
        else { failures.push(r.error); console.error('Digest send failed for', sub.email, r.error); }
      }

      await database.collection('newsletter_sends').insertOne({
        type: 'digest',
        sent_at: new Date(),
        recipient_count: sentCount,
        failed_count: failures.length,
        first_error: failures[0] || null,
      });
      return Response.json({
        ok: failures.length === 0, sent: sentCount, failed: failures.length,
        ...(failures.length ? { first_error: failures[0] } : {}),
        templates: templates.length, tools: freshTools.length,
      });
    }

    // Admin: weekly Hot / Top / New & rising digest, ranked by 7-day star
    // velocity. Beyond the send it (1) stores the issue so it renders at
    // /newsletter/<date>, (2) stamps hot_rank on the featured skills so the
    // README badge can show it, (3) posts the list to Discord when a webhook
    // is configured, and (4) returns ready-to-post share text. ?dry=true
    // previews the lists and subject without sending anything.
    if (path === '/newsletter/send-hot') {
      const denied = requireAdmin(request);
      if (denied) return denied;
      const { searchParams } = new URL(request.url);
      const dry = searchParams.get('dry') === 'true';
      if (!dry && !process.env.RESEND_API_KEY) {
        return Response.json({ ok: false, error: 'RESEND_API_KEY not set' }, { status: 500 });
      }
      const lists = await getWeeklyLists(database);
      const { hot, top, rising } = lists;
      const issue = new Date().toISOString().slice(0, 10);
      const issueUrl = `${SITE}/newsletter/${issue}`;
      const shareText = hotShareText(hot);
      const subject = hot.length ? `🔥 ${skillLabel(hot[0])} is on fire this week` : '⭐ This week\'s top AI skills on WorkflowStacks';
      if (dry) {
        return Response.json({ ok: true, dry: true, issue, subject, share_text: shareText, hot: hot.map(skillLabel), top: top.map(skillLabel), rising: rising.map(skillLabel) });
      }

      const subscribers = await database.collection('subscribers').find(SENDABLE).toArray();
      if (subscribers.length === 0) return Response.json({ ok: false, message: 'No subscribers yet.' });

      let sentCount = 0, failed = 0, firstError = null;
      for (const sub of subscribers) {
        const html = weeklyEmailHtml({ email: sub.email, lists, issueUrl, source: sub.source });
        const r = await sendEmail({ to: sub.email, subject, html });
        if (r.ok) sentCount++;
        else { failed++; firstError = firstError || r.error; console.error('Weekly-hot send failed for', sub.email, r.error); }
      }

      // This week's rank on the featured skills — the README badge reads it.
      const now = new Date();
      await Promise.all(hot.map((s, i) => database.collection('skills').updateOne({ id: s.id }, { $set: { hot_rank: i + 1, hot_rank_at: now } })));

      await database.collection('newsletter_sends').updateOne(
        { type: 'weekly-hot', issue },
        { $set: {
          type: 'weekly-hot', issue, sent_at: now, recipient_count: sentCount, failed_count: failed, first_error: firstError,
          hot_count: hot.length, top_count: top.length, rising_count: rising.length,
          subject, share_text: shareText, items: lists,
        } },
        { upsert: true }
      );

      const discordPosted = await postDiscord(`${shareText}\n${issueUrl}`);
      return Response.json({
        ok: failed === 0, issue, issue_url: issueUrl, sent: sentCount, failed,
        ...(firstError ? { first_error: firstError } : {}),
        hot: hot.length, top: top.length, rising: rising.length, discord_posted: discordPosted, share_text: shareText,
      });
    }

    // Admin: tell the creators of this week's Hot skills they were featured —
    // badge markdown for their README plus a ready-to-post share line.
    // Creators share rankings about themselves to audiences far larger than
    // ours, and every share lands on a page with a signup box. Dedupe: one
    // notice per skill per 30 days, one email per address per run. Emails
    // come from creator_leads (filled by /find-creators). ?dry=true previews.
    if (path === '/newsletter/notify-featured') {
      const denied = requireAdmin(request);
      if (denied) return denied;
      const { searchParams } = new URL(request.url);
      const dry = searchParams.get('dry') === 'true';
      if (!dry && !process.env.RESEND_API_KEY) {
        return Response.json({ ok: false, error: 'RESEND_API_KEY not set' }, { status: 500 });
      }
      const { hot } = await getWeeklyLists(database);
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const seen = new Set();
      let notified = 0, skipped = 0;
      const results = [];
      for (const [i, s] of hot.entries()) {
        const rank = i + 1;
        const label = skillLabel(s);
        const slug = s.slug || s.id;
        const recent = await database.collection('featured_notifications').findOne({ skill_id: s.id, sent_at: { $gte: thirtyDaysAgo } });
        if (recent) { skipped++; results.push({ skill: label, rank, status: 'already-notified' }); continue; }
        const or = [{ skill_id: s.id }];
        if (s.creator) or.push({ creator_username: s.creator });
        const lead = await database.collection('creator_leads').findOne({ $or: or, email: { $nin: [null, ''] } });
        const to = lead && normalizeEmail(lead.email);
        if (!to) { skipped++; results.push({ skill: label, rank, status: 'no-email', creator: s.creator || null }); continue; }
        if (seen.has(to)) { skipped++; results.push({ skill: label, rank, status: 'duplicate-address' }); continue; }
        seen.add(to);
        // An address that unsubscribed (or never confirmed) hears nothing from
        // us, creator notices included.
        const suppressed = await database.collection('subscribers').findOne({ email: to, status: { $in: ['pending', 'unsubscribed'] } }, { projection: { _id: 1 } });
        if (suppressed) { skipped++; results.push({ skill: label, rank, status: 'suppressed' }); continue; }
        const url = skillPath(s);
        const badgeMd = `[![Featured on WorkflowStacks](${SITE}/api/badge/${slug}.svg)](${url}?utm_source=github&utm_medium=badge)`;
        const share = `${label} is #${rank} on this week's hottest open-source AI skills (+${s.velocity_7d}★ this week) 🔥 ${url}?ref=creator`;
        const subject = `${label} is #${rank} on WorkflowStacks Hot this week 🔥`;
        if (dry) { results.push({ skill: label, rank, status: 'would-send', to }); continue; }
        const html = creatorEmailHtml({ label, rank, velocity: s.velocity_7d, url, badgeMd, share, slug });
        const r = await sendEmail({ to, subject, html });
        if (r.ok) {
          notified++;
          await database.collection('featured_notifications').insertOne({ skill_id: s.id, slug, rank, email: to, sent_at: new Date() });
          results.push({ skill: label, rank, status: 'sent' });
        } else {
          skipped++;
          results.push({ skill: label, rank, status: 'send-failed', error: r.error });
        }
      }
      return Response.json({ ok: true, dry, notified, skipped, results });
    }

    // Admin: discover creator leads from skills with github_url + creator field
    if (path === '/find-creators') {
      const skills = await database.collection('skills')
        .find({ github_url: { $exists: true, $ne: null }, creator: { $exists: true, $ne: null } })
        .limit(50)
        .toArray();

      let discovered = 0;
      let withEmail = 0;

      for (const s of skills) {
        const username = (s.creator || '').toString().trim();
        if (!username) continue;

        // Skip if already a creator or has applied
        const [existingCreator, existingApp] = await Promise.all([
          database.collection('creators').findOne({ id: username }),
          database.collection('creator_applications').findOne({ github: username }),
        ]);
        if (existingCreator || existingApp) continue;

        // Check GitHub for public email
        let email = null;
        try {
          const r = await fetch(`https://api.github.com/users/${username}`, { headers: ghHeaders() });
          if (r.ok) {
            const ghUser = await r.json();
            if (ghUser.email) email = ghUser.email;
          }
        } catch (e) {
          console.error('GitHub user fetch error:', username, e.message);
        }

        // Upsert into creator_leads
        await database.collection('creator_leads').updateOne(
          { creator_username: username, skill_id: s.id },
          {
            $setOnInsert: {
              creator_username: username,
              email: email || null,
              skill_name: s.name,
              skill_id: s.id,
              github_url: s.github_url,
              stars: s.github_stars || 0,
              status: 'discovered',
              created_at: new Date(),
            },
          },
          { upsert: true }
        );

        discovered++;
        if (email) withEmail++;

        // Respect GitHub rate limits
        await new Promise((res) => setTimeout(res, process.env.GITHUB_TOKEN ? 200 : 1000));
      }

      return Response.json({ discovered, with_email: withEmail });
    }

    return Response.json({ error: 'Not found' }, { status: 404 });
    
  } catch (error) {
    console.error('API Error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  const { pathname } = new URL(request.url);
  const path = pathname.replace('/api', '') || '/';

  try {
    // Gate admin/expensive endpoints. Log denied attempts so brute-force shows up.
    if (ADMIN_PATHS.includes(path)) {
      const denied = requireAdmin(request);
      if (denied) { try { const db = await connectDB(); await logAdminDenied(request, db, `POST ${path}`) } catch {} ; return denied; }
    }

    const database = await connectDB();
    if (ADMIN_PATHS.includes(path)) await logAdmin(request, database, `POST ${path}`);

    if (path === '/skill-update') {
      const body = await request.json().catch(() => ({}))
      const { id, set } = body
      if (!id || !set) return Response.json({ error: 'id and set required' }, { status: 400 })
      const allowed = ['title_human', 'description_human', 'category', 'published', 'is_premium', 'price', 'hidden_reason']
      const filtered = {}
      for (const k of allowed) if (k in set) filtered[k] = set[k]
      if (!Object.keys(filtered).length) return Response.json({ error: 'no allowed fields' }, { status: 400 })
      filtered.admin_updated_at = new Date()
      await database.collection('skills').updateOne({ id }, { $set: filtered })
      return Response.json({ success: true, updated: filtered })
    }

    if (path === '/creator-outreach/send') {
      const body = await request.json().catch(() => ({}))
      const { lead_id, subject, html } = body
      if (!lead_id || !subject || !html) return Response.json({ error: 'lead_id, subject, html required' }, { status: 400 })
      const lead = await database.collection('creator_leads').findOne({ _id: lead_id }) || await database.collection('creator_leads').findOne({ creator_username: lead_id })
      if (!lead || !lead.email) return Response.json({ error: 'lead not found or no email' }, { status: 404 })
      if (!process.env.RESEND_API_KEY) return Response.json({ error: 'RESEND_API_KEY not configured' }, { status: 500 })
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: 'WorkflowStacks <hello@workflowstacks.com>',
          to: [lead.email],
          subject,
          html,
        }),
      })
      if (!r.ok) {
        const err = await r.text()
        return Response.json({ error: 'resend failed', detail: err.slice(0, 200) }, { status: 500 })
      }
      await database.collection('creator_leads').updateOne(
        { creator_username: lead.creator_username },
        { $set: { outreach_status: 'emailed', outreach_subject: subject, outreach_sent_at: new Date() } }
      )
      return Response.json({ success: true, sent_to: lead.email })
    }

    if (path === '/creator-leads/update') {
      const body = await request.json().catch(() => ({}))
      const { creator_username, status, note } = body
      if (!creator_username || !status) return Response.json({ error: 'creator_username and status required' }, { status: 400 })
      const valid = ['discovered', 'emailed', 'replied', 'declined', 'converted']
      if (!valid.includes(status)) return Response.json({ error: 'invalid status' }, { status: 400 })
      const set = { outreach_status: status, updated_at: new Date() }
      if (note) set.outreach_note = note
      await database.collection('creator_leads').updateOne({ creator_username }, { $set: set })
      return Response.json({ success: true })
    }

    // Seed packs and playbooks
    if (path === '/seed-packs') {
      // Get all skills, then pick coherent bundles by category
      const allSkills = await database.collection('skills').find({}).toArray();
      const pick = (cats, n) => {
        const ids = [];
        for (const c of cats) {
          for (const s of allSkills) if (s.category === c) ids.push(s.id);
        }
        // Fallback to any skills if a category bucket is empty
        if (ids.length === 0) allSkills.slice(0, n).forEach((s) => ids.push(s.id));
        return [...new Set(ids)].slice(0, n);
      };

      const packs = [
        {
          id: uuidv4(),
          name: 'Founder Launch Pack',
          description: 'Everything you need to validate and launch your startup idea quickly',
          audience: 'Founder',
          useCase: 'Product Launch',
          skillIds: pick(['saas-starter', 'ai-agent', 'automation'], 5),
          created_at: new Date()
        },
        {
          id: uuidv4(),
          name: 'Outbound Sales Pack',
          description: 'Master outbound sales with AI-powered research, outreach, and CRM',
          audience: 'Agency',
          useCase: 'Sales',
          skillIds: pick(['sales'], 4),
          created_at: new Date()
        },
        {
          id: uuidv4(),
          name: 'Content & Marketing Pack',
          description: 'Create, optimize, and distribute content at scale',
          audience: 'Creator',
          useCase: 'Content Creation',
          skillIds: pick(['marketing'], 4),
          created_at: new Date()
        },
        {
          id: uuidv4(),
          name: 'Developer Productivity Pack',
          description: 'Supercharge your coding and shipping workflow with AI',
          audience: 'Developer',
          useCase: 'Development',
          skillIds: pick(['devtools', 'saas-starter', 'mcp-server'], 4),
          created_at: new Date()
        }
      ];
      
      const playbooks = [
        {
          id: uuidv4(),
          title: 'Validate a New Offer in 48 Hours',
          description: 'Research, survey, and create landing pages to validate your business idea quickly',
          audience: 'Founder',
          useCase: 'Validation',
          problem: 'You have a business idea but don\'t know if people will pay for it',
          skillIds: pick(['ai-agent', 'analytics', 'marketing'], 3),
          created_at: new Date()
        },
        {
          id: uuidv4(),
          title: 'Idea Validation with Market Research',
          description: 'Comprehensive market research, competitor analysis, and customer discovery to validate your startup idea',
          audience: 'Founder',
          useCase: 'Market Research',
          problem: 'Need to validate your idea with real market data before building anything',
          skillIds: pick(['analytics', 'ai-agent', 'marketing'], 4),
          created_at: new Date()
        },
        {
          id: uuidv4(),
          title: 'Warm Outreach for B2B Leads',
          description: 'Build relationships and generate qualified leads through personalized outreach',
          audience: 'Agency',
          useCase: 'Lead Generation',
          problem: 'Cold outreach is getting ignored, you need warmer approaches',
          skillIds: pick(['sales'], 3),
          created_at: new Date()
        },
        {
          id: uuidv4(),
          title: 'Ship Your MVP in a Weekend',
          description: 'Use SaaS starters and automation to go from idea to live product fast',
          audience: 'Developer',
          useCase: 'Development',
          problem: 'You keep starting projects but never ship them to real users',
          skillIds: pick(['saas-starter', 'devtools', 'automation'], 3),
          created_at: new Date()
        }
      ];
      
      // Founder personas — curated bundles of skills for a role/goal
      const personas = [
        {
          id: uuidv4(),
          name: 'Solo Founder',
          description: 'Wear every hat: validate, build, market, and sell — with an AI stack that replaces a small team.',
          audience: 'Founder',
          skillIds: pick(['saas-starter', 'marketing', 'ai-agent'], 5),
          created_at: new Date()
        },
        {
          id: uuidv4(),
          name: 'Growth Marketer',
          description: 'Scale organic + paid: SEO content, social automation, and high-converting copy on autopilot.',
          audience: 'Marketer',
          skillIds: pick(['marketing'], 5),
          created_at: new Date()
        },
        {
          id: uuidv4(),
          name: 'Sales Closer',
          description: 'Fill the pipeline: lead research, personalized outreach, and follow-ups that book meetings.',
          audience: 'Sales',
          skillIds: pick(['sales'], 4),
          created_at: new Date()
        },
        {
          id: uuidv4(),
          name: 'Indie Hacker',
          description: 'Ship fast: SaaS starters, automation, and AI agents to launch a product in a weekend.',
          audience: 'Developer',
          skillIds: pick(['saas-starter', 'devtools', 'automation'], 5),
          created_at: new Date()
        }
      ];

      // Clear and insert
      await database.collection('skill_packs').deleteMany({});
      await database.collection('playbooks').deleteMany({});
      await database.collection('personas').deleteMany({});

      await database.collection('skill_packs').insertMany(packs);
      await database.collection('playbooks').insertMany(playbooks);
      await database.collection('personas').insertMany(personas);

      return Response.json({
        success: true,
        packs: packs.length,
        playbooks: playbooks.length,
        personas: personas.length
      });
    }
    
    // A founder requests a tool deal (demand radar — deduped, upvoted)
    if (path === '/deals/request') {
      const rl = rateLimit(request, 10, 60_000); if (rl) return rl;
      const body = await request.json();
      const tl = tooLong(body); if (tl) return Response.json({ error: tl }, { status: 400 })
      const tool = (body.tool || '').toString().trim().slice(0, 60);
      if (!tool) return Response.json({ success: false, error: 'Tool name required' }, { status: 400 });
      const norm = tool.toLowerCase();
      const existing = await database.collection('deal_requests').findOne({ norm });
      if (existing) {
        await database.collection('deal_requests').updateOne({ norm }, { $inc: { votes: 1 } });
      } else {
        await database.collection('deal_requests').insertOne({ id: uuidv4(), tool, norm, votes: 1, created_at: new Date() });
      }
      return Response.json({ success: true });
    }

    // Company submits a deal (self-serve supply side) — moderated before going live
    if (path === '/deals/submit') {
      const body = await request.json();
      const tool = (body.tool || '').toString().trim().slice(0, 80);
      const contactEmail = (body.contactEmail || '').toString().trim().toLowerCase();
      if (!tool || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contactEmail)) {
        return Response.json({ success: false, error: 'Tool name and a valid contact email are required' }, { status: 400 });
      }
      const retailPrice = parseFloat(body.retailPrice) || 0;
      const groupPrice = parseFloat(body.groupPrice) || 0;
      const savingsPct = retailPrice > 0 && groupPrice > 0
        ? Math.round((1 - groupPrice / retailPrice) * 100)
        : parseInt(body.savingsPct) || 0;
      const deal = {
        id: uuidv4(),
        tool,
        company: (body.company || '').toString().slice(0, 80),
        category: (body.category || 'Other').toString().slice(0, 40),
        blurb: (body.blurb || '').toString().slice(0, 220),
        dealType: body.dealType === 'affiliate' ? 'affiliate' : 'groupbuy',
        link: (body.link || '').toString().slice(0, 500) || null,
        code: (body.code || '').toString().slice(0, 40) || null,
        retailPrice, groupPrice, savingsPct,
        slotsTotal: Math.max(1, parseInt(body.slotsTotal) || 50),
        slotsTaken: 0,
        contactEmail,
        approved: false, // we review before it goes live
        submitted: true,
        created_at: new Date(),
      };
      await database.collection('deals').insertOne(deal);
      return Response.json({ success: true, message: 'Submitted! We review every deal before it goes live (usually within 48h).' });
    }

    // Post a workflow problem (demand side)
    if (path === '/problems') {
      const rl = rateLimit(request, 10, 60_000); if (rl) return rl;
      const body = await request.json();
      const tl = tooLong(body); if (tl) return Response.json({ error: tl }, { status: 400 })
      const title = (body.title || '').toString().trim().slice(0, 140);
      if (!title) return Response.json({ success: false, error: 'A problem title is required' }, { status: 400 });
      const description = (body.description || '').toString().slice(0, 600);
      // Demand → supply: if a working template already solves this, record it
      // so the board can offer an instant "solve it now" path.
      const matched = matchTemplate(`${title} ${description}`);
      const problem = {
        id: uuidv4(),
        title,
        description,
        category: (body.category || 'Ops').toString().slice(0, 30),
        author: (body.author || 'anonymous').toString().replace(/^@/, '').slice(0, 30) || 'anonymous',
        matched_template_slug: matched?.slug || null,
        upvotes: 1,
        created_at: new Date(),
      };
      await database.collection('problems').insertOne(problem);
      return Response.json({ success: true, problem, matched_template: matched });
    }

    if (path === '/problems/upvote') {
      const body = await request.json();
      if (!body.problemId) return Response.json({ success: false }, { status: 400 });
      await database.collection('problems').updateOne({ id: body.problemId }, { $inc: { upvotes: 1 } });
      return Response.json({ success: true });
    }

    // Express interest in a group-buy deal (staged — no payment yet)
    if (path === '/deals/join') {
      const rl = rateLimit(request, 10, 60_000); if (rl) return rl;
      const body = await request.json();
      const email = (body.email || '').toString().trim().toLowerCase();
      if (!body.dealId || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        return Response.json({ success: false, error: 'Valid email + deal required' }, { status: 400 });
      }
      const deal = await database.collection('deals').findOne({ id: body.dealId });
      if (!deal || deal.status === 'cancelled') {
        return Response.json({ success: false, error: 'This deal is no longer open' }, { status: 400 });
      }
      const res = await database.collection('deal_interest').updateOne(
        { dealId: body.dealId, email },
        { $setOnInsert: { dealId: body.dealId, email, created_at: new Date() } },
        { upsert: true }
      );
      // Free reservations are counted apart from paid seats: `slotsTaken` is
      // only ever moved by the Stripe webhook (paid / refunded). Only a new
      // email counts — re-submitting the same one is not a second seat.
      if (res.upsertedCount) {
        await database.collection('deals').updateOne({ id: body.dealId }, { $inc: { reservedFree: 1 } });
      }
      return Response.json({ success: true, message: "You're on the list — we'll email you when the deal unlocks." });
    }

    // Seed example group-buy deals (admin)
    if (path === '/seed-deals') {
      const deals = [
        { id: uuidv4(), tool: 'Perplexity Pro', category: 'Research', retailPrice: 240, groupPrice: 96, savingsPct: 60, slotsTotal: 50, slotsTaken: 0, status: 'open', featured: true, blurb: 'AI research & answers — annual seats at wholesale.', created_at: new Date() },
        { id: uuidv4(), tool: 'n8n Cloud (Pro)', category: 'Automation', retailPrice: 600, groupPrice: 300, savingsPct: 50, slotsTotal: 40, slotsTaken: 0, status: 'open', featured: true, blurb: 'Self-host-grade automation, hosted — group rate.', created_at: new Date() },
        { id: uuidv4(), tool: 'Apollo.io', category: 'Sales', retailPrice: 588, groupPrice: 235, savingsPct: 60, slotsTotal: 30, slotsTaken: 0, status: 'open', featured: false, blurb: 'B2B lead data + outreach — collective seats.', created_at: new Date() },
        { id: uuidv4(), tool: 'Framer Pro', category: 'Design', retailPrice: 360, groupPrice: 180, savingsPct: 50, slotsTotal: 25, slotsTaken: 0, status: 'open', featured: false, blurb: 'Ship landing pages fast — bundled annual.', created_at: new Date() },
      ];
      await database.collection('deals').deleteMany({});
      await database.collection('deals').insertMany(deals);
      return Response.json({ success: true, deals: deals.length });
    }

    // Become a featured member (LinkedIn-based, auto-listed, deduped)
    if (path === '/members/apply') {
      const rl = rateLimit(request, 10, 60_000); if (rl) return rl;
      const body = await request.json();
      const name = (body.name || '').toString().trim().slice(0, 80);
      const linkedinUrl = (body.linkedinUrl || '').toString().trim();
      if (!name || !linkedinUrl) {
        return Response.json({ success: false, error: 'Name and LinkedIn URL are required' }, { status: 400 });
      }
      if (!/^https?:\/\/(www\.)?linkedin\.com\//i.test(linkedinUrl)) {
        return Response.json({ success: false, error: 'Please enter a valid LinkedIn profile URL' }, { status: 400 });
      }
      const member = {
        id: uuidv4(),
        name,
        linkedinUrl,
        category: (body.category || 'Developer').toString().slice(0, 40),
        headline: (body.headline || '').toString().slice(0, 140),
        country: (body.country || '').toString().slice(0, 60),
        builds: (body.builds || '').toString().slice(0, 220),
        ref: (body.ref || '').toString().slice(0, 40) || null,
        approved: true, // auto-listed for virality; admin can feature/remove
        featured: false,
        created_at: new Date(),
      };
      // Dedupe by LinkedIn URL
      const res = await database.collection('members').updateOne(
        { linkedinUrl },
        { $setOnInsert: member },
        { upsert: true }
      );
      return Response.json({
        success: true,
        alreadyListed: res.upsertedCount === 0,
        id: member.id,
        message: res.upsertedCount === 0 ? "You're already in the directory!" : "You're in! Welcome to the network.",
      });
    }

    // Done-for-You — public request capture (rate-limited)
    if (path === '/dfy-request') {
      const rl = rateLimit(request, 10, 60_000); if (rl) return rl;
      const body = await request.json().catch(() => ({}));
      const tl = tooLong(body); if (tl) return Response.json({ error: tl }, { status: 400 });
      const { email, name, agent_goal, goal, tools, budget, source_goal, skill_ids, preferred_contact_time, tier, source } = body;
      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return Response.json({ error: 'Valid email required' }, { status: 400 });
      const goalText = ((agent_goal || goal) || '').toString().trim();
      const doc = {
        id: uuidv4(),
        email: email.toLowerCase().trim(),
        name: (name || '').trim().slice(0, 100),
        agent_goal: goalText.slice(0, 2000),
        tools: (tools || '').toString().trim().slice(0, 500),
        budget: (budget || '').toString().trim().slice(0, 50),
        source_goal: (source_goal || '').toString().trim().slice(0, 600), // recommender goal that led here, if any
        skill_ids: Array.isArray(skill_ids) ? skill_ids.slice(0, 30) : [],
        preferred_contact_time: (preferred_contact_time || '').slice(0, 200),
        tier: ['starter', 'pro', 'agency'].includes(tier) ? tier : 'starter',
        source: source === 'build-for-me' ? 'build-for-me' : 'builder',
        status: 'new',
        paid: false,
        created_at: new Date(),
      };
      await database.collection('dfy_requests').insertOne(doc);
      // Notify the owner — every request is revenue signal; never blocks the response
      if (process.env.RESEND_API_KEY) {
        try {
          await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              from: 'WorkflowStacks <hello@workflowstacks.com>',
              to: ['rahul@workflowstacks.com'],
              subject: `💰 New done-for-you request: ${(goalText || '(no goal)').slice(0, 60)}`,
              text: `Name: ${doc.name || '—'}\nEmail: ${doc.email}\nBudget: ${doc.budget || '—'}\nTools: ${doc.tools || '—'}\nSource: ${doc.source}\n\nGoal:\n${goalText || '—'}\n\nRecommender goal: ${doc.source_goal || '—'}`,
            }),
          });
        } catch {}
      }
      // Best-effort confirmation email via Resend (silent fail if no key)
      if (process.env.RESEND_API_KEY) {
        try {
          await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              from: 'WorkflowStacks <hello@workflowstacks.com>',
              to: [email],
              subject: 'Done-for-You request received — we’ll confirm scope within 24h',
              html: `<div style="font-family:system-ui;max-width:560px;margin:0 auto;padding:24px;background:#0A0C0D;color:#ECEFEA"><h2 style="color:#C6F24E">Got it.</h2><p>Thanks for the Done-for-You request. We’ll review your agent goal and reply within 24h with a scoped plan and a one-time Stripe checkout link.</p><p style="color:#8B928D;font-size:14px">Your goal: <em>${(goalText || '(none)').slice(0, 200)}</em></p><p style="color:#8B928D;font-size:14px">— WorkflowStacks</p></div>`,
            }),
          });
        } catch {}
      }
      return Response.json({ ok: true, id: doc.id });
    }

    // Admin — update a DfY request (status, paid, notes, etc.)
    if (path === '/dfy-request/update') {
      const body = await request.json().catch(() => ({}));
      const { id, set } = body;
      if (!id || !set) return Response.json({ error: 'id and set required' }, { status: 400 });
      const allowed = ['status', 'paid', 'paid_at', 'paid_amount_usd', 'stripe_session_id', 'notes'];
      const filtered = {};
      for (const k of allowed) if (k in set) filtered[k] = set[k];
      if (!Object.keys(filtered).length) return Response.json({ error: 'no allowed fields' }, { status: 400 });
      if (filtered.status) {
        const validStatuses = ['new', 'contacted', 'quoted', 'paid', 'delivered', 'declined'];
        if (!validStatuses.includes(filtered.status)) return Response.json({ error: 'invalid status' }, { status: 400 });
      }
      // Auto-set paid_at when flipping paid to true (if not provided)
      if (filtered.paid === true && !filtered.paid_at) filtered.paid_at = new Date();
      filtered.admin_updated_at = new Date();
      await database.collection('dfy_requests').updateOne({ id }, { $set: filtered });
      return Response.json({ success: true, updated: filtered });
    }

    // Admin — update a single deal (affiliate link / approval / metadata)
    if (path === '/deal-update') {
      const body = await request.json().catch(() => ({}));
      const { id, set } = body;
      if (!id || !set) return Response.json({ error: 'id and set required' }, { status: 400 });
      const allowed = ['tool', 'category', 'blurb', 'dealType', 'link', 'code', 'savingsPct', 'retailPrice', 'groupPrice', 'slotsTotal', 'featured', 'approved'];
      const filtered = {};
      for (const k of allowed) if (k in set) filtered[k] = set[k];
      // status: 'cancelled' is the one status change accepted here — it is the
      // "deal didn't reach its target" path: hide the deal, stop new seats,
      // refund every paid seat (lib/deal-refunds). Re-POST to finish a deal
      // with more seats than one call refunds (`refunds.remaining`).
      if ('status' in set && set.status !== 'cancelled') return Response.json({ error: 'invalid status' }, { status: 400 });
      const cancel = set.status === 'cancelled';
      if (!Object.keys(filtered).length && !cancel) return Response.json({ error: 'no allowed fields' }, { status: 400 });
      let refunds = null;
      if (cancel) {
        const deal = await database.collection('deals').findOne({ id });
        if (!deal) return Response.json({ error: 'deal not found' }, { status: 404 });
        const stripe = getStripe();
        if (!stripe) return Response.json({ error: 'Stripe not configured' }, { status: 500 });
        filtered.status = 'cancelled';
        if (!deal.cancelled_at) filtered.cancelled_at = new Date();
        // Hide + close first so no seat is sold while refunds run.
        await database.collection('deals').updateOne({ id }, { $set: { status: 'cancelled', cancelled_at: filtered.cancelled_at || deal.cancelled_at } });
        refunds = await refundDealPurchases(database, stripe, id, { limit: 25 });
      }
      filtered.admin_updated_at = new Date();
      await database.collection('deals').updateOne({ id }, { $set: filtered });
      return Response.json(refunds ? { success: true, refunds } : { success: true });
    }

    // Admin — seed affiliate-deal placeholders (each unapproved until link is filled in)
    if (path === '/seed-affiliate-deals') {
      const affiliatePlaceholders = [
        { tool: 'Cursor', category: 'Productivity', dealType: 'affiliate', blurb: 'AI code editor with built-in agents. 20% off first year for WorkflowStacks readers (apply for partner ID).', savingsPct: 20, link: 'https://cursor.com', code: '' },
        { tool: 'Perplexity Pro', category: 'Research', dealType: 'affiliate', blurb: 'AI search engine with sources. 1 free month + 20% off for paid plans.', savingsPct: 20, link: 'https://perplexity.ai/pro', code: '' },
        { tool: 'Notion', category: 'Productivity', dealType: 'affiliate', blurb: '6 months Notion AI free for founders.', savingsPct: 100, link: 'https://notion.so', code: '' },
        { tool: 'Linear', category: 'Productivity', dealType: 'affiliate', blurb: '3 months free on the Plus plan for early-stage founders.', savingsPct: 50, link: 'https://linear.app', code: '' },
        { tool: 'Vercel', category: 'Developer', dealType: 'affiliate', blurb: '$100 of platform credit for new accounts.', savingsPct: 30, link: 'https://vercel.com', code: '' },
        { tool: 'n8n Cloud', category: 'Automation', dealType: 'affiliate', blurb: '14-day free trial + 25% off annual plans.', savingsPct: 25, link: 'https://n8n.io', code: '' },
        { tool: 'Resend', category: 'Developer', dealType: 'affiliate', blurb: 'Transactional email. 3000 free/mo + 20% off paid plans.', savingsPct: 20, link: 'https://resend.com', code: '' },
        { tool: 'Replicate', category: 'Developer', dealType: 'affiliate', blurb: 'Run open-source AI models via API. $5 free credit.', savingsPct: 100, link: 'https://replicate.com', code: '' },
      ];
      let inserted = 0, skipped = 0;
      for (const p of affiliatePlaceholders) {
        const exists = await database.collection('deals').findOne({ tool: p.tool, dealType: 'affiliate' });
        if (exists) { skipped++; continue; }
        await database.collection('deals').insertOne({
          id: uuidv4(),
          ...p,
          slotsTotal: 0,
          slotsTaken: 0,
          featured: false,
          approved: false, // hidden until real affiliate link is dropped in via /admin
          created_at: new Date(),
        });
        inserted++;
      }
      return Response.json({ success: true, inserted, skipped, total: affiliatePlaceholders.length });
    }

    // Email subscribe — double opt-in. A new address is stored as `pending`
    // with a confirm token and gets a confirmation email; nothing else goes
    // out until POST /confirm flips it to `active` (which then sends the
    // welcome email). Documents without a `status` field predate this and are
    // treated as active everywhere (SENDABLE in lib/email.js). The rules for
    // pending / unsubscribed addresses are in startConfirmation().
    if (path === '/subscribe') {
      const rl = rateLimit(request, 10, 60_000); if (rl) return rl;
      const body = await request.json().catch(() => ({}));
      const tl = tooLong(body); if (tl) return Response.json({ error: tl }, { status: 400 })
      const email = normalizeEmail(body.email);
      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        return Response.json({ success: false, error: 'Invalid email' }, { status: 400 });
      }
      // Attribution — which surface produced the signup (see SUBSCRIBE_SOURCES).
      // Whitelisted + length-capped; never trust raw source strings.
      const source = SUBSCRIBE_SOURCES.includes(body.source) ? body.source : 'newsletter';
      const template = (body.template || '').toString().trim().slice(0, 60);
      // 'weekly' = Monday digests only; 'all' adds the daily Skill of the Day.
      // Unset = legacy subscriber, treated as 'all'. An explicit choice always wins.
      const frequency = ['weekly', 'all'].includes(body.frequency) ? body.frequency : null;
      // ?ref= on share/forward links — who brought this person in.
      const ref = (body.ref || '').toString().trim().slice(0, 80);
      const result = await startConfirmation(database.collection('subscribers'), {
        email,
        source,
        set: frequency ? { frequency } : {},
        setOnInsert: ref ? { referred_by: ref } : {},
        addToSet: template ? { templates_downloaded: template } : null,
      });
      return Response.json({ success: true, ...result });
    }

    // Confirm a subscription: the link in the confirmation email lands on
    // /confirm?token=…, whose server component posts the token here. Flips
    // the address to active, drops the token, then sends the welcome email.
    if (path === '/confirm') {
      // The call comes from the /confirm page's server-side fetch, so every
      // confirm shares the function's egress IP: keep this loose. The token
      // space (16 random bytes) is what stops guessing.
      const rl = rateLimit(request, 60, 60_000); if (rl) return rl;
      const body = await request.json().catch(() => ({}));
      const token = (body.token || '').toString().trim();
      if (!/^[a-f0-9]{32}$/.test(token)) return Response.json({ ok: false, error: 'invalid_token' }, { status: 400 });
      const col = database.collection('subscribers');
      const sub = await col.findOne({ confirm_token: token, status: 'pending' });
      if (!sub) return Response.json({ ok: false, error: 'invalid_token' }, { status: 404 });
      const now = new Date();
      await col.updateOne(
        { _id: sub._id },
        { $set: { status: 'active', confirmed_at: now, last_seen_at: now }, $unset: { confirm_token: '', pending_at: '' } }
      );
      // Only now: the welcome email carrying the current Hot list, so the
      // product shows up in the inbox within a minute of confirming.
      let welcomed = false;
      try { welcomed = await sendWelcomeEmail(database, sub); }
      catch (e) { console.error('Welcome email failed for', sub.email, e.message); }
      return Response.json({ ok: true, email: sub.email, welcomed });
    }

    // Email unsubscribe. Marks the address `unsubscribed` rather than deleting
    // it, so an upsert from another signup path cannot bring it back as
    // active (a fresh signup goes through confirmation again). `t` is the
    // signed token from lib/email.js and must verify when present.
    //
    // Legacy compatibility: emails sent before the tokens existed (October
    // 2026) link here with only ?email=. Those requests are still honoured —
    // the page never fires on load, only after the person clicks the button,
    // so a link-scanning mail gateway cannot trigger it. Drop the untokenised
    // path once those emails are stale.
    //
    // `mode: 'weekly'` is the "switch the daily send off" variant: it sets
    // frequency to weekly on an active address instead of unsubscribing.
    if (path === '/unsubscribe') {
      const rl = rateLimit(request, 10, 60_000); if (rl) return rl;
      const body = await request.json().catch(() => ({}));
      const email = normalizeEmail(body.email);
      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return Response.json({ ok: false, error: 'Email required' }, { status: 400 });
      const t = (body.t || '').toString().trim();
      if (t && !verifyUnsubscribeToken(email, t)) return Response.json({ ok: false, error: 'invalid_token' }, { status: 400 });
      const col = database.collection('subscribers');
      const now = new Date();
      if (body.mode === 'weekly') {
        await col.updateOne({ email, ...SENDABLE }, { $set: { frequency: 'weekly', last_seen_at: now } });
        return Response.json({ ok: true, mode: 'weekly' });
      }
      // A verified token proves we mailed this address, so a suppression
      // record is created even if no document exists; a bare email only
      // updates one that does.
      await col.updateOne(
        { email },
        {
          $set: { status: 'unsubscribed', unsubscribed_at: now, unsubscribe_via: t ? 'link' : 'legacy-link' },
          $unset: { confirm_token: '', pending_at: '' },
          ...(t ? { $setOnInsert: { email, created_at: now, source: 'unsubscribe' } } : {}),
        },
        { upsert: Boolean(t) }
      );
      return Response.json({ ok: true, message: 'Unsubscribed successfully.' });
    }

    // Upload skill
    if (path === '/upload') {
      const rl = rateLimit(request, 5, 60_000); if (rl) return rl;
      const body = await request.json();

      // Basic validation
      if (!body.name || !body.description) {
        return Response.json({ success: false, error: 'Name and description are required' }, { status: 400 });
      }
      const tl = tooLong(body, { email: 254, name: 120, description: 500, creator: 100, category: 60, source_url: 300, blueprint: 6000, default: 2000 });
      if (tl) return Response.json({ success: false, error: tl }, { status: 400 });

      const name = String(body.name).slice(0, 120);
      const creator = String(body.creator || 'Anonymous').slice(0, 100);
      const slug = await uniqueSlug(database, name, creator);
      const skill = {
        id: uuidv4(),
        slug,
        name,
        description: String(body.description).slice(0, 500),
        category: body.category || 'ai-tool',
        price: parseFloat(body.price) || 0,
        source_url: body.source_url || '',
        github_stars: 0,
        creator,
        is_premium: body.price > 0,
        readme_preview: '',
        created_at: new Date(),
        added_at: new Date(),
        source: 'user',
        // Quality gate: user submissions are hidden until reviewed/rewritten
        published: false,
        rewrite_status: 'pending'
      };
      // Only set github_url when provided — avoids empty-string collisions on the
      // unique sparse index (which would reject a 2nd URL-less submission).
      if (body.github_url) skill.github_url = body.github_url;
      // Submit-a-skill form extras: reviewer contact, declared model support,
      // and the paid-agent blueprint buyers receive (never published as-is —
      // it goes through the same review as everything else).
      const email = String(body.email || '').trim().toLowerCase().slice(0, 254);
      if (email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) skill.submitter_email = email;
      const ALLOWED_MODELS = ['Claude', 'ChatGPT', 'Gemini'];
      if (Array.isArray(body.works_with)) {
        const works = body.works_with.filter((w) => ALLOWED_MODELS.includes(w));
        if (works.length) skill.works_with = works;
      }
      if (body.blueprint) skill.blueprint = String(body.blueprint).slice(0, 6000);
      if (body.use_case) skill.use_case = String(body.use_case).slice(0, 60);
      // Invite credit: the GitHub handle from a creator's /creators?invite= link.
      const inviteRef = String(body.ref || '').trim().toLowerCase();
      if (/^[a-z\d](?:[a-z\d-]{0,38})$/.test(inviteRef) && inviteRef !== creator.toLowerCase()) skill.ref = inviteRef;

      // Content-safety screen (prompt injection / XSS / obfuscated payloads / LLM
      // fallback). A flagged skill is stored blocked — never published — but the
      // submitter still sees the normal "in review" message, no signal leaked.
      const safety = await screenSubmission({
        name: skill.name, description: skill.description, creator: skill.creator,
        category: skill.category, source_url: skill.source_url, github_url: skill.github_url || '',
      });
      if (safety.flagged) {
        skill.rewrite_status = 'blocked';
        skill.flagged = true;
        skill.flag_reasons = safety.reasons;
        skill.flag_method = safety.method;
        await database.collection('skills').insertOne(skill);
        await sendSecurityAlert(
          'Blocked skill upload',
          `Name: ${skill.name}\nCreator: ${skill.creator}\nReasons: ${safety.reasons.join(', ')}\nMethod: ${safety.method}\nSkill id: ${skill.id}`
        );
        return Response.json({
          success: true,
          skill,
          message: 'Submitted! Your skill is in review and will appear once approved.'
        });
      }

      await database.collection('skills').insertOne(skill);

      return Response.json({
        success: true,
        skill,
        message: 'Submitted! Your skill is in review and will appear once approved.'
      });
    }
    
    // Create Agent Template
    if (path === '/agent-templates') {
      const rl = rateLimit(request, 5, 60_000); if (rl) return rl;
      const body = await request.json();
      const { goal, selectedSkillIds, isPublic, userId, creatorName, price } = body;
      const agentPrice = Math.max(0, Math.min(999, parseFloat(price) || 0));

      if (!goal || !selectedSkillIds || selectedSkillIds.length === 0) {
        return Response.json({ 
          success: false, 
          error: 'Goal and at least one skill required' 
        }, { status: 400 });
      }
      
      // Fetch selected skills
      const selectedSkills = await database.collection('skills')
        .find({ id: { $in: selectedSkillIds } })
        .toArray();
      
      if (selectedSkills.length === 0) {
        return Response.json({ 
          success: false, 
          error: 'No valid skills found' 
        }, { status: 400 });
      }
      
      // Build agent blueprint
      let agentBlueprint = `You are an AI agent that helps with: ${goal}\n\n`;
      agentBlueprint += `Use the following skills to accomplish this goal:\n\n`;
      
      selectedSkills.forEach((skill, index) => {
        agentBlueprint += `---\n`;
        agentBlueprint += `Skill ${index + 1}: ${skill.name}\n`;
        agentBlueprint += `Category: ${skill.category}\n`;
        agentBlueprint += `Description: ${skill.description}\n\n`;
        
        if (skill.readme_preview) {
          agentBlueprint += `Instructions:\n${skill.readme_preview}\n\n`;
        }
        
        if (skill.github_url) {
          agentBlueprint += `Source: ${skill.github_url}\n`;
        }
        
        agentBlueprint += `\n`;
      });
      
      agentBlueprint += `---\n\n`;
      agentBlueprint += `Your task is to combine these ${selectedSkills.length} skills to: ${goal}\n\n`;
      agentBlueprint += `When responding:\n`;
      agentBlueprint += `1. Use the appropriate skill based on the user's request\n`;
      agentBlueprint += `2. Combine multiple skills when needed\n`;
      agentBlueprint += `3. Be helpful, accurate, and follow the instructions from each skill\n`;
      agentBlueprint += `4. If you need more information, ask the user\n`;
      
      // Create agent template record
      const template = {
        id: uuidv4(),
        name: goal.substring(0, 100),
        description: `Agent with ${selectedSkills.length} skills`,
        goal: goal,
        skillIds: selectedSkillIds,
        skills: selectedSkills.map(s => ({ id: s.id, name: s.name, category: s.category })),
        agentBlueprint: agentBlueprint,
        isPublic: isPublic || false,
        // Public agents wait for approval before appearing on public lists —
        // unauthenticated creation + instant public display was a spam vector.
        pending_review: !!isPublic,
        userId: userId || null,
        creatorName: (creatorName || '').toString().replace(/^@/, '').slice(0, 30) || 'anonymous',
        price: agentPrice,
        isPaid: agentPrice > 0,
        sales: 0,
        revenue: 0,
        copyCount: 0,
        remixCount: 0,
        created_at: new Date()
      };
      
      await database.collection('agent_templates').insertOne(template);
      
      return Response.json({ 
        success: true, 
        template 
      });
    }
    
    // Increment copy count for agent
    if (path === '/agent-templates/copy') {
      const body = await request.json();
      const { agentId } = body;

      await database.collection('agent_templates').updateOne(
        { id: agentId },
        { $inc: { copyCount: 1 } }
      );

      return Response.json({ success: true });
    }

    // React (thumbs-up) a skill — increments reactions_up, returns new count
    if (path.startsWith('/skills/') && path.endsWith('/react')) {
      const rl = rateLimit(request, 30, 60_000); if (rl) return rl;
      const parts = path.split('/');
      // path is /skills/{id}/react → parts = ['', 'skills', id, 'react']
      const skillId = parts[2];
      if (!skillId) return Response.json({ error: 'Skill id required' }, { status: 400 });

      const result = await database.collection('skills').findOneAndUpdate(
        { id: skillId },
        { $inc: { reactions_up: 1 } },
        { returnDocument: 'after' }
      );
      if (!result) return Response.json({ error: 'Skill not found' }, { status: 404 });

      return Response.json({ ok: true, reactions_up: result.reactions_up || 1 });
    }

    // Creator application — anyone can apply to list their tools
    if (path === '/creator-apply') {
      const rl = rateLimit(request, 10, 60_000); if (rl) return rl;
      const body = await request.json();
      const tl = tooLong(body); if (tl) return Response.json({ error: tl }, { status: 400 })
      const email = (body.email || '').toString().trim().toLowerCase();
      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        return Response.json({ ok: false, error: 'Valid email is required' }, { status: 400 });
      }

      // Check for duplicate application
      const existing = await database.collection('creator_applications').findOne({ email });
      if (existing) {
        return Response.json({ ok: false, error: 'An application with this email already exists.' }, { status: 409 });
      }

      const application = {
        id: uuidv4(),
        name: (body.name || '').toString().trim().slice(0, 100),
        email,
        github: (body.github || '').toString().trim().slice(0, 60),
        twitter: (body.twitter || '').toString().trim().slice(0, 60),
        bio: (body.bio || '').toString().trim().slice(0, 500),
        what_you_want_to_list: (body.what_you_want_to_list || '').toString().trim().slice(0, 500),
        status: 'pending',
        created_at: new Date(),
      };

      // Content-safety screen (prompt injection / XSS / obfuscated payloads / LLM
      // fallback). Blocked applications are stored (not lost, admin can review)
      // but kept out of the normal pending queue — the applicant sees the same
      // success response either way so a scripted attacker gets no signal.
      const safety = await screenSubmission({
        name: application.name, github: application.github, twitter: application.twitter,
        bio: application.bio, what_you_want_to_list: application.what_you_want_to_list,
      });
      if (safety.flagged) {
        application.status = 'blocked';
        application.flagged = true;
        application.flag_reasons = safety.reasons;
        application.flag_method = safety.method;
        await database.collection('creator_applications').insertOne(application);
        await sendSecurityAlert(
          'Blocked creator application',
          `Email: ${email}\nReasons: ${safety.reasons.join(', ')}\nMethod: ${safety.method}\nApplication id: ${application.id}`
        );
        return Response.json({ ok: true, message: 'Application received! We review every application and reply within a few days.' });
      }

      await database.collection('creator_applications').insertOne(application);
      return Response.json({ ok: true, message: 'Application received! We review every application and reply within a few days.' });
    }

    // Admin: approve a creator application, generate API key, upsert creator record
    if (path === '/creator-applications/approve') {
      const denied = requireAdmin(request);
      if (denied) return denied;

      const body = await request.json();
      const { id, notes } = body;
      if (!id) return Response.json({ error: 'Application id required' }, { status: 400 });

      const application = await database.collection('creator_applications').findOne({ id });
      if (!application) return Response.json({ error: 'Application not found' }, { status: 404 });

      const apiKey = uuidv4();
      const now = new Date();

      await database.collection('creator_applications').updateOne(
        { id },
        { $set: { status: 'approved', approved_at: now, api_key: apiKey, notes: notes || '' } }
      );

      await database.collection('creators').updateOne(
        { id },
        {
          $set: {
            id,
            name: application.name,
            email: application.email,
            github: application.github,
            api_key: apiKey,
            revenue_split: 0.85,
            approved_at: now,
            status: 'active',
          },
        },
        { upsert: true }
      );

      return Response.json({ ok: true, api_key: apiKey });
    }

    return Response.json({ error: 'Not found' }, { status: 404 });
    
  } catch (error) {
    console.error('API Error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}