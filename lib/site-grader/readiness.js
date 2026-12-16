// Site Grader: two extra readings built from the same crawl.
//
// geoDimensions() regroups the rubric's checks into the five questions a
// generative engine has to answer before it can use a site as a source.
// pageReadiness() scores one page on whether an AI answer could cite it.
// Both are arithmetic over signals already collected; nothing is fetched.

const DIMENSIONS = [
  ['access', 'AI crawler access', 'Can AI crawlers reach and read the pages?',
    ['geo.bots', 'geo.ssr', 'seo.robots', 'seo.noindex', 'geo.llms']],
  ['entity', 'Structured data and entity clarity', 'Can a model tell who you are and what you sell?',
    ['seo.jsonld', 'seo.orgSchema', 'seo.schemaValid', 'geo.org', 'geo.orgDepth', 'geo.sameAs', 'geo.name', 'aeo.richTypes']],
  ['answers', 'Answer-ready content', 'Are there direct answers a model can lift?',
    ['aeo.questions', 'aeo.answer', 'aeo.faqBlock', 'aeo.faqSchema', 'aeo.tables', 'aeo.lists', 'aeo.chunks', 'aeo.answerPages', 'geo.compare']],
  ['hygiene', 'Linking and canonical hygiene', 'Is there one clean, linked version of every page?',
    ['seo.canonical', 'seo.dup', 'seo.internal', 'seo.sitemap', 'seo.breadcrumb', 'seo.status']],
  ['proof', 'Citation and proof signals', 'Is there evidence a model can trust and quote?',
    ['geo.stats', 'geo.authors', 'geo.sources', 'geo.research', 'geo.reviews', 'geo.profiles', 'geo.press', 'aeo.dates']],
]

export function geoDimensions(result) {
  const byId = {}
  for (const p of ['seo', 'aeo', 'geo']) for (const c of result.pillars[p].checks) byId[c.id] = c
  const dims = DIMENSIONS.map(([key, name, question, ids]) => {
    const checks = ids.map((id) => byId[id]).filter((c) => c && c.score != null)
    const max = checks.reduce((s, c) => s + c.w, 0)
    const got = checks.reduce((s, c) => s + c.w * c.score, 0)
    const weak = checks.filter((c) => c.score < 0.8).sort((a, b) => b.w * (1 - b.score) - a.w * (1 - a.score))
    return { key, name, question, score: max ? Math.round((100 * got) / max) : null, checks: checks.length,
      weakest: weak.slice(0, 3).map((c) => c.title), weakCount: weak.length }
  })
  const scored = dims.filter((d) => d.score != null)
  return { score: scored.length ? Math.round(scored.reduce((s, d) => s + d.score, 0) / scored.length) : null, dims }
}

const SOCIAL = /(facebook|instagram|twitter|x|linkedin|youtube|tiktok|pinterest|whatsapp|wa|google|goo|gstatic|googleapis|cloudflare|jsdelivr|gravatar|wp)\.(com|me|gl|net|org)$/i

// Ten factors, each 0, 0.5 or 1. Two things an AI engine also weighs cannot
// be read from a crawl and are left out: whether the page says something new,
// and whether it fully answers the question behind it.
const FACTORS = [
  ['Crawlable', (p) => (p.noindex ? 0 : p.canonical ? 1 : 0.5)],
  ['Direct answer up top', (p) => (p.answerWords >= 20 && p.answerWords <= 80 ? 1 : p.answerWords > 0 ? 0.5 : 0)],
  ['Clear structure', (p) => ((p.h1 || []).length === 1 ? 0.5 : 0) + ((p.h2 || []).length >= 2 ? 0.5 : 0)],
  ['Question headings or FAQ', (p) => (p.faqHeading || p.questions >= 2 ? 1 : p.questions === 1 ? 0.5 : 0)],
  ['Lists or tables', (p) => (p.tables > 0 ? 1 : p.lists > 0 || p.ols > 0 ? 0.5 : 0)],
  ['Schema on the page', (p) => (!p.ld || !p.ld.blocks ? 0 : p.ld.faqCount > 0 || (p.ld.types || []).some((t) => /Article|Product|Service|FAQPage|HowTo|MedicalProcedure|LocalBusiness|Dentist|Physician/.test(t)) ? 1 : 0.5)],
  ['Named author or owner', (p) => (p.byline || p.ld?.hasAuthor ? 1 : p.ld?.org?.name || p.siteName ? 0.5 : 0)],
  ['Date shown', (p) => (p.ld?.hasDate || p.dateText || p.timeTags > 0 ? 1 : p.lastModified ? 0.5 : 0)],
  ['Numbers and sources', (p) => (p.stats >= 3 ? 0.5 : p.stats > 0 ? 0.25 : 0) + ((p.extHosts || []).some((h) => !SOCIAL.test(h)) ? 0.5 : 0)],
  ['Enough copy', (p) => (p.words >= 300 ? 1 : p.words >= 150 ? 0.5 : 0)],
]

export function pageReadiness(page) {
  const rows = FACTORS.map(([name, fn]) => { let v = 0; try { v = Math.max(0, Math.min(1, fn(page) || 0)) } catch {} return { name, v } })
  return {
    path: page.path, title: String(page.title || '').slice(0, 90), words: page.words || 0,
    score: Math.round((100 * rows.reduce((s, r) => s + r.v, 0)) / rows.length),
    missing: rows.filter((r) => r.v === 0).map((r) => r.name), partial: rows.filter((r) => r.v > 0 && r.v < 1).map((r) => r.name),
  }
}

export function pagesReadiness(site) {
  return (site.pages || []).filter((p) => p && p.status === 200 && typeof p.words === 'number').map(pageReadiness)
}
