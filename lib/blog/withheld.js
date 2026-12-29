// Articles taken off the public site on 2026-12-26, and dated corrections.
//
// Each article below reports a test run, a measurement or a customer result (noted
// beside it) that the writer cannot have had: it is a language model that runs
// nothing, and no record of a real run was found. The byline is a real person's.
// Google asks for first-hand expertise and accurate content, and its spam
// policies name AI pages made in bulk without added value
// (developers.google.com/search/docs/fundamentals/using-gen-ai-content and
// /essentials/spam-policies). None of them was in Google when they came down, so
// their URLs return 404 and no traffic is lost.
//
// The documents stay in Mongo with status `published`. To bring one back, redo it
// from a real run, save it, then delete its line here.
export const WITHHELD_SLUGS = new Set([
  'ai-support-ticket-auto-reply', // "200 tickets in our 2-hour sandbox run"
  'blog-to-linkedin-x-n8n', // "we tried it", with a test dated 2024-11-15
  'claude-code-auto-reply', // timed runs of a template on two n8n instances
  'claude-code-github-mcp', // a test dated two months after publication
  'claude-code-shopify-reviews', // "31-word response in our sandbox run"
  'claude-code-support-agent', // test dated after publication
  'cold-email-n8n-workflow', // 100-lead run with timings
  'customer-feedback-summarizer-n8n-workflow', // "cuts spam by 80 percent in our tests"
  'lead-qualification-auto-booking', // "testing 20 leads in September 2026"
  'n8n-runway-automation', // test dated after publication
  'no-code-ai-support-chatbot', // response times and a free-tier limit
  'score-leads-icp-fit', // "30 minutes per batch to under 2 minutes", no source
  'seo-brief-n8n-claude', // timed test run
  'seo-content-briefs-claude-code-rank-tracker', // "in our tests", API key with a purchase
  'shopify-review-replies-claude', // "10 reviews in 18 seconds"
  'shopify-review-reply-n8n-claude', // test dated after publication
  'weekly-investor-update', // "first-hand test" and office measurements
])

// Shown at the top of an article that stays up, and used as its modified date.
export const CORRECTIONS = {
  'best-mcp-servers-claude-desktop': {
    date: '2026-12-26',
    text: 'An earlier version of this article said that all 12 setups were verified. Six of them used packages that are no longer maintained: GitHub, Brave Search, Puppeteer, Slack, PostgreSQL and Google Maps. If you installed one of those from here, please replace it. The article was rewritten on December 29, 2026.',
    href: '/mcp',
    link: 'See the current setups',
  },
}
