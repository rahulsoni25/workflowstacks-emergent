// Original data. The sample is public/data/mcp-npm-sample-2026-12-31.csv, and
// every figure in the table can be recomputed from it (ages in whole days up to
// 2026-12-31). Collected and read a second time on 2026-12-31. No package was
// installed or run.
export default {
  slug: 'unmaintained-mcp-servers',
  group: 'MCP servers',
  title: 'How many MCP servers are unmaintained? We checked 1,000',
  metaTitle: 'How Many MCP Servers Are Unmaintained? 1,000 Checked',
  description: 'We checked 1,000 MCP server packages on npm: 1.8% are marked deprecated, and 37% of the older ones had no update in six months. Data and a two-step check.',
  keywords: ['unmaintained mcp servers', 'deprecated mcp servers', 'mcp registry statistics', 'is my mcp server maintained'],
  published: '2026-12-31',
  dataset: {
    name: 'Update and deprecation status of 1,000 MCP server packages on npm',
    description: 'A random sample of 1,000 npm packages listed as active in the official MCP Registry on 31 December 2026, with first and latest publish dates, latest version, npm deprecation status and whether a repository is listed.',
    file: '/data/mcp-npm-sample-2026-12-31.csv',
  },
  answer: 'About 1 in 55 is marked deprecated, and many more have gone quiet. In a random sample of 1,000 npm packages listed as active in the official MCP Registry, 18 carried a deprecation notice on npm. Among packages more than six months old, 37% had no update in the last six months.',
  tldr: [
    'The MCP Registry can list a package as active after npm marks it deprecated, so check npm too.',
    'A deprecated package still installs. AI assistants suggest some old ones by name.',
    'Two commands show whether an npm server is deprecated and when it was last updated.',
  ],
  body: `
We collected these figures on 31 December 2026 from the official MCP Registry and npm. We didn't install or run any server.

## What did we find?

| Check | Result |
|---|---|
| Marked deprecated on npm, but active in the registry | 18 of 1,000 (1.8%) |
| More than 90 days old, with no update in 90 days | 219 of 495 (44%) |
| More than 180 days old, with no update in 180 days | 106 of 287 (37%) |
| No code repository named on npm | 72 of 1,000 (7.2%) |
| Median time since first published | 88 days |
| Median time since the latest version | 41 days |

Because this is a sample, the true share of deprecated packages is likely between 1.1% and 2.8%.

Most of these packages are new. Half were first published in the last 88 days, which is why the two "no update" rows count only the older ones. A quiet package isn't always an abandoned one: a small server may simply be finished. A deprecation notice is different, because someone put it there on purpose.

## What do the 18 deprecation notices say?

Deprecated doesn't always mean dead. We read all 18 notices:

- **Nine point to a new name, a replacement or a hosted version.** Four of these come from one publisher.
- **Five say the package has ended.** They mention that it was retired or discontinued, that no new versions will come, or that its service no longer answers.
- **Four give only npm's standard text,** "Package no longer supported", with no reason.

So read the notice before you remove a server. It may name the package to move to.

## Does the MCP Registry tell you when a package is deprecated?

Not always. The registry has its own "deprecated" label, and 1,733 of its 113,189 current entries carried it. That label and npm's are separate. All 18 packages above were deprecated on npm while the registry still listed them as active.

## Why do old servers still get installed?

Partly because AI assistants suggest them. In November 2026, Help Net Security reported on research by Glow Labs, which read real AI coding sessions where deprecated servers turned up. In 98% of them, the assistant appears to have filled in the old package name from its training data. The article doesn't say how many sessions that was.

A deprecated package also still installs through \`npx\`, so nothing stops you.

npm marks all of these early servers from the MCP project as deprecated:

| Package, after \`@modelcontextprotocol/\` | Last published |
|---|---|
| \`server-postgres\` | 4 December 2024 |
| \`server-brave-search\` | 4 December 2024 |
| \`server-google-maps\` | 4 December 2024 |
| \`server-everart\` | 4 December 2024 |
| \`server-gdrive\` | 14 January 2025 |
| \`server-aws-kb-retrieval\` | 14 January 2025 |
| \`server-github\` | 8 April 2025 |
| \`server-slack\` | 25 April 2025 |
| \`server-gitlab\` | 25 April 2025 |
| \`server-redis\` | 25 April 2025 |
| \`server-puppeteer\` | 12 May 2025 |

For what to use instead of six of them, see [which MCP servers to keep and replace in Claude Desktop](/blog/best-mcp-servers-claude-desktop).

## How do you check a server before you install it?

1. Ask npm whether it's deprecated. If this prints a message, read it and look for a replacement. If it prints nothing, there is no notice.

   \`\`\`bash
   npm view PACKAGE-NAME deprecated
   \`\`\`

2. See when each version came out. Look at the date beside the newest version number, not at "modified", which can change without a new version.

   \`\`\`bash
   npm view PACKAGE-NAME time
   \`\`\`

3. Open its code repository. Look for an "archived" banner and for recent answers to issues.
4. Prefer the server made by the company whose product it connects to.
5. Give it the least access that works, such as one folder or a read-only database user.

To check the servers you already have, open your MCP config file and run the first command for each package name after \`npx\`.

## How did we count?

We downloaded every current entry in the official registry, 113,189 of them. About two thirds (67%) offer only a hosted address, with no package to install. From the active entries we took all 23,740 different npm package names and picked 1,000 at random. For each one we read the latest version, its dates and any deprecation notice from npm. Later the same day we read all 1,000 again, and nothing had changed.

You can [download the 1,000 packages as a CSV file](/data/mcp-npm-sample-2026-12-31.csv). You may reuse the data with a link to this page.

## What don't these figures show?

- They cover npm only, not Python or Docker packages, and not hosted servers.
- The registry lists what publishers send in, including forks and tests.
- One publisher accounts for 5 of the 18 deprecated packages.
- They say nothing about whether a server is safe or good.

A larger study by Oktopost looked at registry entries rather than npm packages, on 24 September 2026. It found that 78.7% of servers listed for at least 90 days had no new registry version in 90 days. That isn't the same measure as our 44%, because a package can be updated without a new registry entry.
`,
  sources: [
    { title: 'Official MCP Registry, read 31 December 2026', url: 'https://registry.modelcontextprotocol.io/' },
    { title: 'npm registry, read 31 December 2026', url: 'https://registry.npmjs.org/' },
    { title: 'Help Net Security: Glow Labs\' research on deprecated MCP servers', url: 'https://www.helpnetsecurity.com/2026/11/03/mcphantom-deprecated-mcp-servers/' },
    { title: 'Oktopost: how often MCP Registry servers are updated', url: 'https://www.oktopost.com/blog/mcp-registry-legacy-servers/' },
  ],
  related: [
    { href: '/blog/best-mcp-servers-claude-desktop', label: 'MCP servers for Claude Desktop: keep or replace' },
    { href: '/mcp', label: 'MCP server setups for Claude' },
    { href: '/guides', label: 'All guides' },
  ],
}
