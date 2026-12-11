// Social Audit — grading. Deterministic: the grade comes from the numbers
// read in channels.js, never from the LLM. A dimension with no data is left
// out (not scored as zero) and the report lists it as "not verified", so a
// brand is never marked down for data we could not read.

// What "good" looks like per platform for a brand account. Targets are the
// cadence a small team can sustain, not platform maxima.
const TARGETS = {
  instagram: { posts30d: 12, viewsRatio: 0.2, label: 'Instagram' },
  tiktok: { posts30d: 15, viewsRatio: 0.3, label: 'TikTok' },
  youtube: { posts30d: 4, viewsRatio: 0.1, label: 'YouTube' },
  linkedin: { posts30d: 8, viewsRatio: null, label: 'LinkedIn' },
}

const clamp = (n) => Math.max(0, Math.min(1, n))
export const letter = (s) => (s == null ? '–' : s >= 85 ? 'A' : s >= 70 ? 'B' : s >= 55 ? 'C' : s >= 40 ? 'D' : 'F')

export function scoreChannel(ch) {
  const t = TARGETS[ch.platform]
  const dims = []
  const add = (key, label, weight, value, detail) => dims.push({ key, label, weight, score: value == null ? null : Math.round(value * 100), detail })

  // Audience size — log scale, 1K → ~0.25, 10K → 0.5, 100K → 0.75, 1M → 1.
  add('reach', 'Audience size', 15,
    ch.followers == null ? null : clamp((Math.log10(Math.max(ch.followers, 1)) - 2) / 4),
    ch.followers == null ? 'Follower count not verified' : `${ch.followers.toLocaleString('en-US')} followers`)

  add('cadence', 'Posting consistency', 25,
    ch.posts30d == null ? null : clamp(ch.posts30d / t.posts30d),
    ch.posts30d == null ? 'Posting frequency not verified' : `${ch.posts30d} posts in the last 30 days (target ${t.posts30d})`)

  add('freshness', 'Recency', 15,
    ch.lastPostDaysAgo == null ? null : clamp(1 - (ch.lastPostDaysAgo - 3) / 27),
    ch.lastPostDaysAgo == null ? 'Last post date not verified' : `Last post ${ch.lastPostDaysAgo} day(s) ago`)

  let ratio = null, ratioDetail = 'Views per post not verified'
  if (t.viewsRatio && ch.medianViews != null && ch.followers) {
    const r = ch.medianViews / ch.followers
    ratio = clamp(r / t.viewsRatio)
    ratioDetail = `Median ${ch.medianViews.toLocaleString('en-US')} views per post = ${(r * 100).toFixed(1)}% of followers (strong: ${(t.viewsRatio * 100).toFixed(0)}%+)`
  } else if (ch.medianEngagement != null && ch.followers) {
    const r = ch.medianEngagement / ch.followers
    ratio = clamp(r / 0.03)
    ratioDetail = `Median ${ch.medianEngagement.toLocaleString('en-US')} likes+comments per post = ${(r * 100).toFixed(2)}% of followers (strong: 3%+)`
  }
  add('performance', 'Content performance', 30, ratio, ratioDetail)

  const profileKnown = ch.bio != null || ch.hasLink != null
  const profile = profileKnown ? ((ch.bio ? 0.5 : 0) + (ch.hasLink ? 0.35 : 0) + (ch.verified ? 0.15 : 0)) : null
  add('profile', 'Profile set-up', 15, profile,
    !profileKnown ? 'Bio and link not verified' : [ch.bio ? 'bio filled' : 'no bio', ch.hasLink ? 'link in bio' : 'no link in bio', ch.verified ? 'verified' : null].filter(Boolean).join(', '))

  const known = dims.filter((d) => d.score != null)
  const wsum = known.reduce((a, d) => a + d.weight, 0)
  const score = known.length >= 2 ? Math.round(known.reduce((a, d) => a + d.score * d.weight, 0) / wsum) : null
  return {
    platform: ch.platform, label: t.label, score, grade: letter(score), dims,
    coverage: `${known.length}/${dims.length} checks verified`,
    insufficient: score == null,
  }
}

// Brand level: average of graded channels, plus a presence check (is the
// brand on the platforms it named, and do the handles look like one brand).
export function scoreBrand(brand, channels) {
  const graded = channels.map(scoreChannel)
  const withScore = graded.filter((g) => g.score != null)
  const present = channels.filter((c) => c.url).length
  const followerSum = channels.reduce((a, c) => a + (c.followers || 0), 0)
  // Handle consistency: share of handles that contain the brand's first word.
  const key = String(brand || '').toLowerCase().replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter((w) => w.length > 2)[0] || ''
  const handles = channels.filter((c) => c.handle).map((c) => c.handle.toLowerCase())
  const consistent = key && handles.length ? handles.filter((h) => h.includes(key)).length / handles.length : null
  // Weighted by audience (sqrt of followers) so the channel that carries the
  // brand counts most, with a floor of a quarter of the biggest weight so a
  // neglected channel still pulls the grade down.
  const w = (g) => Math.sqrt(Math.max(channels.find((c) => c.platform === g.platform)?.followers || 0, 1))
  const maxW = Math.max(1, ...withScore.map(w))
  const weight = (g) => Math.max(w(g), maxW / 4)
  const wsum = withScore.reduce((a, g) => a + weight(g), 0)
  const avg = withScore.length ? Math.round(withScore.reduce((a, g) => a + g.score * weight(g), 0) / wsum) : null
  return {
    overall: avg, grade: letter(avg), channels: graded,
    presence: present, followerSum: followerSum || null,
    handleConsistency: consistent == null ? null : Math.round(consistent * 100),
    keyword: key || null,
  }
}
