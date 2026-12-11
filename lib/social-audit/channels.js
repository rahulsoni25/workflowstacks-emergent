// Social Audit — reading a brand's public channel numbers.
//
// Zero-guess rule: every number on a channel carries a `source`. A number we
// could not read stays null and the report says "not verified" — the grader
// and the LLM are never handed an invented figure.
//
//   youtube_api    YouTube Data API v3 (YOUTUBE_API_KEY). Free quota, official.
//   bright_data    Bright Data Web Scraper API (BRIGHTDATA_API_KEY + a dataset
//                  id per platform). Paid per record (~$1.5 / 1K); capped per
//                  day by SOCIAL_AUDIT_BD_DAILY_CAP so a traffic spike can't
//                  run up a bill.
//   self_reported  Numbers the visitor typed into the form. Shown as such.
//
// Every fetch() here runs from app/api/social-audit/route.js, which exports
// fetchCache = 'default-no-store' (docs/COSTS.md rule 4). rawFetch is used as
// well so these calls never touch Next's data cache.
import { rawFetch } from '@/lib/raw-fetch'

export const PLATFORMS = ['instagram', 'tiktok', 'youtube', 'linkedin']

const HOSTS = {
  instagram: /(^|\.)instagram\.com$/i,
  tiktok: /(^|\.)tiktok\.com$/i,
  youtube: /(^|\.)(youtube\.com|youtu\.be)$/i,
  linkedin: /(^|\.)linkedin\.com$/i,
}

// Accepts a full URL, "instagram.com/x" or "@x". Returns a canonical URL and
// handle, or null when the input does not belong to that platform.
export function normaliseChannel(platform, raw) {
  let s = String(raw || '').trim()
  if (!s) return null
  if (s.startsWith('@')) {
    const h = s.slice(1).replace(/[^\w.\-]/g, '')
    if (!h) return null
    const base = { instagram: 'https://www.instagram.com/', tiktok: 'https://www.tiktok.com/@', youtube: 'https://www.youtube.com/@', linkedin: 'https://www.linkedin.com/company/' }[platform]
    return { url: base + h + (platform === 'instagram' ? '/' : ''), handle: h }
  }
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s
  let u
  try { u = new URL(s) } catch { return null }
  if (!HOSTS[platform].test(u.hostname)) return null
  const parts = u.pathname.split('/').filter(Boolean)
  let handle = ''
  if (platform === 'instagram') handle = parts[0] || ''
  if (platform === 'tiktok') handle = (parts.find((p) => p.startsWith('@')) || '').slice(1)
  if (platform === 'youtube') handle = parts[0]?.startsWith('@') ? parts[0].slice(1) : (parts[0] === 'channel' || parts[0] === 'c' || parts[0] === 'user') ? parts[1] || '' : ''
  if (platform === 'linkedin') handle = (parts[0] === 'company' || parts[0] === 'in' || parts[0] === 'school') ? parts[1] || '' : ''
  handle = handle.replace(/[^\w.\-]/g, '')
  if (!handle) return null
  u.search = ''; u.hash = ''
  return { url: u.toString(), handle, kind: platform === 'youtube' ? (parts[0] === 'channel' ? 'id' : 'handle') : (platform === 'linkedin' ? parts[0] : undefined) }
}

const num = (v) => {
  if (v == null || v === '') return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  const m = String(v).replace(/,/g, '').trim().match(/^([\d.]+)\s*([kmb])?$/i)
  if (!m) return null
  const mult = { k: 1e3, m: 1e6, b: 1e9 }[(m[2] || '').toLowerCase()] || 1
  return Math.round(parseFloat(m[1]) * mult)
}
const median = (arr) => {
  const a = arr.filter((x) => Number.isFinite(x)).sort((x, y) => x - y)
  if (!a.length) return null
  const mid = Math.floor(a.length / 2)
  return a.length % 2 ? a[mid] : Math.round((a[mid - 1] + a[mid]) / 2)
}
const daysAgo = (d) => {
  const t = new Date(d).getTime()
  return Number.isFinite(t) ? Math.max(0, Math.round((Date.now() - t) / 86400000)) : null
}

// Shared shape for every platform, whatever the source.
export function emptyChannel(platform, norm) {
  return {
    platform, url: norm?.url || null, handle: norm?.handle || null,
    source: 'none', followers: null, totalPosts: null, posts30d: null,
    lastPostDaysAgo: null, medianViews: null, medianEngagement: null,
    bio: null, hasLink: null, verified: null, name: null,
    recentPosts: [], note: null,
  }
}

// Summaries computed from a list of recent posts [{date, views, likes, comments, url, caption, type}].
export function summarisePosts(ch, posts) {
  const recent = posts.filter((p) => p && p.date).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 24)
  ch.recentPosts = recent.slice(0, 12).map((p) => ({
    url: p.url || null, date: p.date, type: p.type || null,
    caption: p.caption ? String(p.caption).slice(0, 160) : null,
    views: num(p.views), likes: num(p.likes), comments: num(p.comments),
  }))
  if (recent.length) {
    ch.lastPostDaysAgo = daysAgo(recent[0].date)
    ch.posts30d = recent.filter((p) => daysAgo(p.date) <= 30).length
    ch.medianViews = median(recent.map((p) => num(p.views)))
    const eng = recent.map((p) => {
      const l = num(p.likes), c = num(p.comments)
      return l == null && c == null ? null : (l || 0) + (c || 0)
    })
    ch.medianEngagement = median(eng)
  }
  return ch
}

// ---------- YouTube Data API ----------
export async function fetchYouTube(norm) {
  const ch = emptyChannel('youtube', norm)
  const key = process.env.YOUTUBE_API_KEY
  if (!key) { ch.note = 'YOUTUBE_API_KEY not set'; return ch }
  const base = 'https://www.googleapis.com/youtube/v3'
  const q = norm.kind === 'id' ? `id=${encodeURIComponent(norm.handle)}` : `forHandle=${encodeURIComponent('@' + norm.handle)}`
  const r = await rawFetch(`${base}/channels?part=snippet,statistics,contentDetails&${q}&key=${key}`)
  if (!r.ok) { ch.note = `YouTube API ${r.status}`; return ch }
  const item = (await r.json()).items?.[0]
  if (!item) { ch.note = 'Channel not found'; return ch }
  ch.source = 'youtube_api'
  ch.name = item.snippet?.title || null
  ch.bio = item.snippet?.description ? item.snippet.description.slice(0, 300) : ''
  ch.followers = item.statistics?.hiddenSubscriberCount ? null : num(item.statistics?.subscriberCount)
  ch.totalPosts = num(item.statistics?.videoCount)
  ch.hasLink = /https?:\/\//.test(item.snippet?.description || '')
  const uploads = item.contentDetails?.relatedPlaylists?.uploads
  if (uploads) {
    const pl = await rawFetch(`${base}/playlistItems?part=contentDetails&maxResults=15&playlistId=${uploads}&key=${key}`)
    if (pl.ok) {
      const ids = ((await pl.json()).items || []).map((i) => i.contentDetails?.videoId).filter(Boolean)
      if (ids.length) {
        const v = await rawFetch(`${base}/videos?part=snippet,statistics&id=${ids.join(',')}&key=${key}`)
        if (v.ok) {
          const vids = ((await v.json()).items || []).map((x) => ({
            url: `https://www.youtube.com/watch?v=${x.id}`, date: x.snippet?.publishedAt,
            caption: x.snippet?.title, views: x.statistics?.viewCount,
            likes: x.statistics?.likeCount, comments: x.statistics?.commentCount, type: 'video',
          }))
          summarisePosts(ch, vids)
        }
      }
    }
  }
  return ch
}

// ---------- Bright Data ----------
// Dataset ids. Instagram profiles is Bright Data's published id; the others
// differ by account plan, so they come from env (copy from the Scraper
// Library in the Bright Data dashboard). A platform without an id is skipped.
export function brightDataDataset(platform) {
  const env = {
    instagram: process.env.BRIGHTDATA_DS_INSTAGRAM || 'gd_l1vikfch901nx3by4',
    tiktok: process.env.BRIGHTDATA_DS_TIKTOK,
    linkedin: process.env.BRIGHTDATA_DS_LINKEDIN,
  }
  return env[platform] || null
}

export async function brightDataTrigger(platform, url) {
  const key = process.env.BRIGHTDATA_API_KEY
  const ds = brightDataDataset(platform)
  if (!key || !ds) return null
  const r = await rawFetch(`https://api.brightdata.com/datasets/v3/trigger?dataset_id=${ds}&format=json&include_errors=true`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([{ url }]),
  })
  if (!r.ok) return null
  const j = await r.json().catch(() => ({}))
  return j.snapshot_id || null
}

// 'running' | 'ready' | 'failed'
export async function brightDataProgress(snapshotId) {
  const r = await rawFetch(`https://api.brightdata.com/datasets/v3/progress/${snapshotId}`, {
    headers: { Authorization: `Bearer ${process.env.BRIGHTDATA_API_KEY}` },
  })
  if (!r.ok) return 'failed'
  const s = (await r.json().catch(() => ({}))).status
  return s === 'ready' ? 'ready' : s === 'failed' ? 'failed' : 'running'
}

export async function brightDataResult(snapshotId) {
  const r = await rawFetch(`https://api.brightdata.com/datasets/v3/snapshot/${snapshotId}?format=json`, {
    headers: { Authorization: `Bearer ${process.env.BRIGHTDATA_API_KEY}` },
  })
  if (!r.ok) return null
  const data = await r.json().catch(() => null)
  return Array.isArray(data) ? data[0] : data
}

// Bright Data field names vary by dataset and version; read the common ones.
const pick = (o, keys) => { for (const k of keys) if (o?.[k] != null && o[k] !== '') return o[k]; return null }

export function mapBrightData(platform, norm, rec) {
  const ch = emptyChannel(platform, norm)
  if (!rec || rec.error || rec.warning_code === 'dead_page') { ch.note = rec?.error || 'Profile not found'; return ch }
  ch.source = 'bright_data'
  ch.name = pick(rec, ['full_name', 'profile_name', 'nickname', 'name'])
  ch.followers = num(pick(rec, ['followers', 'followers_count', 'follower_count', 'subscribers']))
  ch.totalPosts = num(pick(rec, ['posts_count', 'post_count', 'videos_count', 'video_count']))
  ch.bio = String(pick(rec, ['biography', 'bio', 'signature', 'about', 'description']) || '').slice(0, 300)
  ch.hasLink = !!pick(rec, ['external_url', 'bio_link', 'website', 'link_in_bio'])
  ch.verified = !!pick(rec, ['is_verified', 'verified'])
  const rawPosts = pick(rec, ['posts', 'top_videos', 'videos', 'updates']) || []
  const posts = (Array.isArray(rawPosts) ? rawPosts : []).map((p) => ({
    url: pick(p, ['url', 'post_url', 'video_url']),
    date: pick(p, ['datetime', 'date_posted', 'create_time', 'date', 'timestamp']),
    views: pick(p, ['video_view_count', 'views', 'playcount', 'play_count', 'video_play_count']),
    likes: pick(p, ['likes', 'likes_count', 'digg_count', 'num_likes']),
    comments: pick(p, ['comments', 'num_comments', 'comment_count', 'comments_count']),
    caption: pick(p, ['caption', 'description', 'text', 'title']),
    type: pick(p, ['content_type', 'type', 'media_type']),
  }))
  return summarisePosts(ch, posts)
}

// ---------- Self-reported ----------
export function applySelfReported(ch, sr) {
  if (!sr) return ch
  const f = num(sr.followers), v = num(sr.avgViews), p = num(sr.posts30d)
  if (ch.followers == null && f != null) { ch.followers = f; ch.source = ch.source === 'none' ? 'self_reported' : ch.source; ch.selfReported = true }
  if (ch.medianViews == null && v != null) { ch.medianViews = v; ch.selfReported = true; if (ch.source === 'none') ch.source = 'self_reported' }
  if (ch.posts30d == null && p != null) { ch.posts30d = p; ch.selfReported = true; if (ch.source === 'none') ch.source = 'self_reported' }
  return ch
}
