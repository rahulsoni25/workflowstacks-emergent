// Catalog trust gates — shared by every ingest path and the retro-cleanup.
//
// Three jobs:
//  1. isSpamRepo():   reject listings that would betray visitor trust
//     (fork-farms, ToS-violating account-automation bots, and — via
//     isJunkListing() — repos whose "description" is machine data, not a
//     sentence about a tool).
//  2. classifyContentType(): split "tool" (an AI skill someone can use)
//     from "resource" (learning material: awesome-lists, courses, books).
//     Resources keep their pages (SEO) but live on the /learn shelf,
//     out of the skills library, homepage rails, and recommender.
//  3. Mongo filter fragments (TOOLS_ONLY, NOT_WITHDRAWN) so every list and
//     search path agrees on what "in the catalog" means.

// ToS-violating / spam automation categories. Word-boundaried to avoid
// false hits (e.g. "selfhosted" must not match "self-bot").
const SPAM_PATTERN = new RegExp(
  [
    'userbot', 'self[- ]bot', 'selfbot',
    'mass[- ]?dm', 'auto[- ]?follow', 'follow(er)?[- ]?bot',
    'account[- ]?(generator|creator|checker|cracker)',
    'token[- ]?(grabber|stealer|logger)',
    'view[- ]?bot', 'like[- ]?bot', 'vote[- ]?bot',
    '(sms|call|email)[- ]?bomber',
    'combo[- ]?list', 'credential[- ]?stuff',
  ].join('|'),
  'i'
);

// Learning material, not a usable tool. Name/topic driven; description is
// only consulted for the unambiguous "curated list" phrasing.
const RESOURCE_NAME_PATTERN = new RegExp(
  [
    '^awesome([-_]|$)',
    'free[-_]programming',
    'build[-_]your[-_]own',
    '^(coding|tech|developer)[-_]?interview',
    'interview[-_](questions|handbook|prep)',
    'cheat[-_]?sheets?$',
    '(^|[-_])roadmaps?($|[-_])',
    '^free[-_]for[-_]dev',
    '^public[-_]apis$',
    '(^|[-_])books?$',
    '^freecodecamp$',
    '^(the[-_])?(odin|open)[-_]project$',
    'curriculum',
  ].join('|'),
  'i'
);

const RESOURCE_TOPICS = new Set([
  'awesome', 'awesome-list', 'lists', 'books', 'education',
  'interview', 'interview-questions', 'curriculum', 'roadmap',
  'learning-resources', 'cheatsheets', 'tutorials',
]);

function repoText(repo) {
  const topics = repo.github_topics || repo.topics || [];
  return `${repo.name || ''} ${repo.description || ''} ${topics.join(' ')}`;
}

// A listing whose description is not a description. GitHub's description
// field is one line: in this catalog the median is 105 characters and the
// 99th percentile 350 (4,284 docs, 2026-12-08). But repos exist whose
// "description" is a pasted IPTV playlist — github.com/sugeth/xxx, 164 KB of
// #EXTINF lines and stream IPs, which the search auto-discovery path listed
// and published on 2026-08-06 because this gate only knew fork-farms and
// ToS automation — or a scraped HTML page, minified JavaScript, a JSON blob,
// a terms-of-service text. None of them is a tool someone can use, and none
// gives its page an honest one-line summary. Four signatures, surest first;
// the result is the reason recorded in hidden_reason, or null.
//
// Thresholds come from the same export: every legitimate description was
// under 600 characters (longest: kuwala, 576) and the shortest junk one was
// 1,298; no legitimate description carried more than 8 links or addresses
// (a bibliography), the junk ones carried 12 to 1,788.
const PLAYLIST_LINE_RE = /#EXTINF:/g;
const MARKUP_RE = /^\s*(<?!DOCTYPE|<html\b|<\?xml|\(function\s*\(|\/\*|\{\s*")/i;
const LINK_RE = /https?:\/\/|\b\d{1,3}(?:\.\d{1,3}){3}\b/g;
const MAX_DESCRIPTION_CHARS = 1000;
const MAX_LINKS = 10;

export function isJunkListing(repo) {
  const text = typeof repo?.description === 'string' ? repo.description : '';
  if (!text) return null;
  // Two or more #EXTINF entries is playlist content; one could be a parser
  // describing the format it reads.
  if ((text.match(PLAYLIST_LINE_RE) || []).length >= 2) return 'junk-description (m3u playlist)';
  if (MARKUP_RE.test(text)) return 'junk-description (markup or code dump)';
  if ((text.match(LINK_RE) || []).length >= MAX_LINKS) return 'junk-description (link dump)';
  if (text.length > MAX_DESCRIPTION_CHARS) return `junk-description (over ${MAX_DESCRIPTION_CHARS} chars)`;
  return null;
}

// Returns a reason string when the repo must not be listed, else null.
export function isSpamRepo(repo) {
  const stars = repo.github_stars ?? repo.stargazers_count ?? 0;
  const forks = repo.github_forks ?? repo.forks_count ?? 0;
  // Fork-farm signal: organic repos are starred far more than forked.
  // (Catches e.g. a "userbot" with 377 forks on 200 stars.)
  if (forks > stars) return 'fork-ratio';
  if (SPAM_PATTERN.test(repoText(repo))) return 'spam-denylist';
  return isJunkListing(repo);
}

// 'resource' = learning material for the /learn shelf; 'tool' = real listing.
export function classifyContentType(repo) {
  if (RESOURCE_NAME_PATTERN.test(repo.name || '')) return 'resource';
  const topics = repo.github_topics || repo.topics || [];
  if (topics.some((t) => RESOURCE_TOPICS.has(String(t).toLowerCase()))) return 'resource';
  if (/curated list of|list of (free|awesome|curated)/i.test(repo.description || '')) return 'resource';
  return 'tool';
}

// Mongo filter fragment: what belongs in the skills library / recommender.
// Missing content_type (legacy docs not yet re-classified) still shows —
// the cleanup pass backfills them within a day.
export const TOOLS_ONLY = { content_type: { $ne: 'resource' } };

// Mongo filter fragment: not withdrawn from the catalog on purpose. Excludes
// trust-gate spam and junk (hidden), an admin's hidden_reason, a deleted or
// archived repo, and a submission the content-safety screen blocked — the
// same set app/api/agent-rewrite/route.js rewriteCandidates() skips.
//
// This is deliberately NOT `published: { $ne: false }`. published:false is
// also the state of every new repo until the rewrite judge passes its copy,
// and 1,406 of 4,284 listings were in that state on 2026-12-08, 493 of them
// with 1,000+ stars. A draft is a decision about OUR copy, not about whether
// the tool belongs in the catalog: its page and GET /api/skills/<slug> are
// live, so the MCP's get_skill serves it. Use NOT_WITHDRAWN where a caller
// asks for a listing by its own identifier (an exact slug/name search);
// keep `published` for discovery lists, so drafts do not reach browsing.
export const NOT_WITHDRAWN = {
  hidden: { $ne: true },
  hidden_reason: { $in: [null, ''] },
  dead_repo: { $ne: true },
  flagged: { $ne: true },
  rewrite_status: { $ne: 'blocked' },
};
