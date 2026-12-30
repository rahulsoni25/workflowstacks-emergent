#!/usr/bin/env node
// Checks catalog search ranking offline: node scripts/search-check.mjs
//
// The rows are what the live search_skills tool printed on 2026-12-30 (name,
// slug, category, stars, short description). Topics and the original repo
// descriptions are not in that output, so live results can differ in detail.
import assert from 'node:assert'
import { parseSearch, rankSkills, matchAny, matchLabels } from '../lib/search-rank.js'

const row = (name, slug, category, github_stars, description_human = '') => ({ name, slug, category, github_stars, description_human })
const ROWS = [
  row('SMA-outfits: Reveal Real-Time Wealth Flow in Public Equity Markets', 'sma-outfits', 'ai-agent', 867, 'How SMA outfits affect stock prices, for founders navigating market influence.'),
  row('Event-Driven-Stock-Prediction-using-Deep-Learning: Forecast market moves with AI', 'event-driven-stock-prediction-using-deep-learning', 'ai-agent', 207, 'Turn event data into stock price forecasts.'),
  row('HFTFramework: Boost Market Making', 'hftframework', 'ai-agent', 313, 'Improve market making performance.'),
  row('Hedge-Fund-stock-market-analysis: Smarter Trading', 'hedge-fund-stock-market-analysis', 'marketing', 69, 'Analyze stock market data for better returns.'),
  row('daily_stock_analysis: AI-driven market insights', 'daily-stock-analysis', 'analytics', 78945, 'Real-time stock data and news.'),
  row('Marketingskills: Boost Growth', 'marketingskills', 'claude-skill', 69492, 'Get marketing skills for AI agents.'),
  row('dub: Turn Every Link into Measurable Marketing Insight', 'dub', 'marketing', 25368, 'Track clicks, conversions and campaign performance.'),
  row('open_deep_research: Deep Market Insights', 'open-deep-research', 'market-research', 12672, 'Scrape and analyze market data.'),
  row('Marketing Skills', 'marketing-skills', 'mcp-server', 10282, 'Claude skills for marketing: 49 free marketing skills.'),
  row('claude-seo: Boost Rankings with a Full-Stack SEO Skillset', 'claude-seo', 'marketing', 37308, 'SEO sub-skills and agents built for Claude Code.'),
  row('claude-ads: Simplify Ad Ops', 'claude-ads', 'performance-marketing', 12192, 'Paid media operations across 12 ad platforms.'),
  row('MountainProject: Auto-scrape climbing data and post to Reddit', 'mountainproject', 'devtools', 69, 'Pull route info from MountainProject.com.'),
  row('ScraperX-Frontend: Fast Data Collection', 'scraperx-frontend', 'devtools', 21, 'Automate web and social media data scraping.'),
  row('Crawlee: Reliable Web Scraping', 'crawlee', 'devtools', 26884, 'Extract data with Crawlee, a Node.js library.'),
  row('maxun: Turn Any Site into a Structured API in Minutes', 'maxun', 'devtools', 18701, 'Scrape, crawl, and extract data without code.'),
  row('Scrapegraph-ai: AI-driven web scraping', 'scrapegraph-ai', 'devtools', 33276, 'Extract web data, a Python scraper.'),
  row('Clippy.js adds nostalgic UI charm to your website', 'clippy-js', 'ai-agent', 2879, 'The classic Office assistant on any site.'),
  row('n8n-skills: Seamless Automation', 'n8n-skills', 'automation', 6878, 'Let Claude Code generate n8n workflows.'),
  row('AI-Trader: Automate Your Trading Strategy without Writing Code', 'ai-trader', 'ai-agent', 23870, 'Fully automated trades.'),
  row('MoneyPrinterV2: Automate Online Sales', 'moneyprinterv2', 'sales', 32795, 'Automate making money online.'),
  row('MeetingSummarizer', 'meetingsummarizer', 'voice-ai', 191, 'Record, transcribe, and summarize meetings.'),
  row('CoolMeeting', 'coolmeeting', 'ai-agent', 731, 'Java tutorial.'),
]
const search = (q, opts) => rankSkills(ROWS, parseSearch(q), opts).map((s) => s.slug)
const before = (list, a, b) => assert(list.indexOf(a) < list.indexOf(b), `${a} should come before ${b}: ${list.slice(0, 8).join(', ')}`)

let r = search('marketing')
for (const good of ['marketingskills', 'marketing-skills', 'dub', 'claude-seo', 'claude-ads']) {
  for (const bad of ['sma-outfits', 'event-driven-stock-prediction-using-deep-learning', 'hftframework', 'daily-stock-analysis', 'open-deep-research']) before(r, good, bad)
}
before(r, 'marketingskills', 'hedge-fund-stock-market-analysis')
console.log('marketing        ', r.slice(0, 6).join(', '))

r = search('scrape websites')
for (const good of ['crawlee', 'scrapegraph-ai', 'maxun']) before(r, good, 'mountainproject')
console.log('scrape websites  ', r.slice(0, 6).join(', '))

r = search('claude skills for marketing')
assert(r.slice(0, 5).includes('marketingskills')); before(r, 'marketingskills', 'n8n-skills')
console.log('claude skills for', r.slice(0, 6).join(', '))

assert.equal(search('n8n automation')[0], 'n8n-skills')
assert.equal(search('transcribe meetings')[0], 'meetingsummarizer')
// A listing's own name always wins, with or without the hyphen.
for (const q of ['marketing-skills', 'marketing skills', 'Marketing Skills']) assert.equal(search(q)[0], 'marketing-skills', q)
assert.equal(search('marketingskills')[0], 'marketingskills')
assert.equal(search('claude ads')[0], 'claude-ads')
// Words made only of generic terms still work, and short ones stay out of the way.
assert.equal(parseSearch('ai agent').words[0].generic, false)
assert.equal(parseSearch('ai').words.length, 0)
// With an explicit sort, stars stay out of the score and the given order breaks ties.
const tied = [row('Marketing A', 'a', 'x', 1), row('Marketing B', 'b', 'x', 9e4)]
assert.deepEqual(rankSkills(tied, parseSearch('marketing'), { useStars: false }).map((s) => s.slug), ['a', 'b'])
// The database filters are valid patterns and reach the rows ranking needs.
const hits = (ors, s) => ors.some((o) => Object.entries(o).some(([f, c]) => new RegExp(c.$regex, c.$options).test([].concat(s[f] || '').join(' '))))
for (const [q, slug] of [['scrape websites', 'crawlee'], ['marketing', 'marketingskills'], ['n8n automation', 'n8n-skills'], ['google ads', 'claude-ads']]) {
  const s = ROWS.find((x) => x.slug === slug)
  assert(hits(matchAny(parseSearch(q)), s), `${q}: ${slug} not fetched`)
}
assert(hits(matchLabels(parseSearch('n8n automation')), ROWS.find((s) => s.slug === 'n8n-skills')))
assert(!hits(matchLabels(parseSearch('n8n automation')), ROWS.find((s) => s.slug === 'ai-trader')))
assert(!hits(matchAny(parseSearch('ads')), row('Paper', 'p', 'x', 1, 'It downloads files.')))
parseSearch('c++ (test) [x] $where').words.forEach((w) => new RegExp(w.base))
console.log('search-check: ok')
