// Hand-written guides at /guides/<slug>. Each answers one question that Google
// autocomplete shows people typing (docs/SEARCH-DEMAND.md), and each fact in
// it comes from a source listed on the page.
//
// Kept in code, not Mongo, on purpose: they are few, they are reviewed in a
// pull request, and nothing generates them in bulk. Do not wire an LLM
// pipeline to this file. Volume is what got the site filtered in the first
// place (docs/INDEXING-DIAGNOSIS.md).
import claudeSkillsNotWorking from './claude-skills-not-working'
import claudeSkillsMarketing from './claude-skills-for-marketing'
import claudeSkillsNotCoding from './claude-skills-not-for-coding'
import claudeSkillsVsPlugins from './claude-skills-vs-plugins'
import antigravitySkills from './antigravity-skills'
import codexSkills from './codex-skills-not-showing-up'
import n8nAgentTools from './n8n-ai-agent-not-calling-tools'
import aiAvatarCost from './ai-avatar-video-cost-dubai'
import videoBusinessCard from './video-business-card-dubai'

export const GUIDE_LIST = [aiAvatarCost, videoBusinessCard, claudeSkillsMarketing, claudeSkillsNotCoding, claudeSkillsVsPlugins, claudeSkillsNotWorking, codexSkills, antigravitySkills, n8nAgentTools]
export const GUIDES = Object.fromEntries(GUIDE_LIST.map((g) => [g.slug, g]))

export function getGuide(slug) {
  return Object.prototype.hasOwnProperty.call(GUIDES, slug) ? GUIDES[slug] : null
}
