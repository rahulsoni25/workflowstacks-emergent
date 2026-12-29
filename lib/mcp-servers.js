// MCP servers for Claude, each checked against its maintainer's own documentation
// and package registry on MCP_CHECKED. "Checked" means the package exists, is not
// marked deprecated, and the config matches the maintainer's README. It does not
// mean that we ran it, so no page may say so.
//
// On 2026-12-26 six of the twelve entries still used packages from the archived
// modelcontextprotocol/servers-archived repo (npm: "Archived and unmaintained; no
// security guarantees"). Five now point at the current server, with the change
// explained in `changed`; Puppeteer was merged into Playwright (next.config.js).
// Re-check with: npm view <package> deprecated
//
// `config`  goes into claude_desktop_config.json, and into the Cursor and Claude
//           Code installs built from it.
// `remote`  is for a server that is hosted by its vendor and has no local package.
export const MCP_CHECKED = '2026-12-26'

export const MCP_SERVERS = {
  filesystem: {
    slug: 'filesystem',
    name: 'Filesystem',
    blurb: 'Let Claude read and write files in folders you choose.',
    category: 'Files & data',
    repo: 'https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem',
    needs_key: false,
    config: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem', '/path/to/your/folder'] },
    note: 'Needs Node.js 24 or newer. Replace /path/to/your/folder with a real directory. Add more paths as extra args to grant access to multiple folders.',
    source: 'verified',
  },
  github: {
    slug: 'github',
    name: 'GitHub',
    blurb: 'Search repos, read code, open issues and PRs from Claude.',
    category: 'Developer',
    repo: 'https://github.com/github/github-mcp-server',
    needs_key: true,
    key_names: ['GITHUB_PERSONAL_ACCESS_TOKEN'],
    config: { command: 'docker', args: ['run', '-i', '--rm', '-e', 'GITHUB_PERSONAL_ACCESS_TOKEN', 'ghcr.io/github/github-mcp-server'], env: { GITHUB_PERSONAL_ACCESS_TOKEN: 'ghp_your_token_here' } },
    note: 'This runs in Docker, so Docker Desktop has to be open. Create a token at github.com/settings/tokens and give it only the repositories and permissions that Claude needs.',
    changed: 'Older guides use the npm package @modelcontextprotocol/server-github. GitHub says it is deprecated as of April 2025, and npm marks it as archived with no security guarantees. GitHub now maintains its own server, which this config uses.',
    source: 'verified',
  },
  'brave-search': {
    slug: 'brave-search',
    name: 'Brave Search',
    blurb: 'Give Claude live web search via the Brave Search API.',
    category: 'Search & web',
    repo: 'https://github.com/brave/brave-search-mcp-server',
    needs_key: true,
    key_names: ['BRAVE_API_KEY'],
    config: { command: 'npx', args: ['-y', '@brave/brave-search-mcp-server', '--transport', 'stdio'], env: { BRAVE_API_KEY: 'your_brave_api_key' } },
    note: 'Open a Brave Search API account, choose a plan and create the key in its dashboard. Check the current price there first. Local search and some extra result fields need a higher plan.',
    changed: 'Older guides use @modelcontextprotocol/server-brave-search. npm lists that package as no longer supported. Brave now publishes its own server, which adds image, video and news search.',
    source: 'verified',
  },
  memory: {
    slug: 'memory',
    name: 'Memory (knowledge graph)',
    blurb: 'Persistent memory across chats via a local knowledge graph.',
    category: 'Productivity',
    repo: 'https://github.com/modelcontextprotocol/servers/tree/main/src/memory',
    needs_key: false,
    config: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-memory'] },
    note: 'Needs Node.js 24 or newer. Stores memory locally. No key needed.',
    source: 'verified',
  },
  'sequential-thinking': {
    slug: 'sequential-thinking',
    name: 'Sequential Thinking',
    blurb: 'Give Claude a structured, step-by-step reasoning scratchpad.',
    category: 'Productivity',
    repo: 'https://github.com/modelcontextprotocol/servers/tree/main/src/sequentialthinking',
    needs_key: false,
    config: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-sequential-thinking'] },
    note: 'Needs Node.js 24 or newer. No key needed.',
    source: 'verified',
  },
  slack: {
    slug: 'slack',
    name: 'Slack',
    blurb: 'Search messages and channels, and write to your Slack workspace, from Claude.',
    category: 'Productivity',
    repo: 'https://docs.slack.dev/ai/slack-mcp-server/connect-to-claude',
    needs_key: false,
    remote: {
      url: 'https://mcp.slack.com/mcp',
      signIn: 'You sign in to Slack in the browser, so there is no token to create or paste.',
      steps: [
        'In Claude Desktop, open the sidebar and go to Customize, then Connectors.',
        'Press +, find Slack and add it.',
        'Sign in to your Slack workspace and approve the access that it lists.',
      ],
      claudeCode: 'claude plugin install slack',
    },
    note: 'A workspace admin has to approve the Slack MCP integration first.',
    changed: 'Older guides have you create a Slack app and paste a bot token into @modelcontextprotocol/server-slack. npm lists that package as no longer supported. Slack now hosts its own MCP server.',
    source: 'verified',
  },
  postgres: {
    slug: 'postgres',
    name: 'PostgreSQL',
    blurb: 'Let Claude run read-only queries against your Postgres database.',
    category: 'Files & data',
    repo: 'https://github.com/crystaldba/postgres-mcp',
    needs_key: false,
    config: { command: 'uvx', args: ['postgres-mcp', '--access-mode=restricted'], env: { DATABASE_URI: 'postgresql://user:pass@localhost:5432/dbname' } },
    note: 'This runs via uvx (Python). Install uv first: see astral.sh/uv. Replace the connection string with your own, and use a database user that can only read what Claude should see. Keep --access-mode=restricted: the default mode can change and delete data.',
    changed: 'Older guides use @modelcontextprotocol/server-postgres. npm marks it as archived and unmaintained, with no security guarantees. Postgres MCP Pro by Crystal DBA is an open-source server that still gets releases. It is not made by the PostgreSQL project.',
    source: 'verified',
  },
  'google-maps': {
    slug: 'google-maps',
    name: 'Google Maps',
    client: 'Claude Code',
    blurb: 'Place search, routes and weather from Google Maps inside Claude Code.',
    category: 'Search & web',
    repo: 'https://developers.google.com/maps/ai/grounding-lite',
    needs_key: true,
    key_names: ['X-Goog-Api-Key'],
    remote: {
      url: 'https://mapstools.googleapis.com/mcp',
      signIn: 'You send a Google Maps API key in a header.',
      steps: [
        'Create an API key in the Google Cloud console and allow it to use the Maps agent tools.',
        'Run the command above with your own key in place of YOUR_API_KEY.',
        'Type /mcp in Claude Code to see whether the server is connected.',
      ],
      claudeCode: 'claude mcp add --transport http google-maps https://mapstools.googleapis.com/mcp --header "X-Goog-Api-Key: YOUR_API_KEY"',
    },
    note: 'Google charges by request after a monthly free allowance, so check its price list and set a budget alert. Its documentation gives the address and the header but no steps for Claude Desktop.',
    changed: 'Older guides use @modelcontextprotocol/server-google-maps. npm lists that package as no longer supported. Google now hosts its own Maps server, with search_places, compute_routes, search_along_route and lookup_weather among its tools.',
    source: 'verified',
  },
  context7: {
    slug: 'context7',
    name: 'Context7 (live docs)',
    blurb: 'Pull up-to-date library docs into Claude so it codes against the real API.',
    category: 'Developer',
    repo: 'https://github.com/upstash/context7',
    needs_key: false,
    config: { command: 'npx', args: ['-y', '@upstash/context7-mcp'] },
    note: 'Works without a key. A free key from context7.com raises the usage limits. Ask Claude to "use context7" when you want current docs.',
    source: 'verified',
    catalog: true,
  },
  playwright: {
    slug: 'playwright',
    name: 'Playwright (browser)',
    blurb: 'Drive a real browser for testing and automation from Claude.',
    category: 'Developer',
    repo: 'https://github.com/microsoft/playwright-mcp',
    needs_key: false,
    config: { command: 'npx', args: ['-y', '@playwright/mcp@latest'] },
    note: 'No key needed. Microsoft-maintained.',
    source: 'verified',
  },
  fetch: {
    slug: 'fetch',
    name: 'Fetch (URL → markdown)',
    blurb: 'Let Claude fetch a web page and read it as clean markdown.',
    category: 'Search & web',
    repo: 'https://github.com/modelcontextprotocol/servers/tree/main/src/fetch',
    needs_key: false,
    config: { command: 'uvx', args: ['mcp-server-fetch'] },
    note: 'This one runs via uvx (Python). Install uv first: see astral.sh/uv. No key needed.',
    source: 'verified',
  },
}

export function getMcpServer(slug) {
  if (!Object.prototype.hasOwnProperty.call(MCP_SERVERS, slug)) return null
  return MCP_SERVERS[slug]
}

// The exact claude_desktop_config.json block a user pastes, as a pretty string.
// Only for servers with a `config`; a hosted one (`remote`) has none.
export function claudeConfigBlock(server) {
  const entry = { command: server.config.command, args: server.config.args }
  if (server.config.env) entry.env = server.config.env
  return JSON.stringify({ mcpServers: { [server.slug]: entry } }, null, 2)
}
