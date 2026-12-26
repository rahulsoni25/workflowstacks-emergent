export default {
  slug: 'claude-skills-for-marketing',
  group: 'AI skills',
  title: 'Claude skills for marketing: which one to install for the job you have',
  metaTitle: 'Claude Skills for Marketing: Which to Install, by Job',
  description: 'Five free sets of Claude skills for marketing, sorted by the job you have, with install steps, prompts to try and what they cannot do. Sources included.',
  keywords: ['claude skills for marketing', 'best claude skills for marketing', 'claude skills for seo', 'claude marketing plugin'],
  published: '2026-12-26',
  answer: 'Start with Anthropic\'s own Marketing plugin if you use Claude in the app. Choose the open-source marketingskills set if you want a skill for one narrow job, such as pricing or cold email. Add claude-seo only if you use Claude Code and need full site audits.',
  tldr: [
    'All five sets here are free to download. Some of their skills need paid data from another company.',
    'You don\'t need Claude Code for the Marketing plugin, or for skills that you upload as a ZIP.',
    'Install one or two, not all of them. Claude picks a skill by its description, and similar ones compete.',
  ],
  body: `
We read each project's own documentation for this guide. We did not run a performance test, so nothing here says which skill gets better results. Skill counts change often. The ones below come from copies of the projects' pages saved between 21 November and 25 December 2026, so check the project page before you rely on a number.

## What a marketing skill does

A skill is a folder of written instructions, sometimes with scripts, that Claude opens when your request matches it. It gives Claude a method, such as the order to check things in an SEO audit. It doesn't give Claude your sales figures, your rankings or access to your ad account. Those come from files you paste in or tools you connect.

A plugin is a package that can hold several skills and the connectors they use. Skills and plugins are both available on every Claude plan, the free one included. Skills need code execution switched on in Settings, under Capabilities.

## Pick by the job

| Your job | Start with | What you need |
|---|---|---|
| Plan a campaign or draft content | Anthropic Marketing plugin: \`campaign-plan\`, \`draft-content\` | Any Claude plan |
| Check copy against your brand voice | Anthropic Marketing plugin: \`brand-review\` | Your style guide, or it gives a general review |
| Rewrite a landing page | marketingskills: \`copywriting\`, then \`cro\` | The page text and your offer |
| Set prices or shape an offer | marketingskills: \`pricing\`, \`offers\` | Your current prices and costs |
| Write cold emails | marketingskills: \`cold-email\` | Who you're writing to and why |
| Audit a few pages for SEO | marketingskills: \`seo-audit\` | The page addresses, and Search Console data if you have it |
| Audit a whole site | claude-seo: \`/seo audit\` | Claude Code, Python and Node.js |
| Get quoted in AI answers | marketingskills: \`ai-seo\` | The page you want quoted |
| Work from live keyword and backlink data | SE Ranking's seo-skills | An SE Ranking account |

## The five sets, and who each one suits

### 1. Anthropic's Marketing plugin

This is the easiest start for someone who doesn't use a terminal. It covers seven jobs: drafting content, planning a campaign, reviewing copy against your brand, briefing you on competitors, reporting on performance, auditing SEO and writing email sequences. It can connect to tools such as HubSpot, Canva, Ahrefs, Klaviyo and Notion. The performance report is only as good as the data you connect or paste.

In the Claude app, open **Customize**, then **Plugins**, then **Discover**. Find the marketing plugin and choose **Add**. Menu names differ between versions of the app: some show **Plugins** in the sidebar instead of Customize. In Claude Code, run:

\`\`\`bash
claude plugin marketplace add anthropics/knowledge-work-plugins
claude plugin install marketing@knowledge-work-plugins
\`\`\`

### 2. marketingskills, by Corey Haines

This set has 53 skills, each for one narrow job, from A/B tests and app store listings to referrals and SMS. It is the best fit when you know exactly what you need. The licence is MIT.

Install only what you'll use. This command adds two skills to Claude Code, and it needs Node.js 22.20 or newer:

\`\`\`bash
npx skills add coreyhaines31/marketingskills --skill cro copywriting -a claude-code
\`\`\`

If you use Claude in the browser, the project publishes a ready ZIP for each skill on its Releases page, with a name ending in \`-claude-web.zip\`. In Claude, go to **Customize**, then **Skills**, press **+**, choose **Create skill** and then **Upload a skill**. In the newer layout it is **Plugins**, **Add**, **Upload plugin**. Don't upload the ZIP of the whole repository: the project says Claude rejects it.

### 3. claude-seo, by AgriciDaniel

This one is for technical SEO in Claude Code. It has 30 sub-skills, and a full audit can run up to 18 agents at once, so expect it to use more of your Claude plan than a check of one page. It needs Claude Code 1.0.33 or newer, Python 3.11 to 3.14 and Node.js. The licence is MIT. Its paid data add-ons are optional. Run these inside Claude Code:

\`\`\`text
/plugin marketplace add AgriciDaniel/claude-seo
/plugin install claude-seo@agricidaniel-claude-seo
/seo setup
\`\`\`

### 4. seo-skills, by SE Ranking

These skills, 32 in the newest copy we read, work from live SE Ranking data. The skills are MIT licensed, but the data isn't free: most calls use API credits on an SE Ranking account. The project says a 14-day trial is available. It makes sense if you already pay for SE Ranking.

### 5. ai-marketing-skills, by Eric Siu

This is a wide set for agency and growth teams: SEO, outbound sales, video, finance and more. Some of its skills name other services, such as Gong, QuickBooks or Google Search Console, and each skill lists what it needs in its own file, so read that before you install it. The licence is MIT.

## Do this first: write down your product once

Claude can only write specifically about your product if you tell it about your product. The marketingskills set handles this with a skill called \`product-marketing\`, which saves what it learns to \`.agents/product-marketing.md\`. The project says every other skill in the set checks that file first.

You can do the same without the skill. Write one page with these six things and attach it to every marketing request:

1. What you sell, in one sentence a customer would use.
2. Who buys it, and what happened just before they went looking.
3. What they use today instead.
4. The three objections you hear most.
5. Proof you can show, with where each number comes from.
6. Words you never use.

## Prompts to try

Name the skill when you want to be sure Claude uses it.

\`\`\`text
Use the copywriting skill to rewrite this landing page.
Keep every price and fact as it is. If proof is missing,
mark the gap instead of writing a claim.
\`\`\`

\`\`\`text
Use the seo-audit skill on these three pages.
For each problem, show me what you saw on the page.
List separately anything you could not check.
\`\`\`

\`\`\`text
Plan a four-week campaign for this offer.
Budget: [amount]. Channels I can run myself: [list].
Label every forecast as an estimate and say what it rests on.
\`\`\`

## What these skills can't do

- **They don't know your numbers.** Without a connected tool or a file, any search volume, ranking or conversion rate in the answer needs a source before you use it.
- **They can report missing schema that is really there.** The \`seo-audit\` skill itself warns that simple page fetches can't reliably detect structured data. Confirm with Google's Rich Results Test.
- **Some audit figures are estimates.** Without Google API keys, claude-seo gives lab estimates for Core Web Vitals and infers indexing from the page.
- **They shouldn't send or publish by themselves.** Let them draft, and approve each email, post or budget change yourself.

## Check a skill before you install it

Anthropic advises installing skills only from trusted sources, and reviewing anything else before you switch it on. Open \`SKILL.md\` and any scripts. Look for instructions that contact outside addresses, ask for passwords or keys, or send your files somewhere. Be stricter with a skill that will touch client data or an ad account.

## Questions people ask

### Are Claude skills for marketing free?

The five sets here are free to download. You still use your Claude plan's limits, and some skills need paid data from another company.

### Do I need Claude Code?

No. The Marketing plugin and uploaded skill ZIPs work in the Claude app. claude-seo is built for Claude Code.

### How many should I install?

Start with one or two. Claude chooses a skill from its description, so several that cover the same job make it harder to know which one it will use.

### Why isn't Claude using my skill?

Check that it's switched on, then name it in your request. If that doesn't help, follow our [guide to Claude skills that don't work](/guides/claude-skills-not-working).

### Do they work in Codex?

marketingskills has its own Codex install. claude-seo calls its Codex support limited and untested. If a skill doesn't appear there, see [Codex skills not showing up](/guides/codex-skills-not-showing-up).
`,
  sources: [
    { title: 'Claude Help Center: use skills in Claude', url: 'https://support.claude.com/en/articles/12512180-use-skills-in-claude' },
    { title: 'Claude Help Center: use plugins in Claude', url: 'https://support.claude.com/en/articles/13837440-use-plugins-in-claude' },
    { title: 'Anthropic Marketing plugin: README', url: 'https://raw.githubusercontent.com/anthropics/knowledge-work-plugins/HEAD/marketing/README.md' },
    { title: 'marketingskills on GitHub', url: 'https://github.com/coreyhaines31/marketingskills' },
    { title: 'claude-seo on GitHub', url: 'https://github.com/AgriciDaniel/claude-seo' },
    { title: 'SE Ranking seo-skills on GitHub', url: 'https://github.com/seranking/seo-skills' },
    { title: 'ai-marketing-skills on GitHub', url: 'https://github.com/ericosiu/ai-marketing-skills' },
  ],
  related: [
    { href: '/best/marketing', label: 'Marketing skills ranked by GitHub stars' },
    { href: '/guides/claude-skills-not-working', label: 'Claude skills: free SKILL.md checker and fixes' },
    { href: '/guides/claude-skills-not-for-coding', label: 'Claude skills that aren\'t for coding' },
    { href: '/guides/codex-skills-not-showing-up', label: 'Codex skills not showing up: 8 causes' },
  ],
}
