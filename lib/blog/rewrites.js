// Articles rewritten by hand. The text here replaces the stored copy in Mongo at
// the same address, and the publish date stays. `date` is the day the facts were
// checked, shown as "Updated". No imports, so scripts/quality-check.mjs can load it.
//
// best-mcp-servers-claude-desktop: checked 2026-12-29 against the npm and PyPI
// registries (package status, versions, Node.js requirement) and the pages listed
// under `sources`. Nothing was installed or run, so the text claims no test.
export const REWRITES = {
  'best-mcp-servers-claude-desktop': {
    date: '2026-12-29',
    title: 'Best MCP servers for Claude Desktop: 6 to keep, 6 to replace',
    meta_title: 'Best MCP Servers for Claude Desktop: Keep 6, Replace 6',
    meta_description: 'Six MCP servers for Claude Desktop that are still maintained, six retired packages that older lists still name, what to use instead, and setups to copy.',
    excerpt: 'Six MCP servers that are still maintained, six retired packages that older lists still name, and what to use instead.',
    answer: 'Start with Filesystem, Memory and Playwright. None of them needs an API key. If you followed an older list, including an earlier version of this one, replace the GitHub, Brave Search, Puppeteer, Slack, Postgres and Google Maps packages. npm marks all six as deprecated.',
    tldr: [
      'Filesystem, Memory and Sequential Thinking now need Node.js 24 or newer.',
      'The old Postgres server matters most: its read-only protection can be bypassed.',
      'Add one server at a time. Each one is one more program with access to your files or accounts.',
    ],
    anchor_asset: { kind: 'mcp', url: '/mcp', label: 'MCP server setups for Claude, one page each' },
    body_md: `
An MCP server is a small program that gives Claude one extra ability, such as reading a folder or using a browser.

We read each maker's own pages and the npm registry for this article. We didn't install or test the servers. Package status is from 29 December 2026. Some of the setup pages we read were copies saved in October, November and December, so check the maker's page if something doesn't match.

## Which MCP servers are still maintained?

The first four are in the MCP project's own list of reference servers. The project calls them examples rather than production-ready products, so give them only the access they need.

| Server | What it does | Package |
|---|---|---|
| [Filesystem](/mcp/filesystem) | Reads and writes files in the folders you list | \`@modelcontextprotocol/server-filesystem\` |
| [Memory](/mcp/memory) | Keeps facts between chats | \`@modelcontextprotocol/server-memory\` |
| [Fetch](/mcp/fetch) | Reads a web page as text | \`mcp-server-fetch\`, run with uvx |
| [Sequential Thinking](/mcp/sequential-thinking) | Works through a problem step by step | \`@modelcontextprotocol/server-sequential-thinking\` |
| [Playwright](/mcp/playwright) | Uses a web browser. Made by Microsoft | \`@playwright/mcp\` |
| [Context7](/mcp/context7) | Looks up current documentation for code libraries | \`@upstash/context7-mcp\` |

## Which ones should you replace, and with what?

| Retired package | Use instead | Know first |
|---|---|---|
| \`server-github\` | [GitHub's own server](/mcp/github) | Runs in Docker. GitHub's guide says some people have had trouble with Docker servers in Claude Desktop |
| \`server-brave-search\` | [Brave's own server](/mcp/brave-search) | Needs a Brave API key and a plan. Check the current price first |
| \`server-puppeteer\` | [Playwright](/mcp/playwright) | Its tools have different names, so old prompts may need a change |
| \`server-slack\` | [Slack's own connector](/mcp/slack) | You add it and sign in, with no file to edit. Your Slack admin may have to approve it |
| \`server-postgres\` | [Postgres MCP Pro](/mcp/postgres) in restricted mode | See the warning below |
| \`server-google-maps\` | [Google's own Maps server](/mcp/google-maps) | Needs a Google key, and is paid above a free monthly amount. Google gives no steps for Claude Desktop |

## Why does the old Postgres server matter most?

It was described as read-only, and that protection can be bypassed. Datadog's security team showed that a request containing \`COMMIT;\` ends the read-only step, so the commands after it can change or delete data. The newest version on npm is still 0.6.2, which Datadog lists as unpatched.

Whichever server you use, connect with a database user that can only read. Then a mistake in the server can't change your data.

## How do you set them up?

Look in Claude Desktop's own extension list first, because those install with a click. Open **Settings**, then **Desktop app**, then **Manage** next to **Extensions**.

If yours isn't there:

1. Install Node.js 24 or newer. The Filesystem, Memory and Sequential Thinking packages ask for it.
2. In Claude Desktop, open **Settings**, then **Developer**, then **Edit Config**.
3. Paste one of the blocks below and save the file.
4. Quit Claude Desktop completely and open it again.

Filesystem, Memory and Playwright together:

\`\`\`json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/you/Documents/claude"]
    },
    "memory": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-memory"]
    },
    "playwright": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest"]
    }
  }
}
\`\`\`

Change the folder to one of yours, and list only folders that Claude may change. On Windows, write paths with double backslashes, such as \`C:\\\\Users\\\\you\\\\Documents\\\\claude\`. If npx doesn't start there, the MCP project's guide suggests \`"command": "cmd"\` with \`"/c", "npx"\` at the start of \`args\`.

These blocks always fetch the newest version. The MCP project advises naming an exact version instead, such as \`@modelcontextprotocol/server-filesystem@2.6.0\`, and changing it when a security fix comes out.

Postgres, in restricted mode. Add this inside \`mcpServers\`. It needs uv, a tool that runs Python programs:

\`\`\`json
"postgres": {
  "command": "uvx",
  "args": ["postgres-mcp", "--access-mode=restricted"],
  "env": { "DATABASE_URI": "postgresql://readonly_user:password@localhost:5432/dbname" }
}
\`\`\`

The setups for GitHub, Brave Search and the others are on our [MCP server pages](/mcp), one page for each.

## How do you check whether a server is still maintained?

If it's an npm package, run this with its name. If the answer has a line that starts with DEPRECATED, look for a replacement.

\`\`\`bash
npm view @modelcontextprotocol/server-github
\`\`\`

We ran this kind of check on 1,000 packages. See [how many MCP servers are unmaintained](/guides/unmaintained-mcp-servers).

## What if a server doesn't show up?

Work through these in order:

1. Quit Claude Desktop completely and open it again.
2. Check the file for a missing comma or bracket.
3. Use full folder paths, not short ones.
4. Read the logs. On a Mac they're in \`~/Library/Logs/Claude\`. On Windows they're in \`%APPDATA%\\Claude\\logs\`.

## Questions people ask

### Will a retired server stop working?

Not necessarily. npm still offers these packages. Its notice on the GitHub, Puppeteer and Postgres ones says there are no security guarantees.

### Do these work on the Claude website?

The ones in the config file run on your computer, so they need Claude Desktop. Connectors such as Slack's are added to your Claude account.

### Is it safe to let Claude use my files?

The Filesystem server runs with your own user permissions, and Claude asks before each action. List a folder made for the purpose, not your whole home folder.

### Should I install all twelve?

No. Add one, check that it works, then add the next.
`,
    key_takeaways: [],
    sources: [
      { title: 'MCP project: reference servers, current and archived', url: 'https://github.com/modelcontextprotocol/servers' },
      { title: 'MCP documentation: connect to local servers', url: 'https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers' },
      { title: 'Claude Help Center: local MCP servers on Claude Desktop', url: 'https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop' },
      { title: 'Datadog Security Labs: the Postgres server flaw', url: 'https://securitylabs.datadoghq.com/articles/mcp-vulnerability-case-study-SQL-injection-in-the-postgresql-mcp-server/' },
      { title: 'GitHub MCP server', url: 'https://github.com/github/github-mcp-server' },
      { title: 'Brave Search MCP server', url: 'https://github.com/brave/brave-search-mcp-server' },
      { title: 'Playwright MCP', url: 'https://github.com/microsoft/playwright-mcp' },
      { title: 'Context7', url: 'https://github.com/upstash/context7' },
      { title: 'Postgres MCP Pro', url: 'https://github.com/crystaldba/postgres-mcp' },
      { title: 'Slack connector for Claude', url: 'https://claude.com/marketplace/connectors/slack' },
      { title: 'Google Maps server', url: 'https://developers.google.com/maps/ai/grounding-lite' },
    ],
  },
}

// What a list page, the sitemap, RSS and llms.txt need. The body stays out.
const CARD = ['title', 'excerpt', 'answer']

export function applyRewrite(post, { card = false } = {}) {
  const r = post && Object.prototype.hasOwnProperty.call(REWRITES, post.slug) ? REWRITES[post.slug] : null
  if (!r) return post
  const { date, ...text } = r
  const words = r.body_md.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length
  const shared = { updated_at: `${date}T00:00:00.000Z`, word_count: words, reading_min: Math.max(1, Math.round(words / 220)) }
  if (card) return { ...post, ...Object.fromEntries(CARD.map((k) => [k, r[k]])), ...shared }
  return { ...post, ...text, ...shared, refreshed_at: shared.updated_at }
}
