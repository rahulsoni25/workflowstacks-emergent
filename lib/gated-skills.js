import { getDb } from '@/lib/mongo'
import { passesSkillGate, SKILL_GATE_PROJECTION, SKILL_GATE_QUERY } from './skill-gate'
import { qualityRank } from './skill-relevance'

// The catalog pages we ask Google to index, best first, for lists that link to
// them. On 2026-12-26 a crawl found that most of the 81 pages in the sitemap had
// no link from any other page in it, while 783 pages marked noindex had plenty:
// every list ordered by stars, and these are the small tools. Google finds pages
// through links and reads them as a sign of what matters, so /skills lists all of
// them and each /best page lists the ones in its category.
export async function getGatedSkills({ category = null } = {}) {
  try {
    const db = await getDb()
    const docs = await db.collection('skills')
      .find(category ? { $and: [SKILL_GATE_QUERY, { category }] } : SKILL_GATE_QUERY, {
        projection: { ...SKILL_GATE_PROJECTION, category: 1 },
      })
      .limit(3000)
      .toArray()
    return docs
      .filter(passesSkillGate)
      .sort((a, b) => qualityRank(b) - qualityRank(a))
      .map((s) => ({ slug: s.slug, name: s.name || s.slug, category: s.category || null }))
  } catch (e) {
    console.error('[gated-skills] list unavailable:', e?.message || e)
    return []
  }
}
