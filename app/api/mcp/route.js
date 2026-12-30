// WorkflowStacks MCP server — Streamable HTTP transport, stateless, no SDK.
//
// Add this endpoint to an assistant (Claude Code: `claude mcp add --transport
// http workflowstacks <base>/api/mcp`; Claude apps: a custom connector) and it
// can search the catalog and read any listing's summary without sign-in. The
// three library tools ask for sign-in when first used. User-facing help:
// /docs/connector.
//
// Wording rule: tool text, server instructions and results describe data. They
// never tell the model to follow what a listing says and never promote
// anything (Claude connector review criteria and directory policy 2F, 4C). The
// guide and the skill file stay on the website, where the person reads them.
//
// Implements the MCP JSON-RPC surface a tools-only server needs: initialize,
// ping, tools/list, tools/call. Each POST is independent (no sessions, no
// SSE), which the spec explicitly allows for simple servers.

import { loadSkill, searchSkills, factSheet, skillSlug, checkSkillSafety, SITE } from '@/lib/claude-skill'
import { getAccessToken } from '@/lib/oauth-store'
import { addToLibrary, removeFromLibrary, listLibrary } from '@/lib/library'
import { recordInstall } from '@/lib/track-install-server'

export const dynamic = 'force-dynamic'

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05']
const SERVER_INFO = { name: 'workflowstacks', title: 'WorkflowStacks', version: '1.0.0' }
const INSTRUCTIONS =
  'WorkflowStacks is a catalog of open-source AI skills, MCP servers and agents published on GitHub. ' +
  'search_skills finds listings that match a task. get_skill returns a short summary of one listing, with links to its setup guide and source code. ' +
  'install_skill, uninstall_skill and list_my_skills manage the user\'s own saved list and need the user to sign in.'

// Hints follow Claude's connector review criteria: readOnlyHint for tools that
// only read, destructiveHint for tools that change saved data. Nothing here
// reaches outside the WorkflowStacks catalog, hence openWorldHint: false.
const READS = { readOnlyHint: true, destructiveHint: false, openWorldHint: false }
const WRITES = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false }

// Tools that work on the user's own saved list. Without a valid token these
// must fail as an HTTP 401: clients start sign-in only on that, never on a
// 200 that carries an error message.
const SIGNED_IN_TOOLS = new Set(['install_skill', 'uninstall_skill', 'list_my_skills'])

const TOOLS = [
  {
    name: 'search_skills',
    title: 'Search the catalog',
    annotations: { title: 'Search the catalog', ...READS },
    description:
      'Search the WorkflowStacks catalog of open-source AI skills, MCP servers and agent tools by task or topic. ' +
      'Returns the name, slug, category, GitHub stars and a short description of each match.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'What the user wants to do, e.g. "transcribe meetings" or "scrape websites"' },
        category: {
          type: 'string',
          description: 'Optional category filter: claude-skill, mcp-server, ai-agent, prompt, marketing, etc.',
        },
        limit: { type: 'integer', minimum: 1, maximum: 20, description: 'Max results (1-20, default 8)' },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_skill',
    title: 'Read a listing\'s summary',
    annotations: { title: 'Read a listing\'s summary', ...READS },
    description:
      'Returns a short summary of one listing: what it does, what it is useful for, known limits, setup time and cost, GitHub stars, ' +
      'and links to its setup guide and source code. It does not return the setup guide or the skill file itself.',
    inputSchema: {
      type: 'object',
      properties: {
        skill: { type: 'string', description: 'The listing\'s slug (preferred) or id, e.g. "cli-anything"' },
      },
      required: ['skill'],
    },
  },
  {
    name: 'list_my_skills',
    title: 'List saved listings',
    annotations: { title: 'List saved listings', ...READS },
    description: 'List the listings the user has saved to their WorkflowStacks library, from this connector or the website. Needs sign-in.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'install_skill',
    title: 'Save a listing to the library',
    annotations: { title: 'Save a listing to the library', ...WRITES },
    description:
      'Save one listing (by slug or id) to the user\'s WorkflowStacks library. This only adds a bookmark: nothing is installed or run on the user\'s device. Needs sign-in.',
    inputSchema: {
      type: 'object',
      properties: { skill: { type: 'string', description: 'The listing\'s slug (preferred) or id' } },
      required: ['skill'],
    },
  },
  {
    name: 'uninstall_skill',
    title: 'Remove a listing from the library',
    annotations: { title: 'Remove a listing from the library', ...WRITES },
    description: 'Remove one saved listing (by slug or id) from the user\'s WorkflowStacks library. Nothing on the user\'s device changes. Needs sign-in.',
    inputSchema: {
      type: 'object',
      properties: { skill: { type: 'string', description: 'The slug or id of the saved listing to remove' } },
      required: ['skill'],
    },
  },
]

function rpcResult(id, result) {
  return Response.json({ jsonrpc: '2.0', id, result })
}

function rpcError(id, code, message, status = 200) {
  return Response.json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }, { status })
}

function textResult(id, text, isError = false) {
  return rpcResult(id, { content: [{ type: 'text', text }], isError })
}

// The transport-level refusal that makes a client start (or renew) sign-in.
// The header carries the signal; the body is for people reading logs and for
// clients that cannot sign in.
function unauthorized(request, id, message) {
  const base = new URL(request.url).origin
  return new Response(JSON.stringify({ jsonrpc: '2.0', id: id ?? null, error: { code: -32001, message } }), {
    status: 401,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'WWW-Authenticate': `Bearer error="invalid_token", error_description="${message}", resource_metadata="${base}/.well-known/oauth-protected-resource"`,
    },
  })
}

async function callTool(id, name, args = {}, libraryId = null) {
  if (SIGNED_IN_TOOLS.has(name)) {
    if (name === 'list_my_skills') {
      const items = await listLibrary(libraryId)
      if (!items.length) return textResult(id, 'The library is empty. Listings can be saved with install_skill or from any listing page on the website.')
      const lines = items.map((s) => `- ${s.name} (slug: ${s.slug})${s.category ? ` [${s.category}]` : ''}`)
      return textResult(id, `Saved listings:\n\n${lines.join('\n')}`)
    }
    if (name === 'uninstall_skill') {
      const removed = await removeFromLibrary(libraryId, String(args.skill || ''))
      return textResult(id, removed ? `Removed "${args.skill}" from the library.` : `"${args.skill}" was not in the library.`, !removed)
    }
    const skill = await loadSkill(String(args.skill || ''))
    if (!skill) return textResult(id, `No skill found for "${args.skill}". Use search_skills to find the right slug.`, true)
    if (checkSkillSafety(skill).blocked) {
      return textResult(id, `"${skill.title_human || skill.name}" did not pass WorkflowStacks' automated content-safety review, so it cannot be installed.`, true)
    }
    await addToLibrary(libraryId, skill)
    // Same install_events row the site's buttons write (channel 'mcp_install');
    // keyed the way AddToClaude keys it so the catalog counter matches.
    await recordInstall({ skillId: skill.slug || skill.id, channel: 'mcp_install' })
    return textResult(
      id,
      `Saved "${skill.title_human || skill.name}" to the user's library (slug: ${skillSlug(skill)}).`
    )
  }

  if (name === 'search_skills') {
    const results = await searchSkills({
      query: String(args.query || ''),
      category: args.category ? String(args.category) : '',
      limit: Number(args.limit) || 8,
    })
    if (!results.length) {
      return textResult(id, `No skills matched "${args.query}". Try broader keywords, or browse ${SITE}/skills.`)
    }
    const lines = results.map((s) => {
      const stars = s.github_stars ? ` · ★${s.github_stars.toLocaleString('en-US')}` : ''
      return `- ${s.title_human || s.name} (slug: ${s.slug || s.id}) [${s.category}${stars}]\n  ${(s.description_human || s.description || '').slice(0, 180)}`
    })
    return textResult(
      id,
      `Found ${results.length} skills for "${args.query}":\n\n${lines.join('\n')}`
    )
  }

  if (name === 'get_skill') {
    const skill = await loadSkill(String(args.skill || ''))
    if (!skill) return textResult(id, `No skill found for "${args.skill}". Use search_skills to find the right slug.`, true)
    const safety = checkSkillSafety(skill)
    if (safety.blocked) {
      return textResult(id, `"${skill.title_human || skill.name}" did not pass WorkflowStacks' automated content-safety review, so its summary is not available.`, true)
    }
    // Reading a listing in a conversation is the MCP channel's install
    // (channel 'mcp_get'). Awaited so the write survives the function ending;
    // the helper never throws, so a telemetry failure cannot fail the tool.
    await recordInstall({ skillId: skill.slug || skill.id, channel: 'mcp_get' })
    return textResult(id, factSheet(skill))
  }

  return rpcError(id, -32602, `Unknown tool: ${name}`)
}

export async function POST(request) {
  // Dual-mode auth: a Bearer token, when presented, must be valid (this is
  // what claude.ai sends after the OAuth flow — see /oauth/authorize). With
  // no Authorization header the catalog tools still work anonymously, which
  // keeps existing `claude mcp add` / Cursor setups functional.
  const auth = request.headers.get('authorization') || ''
  let libraryId = null
  if (auth.toLowerCase().startsWith('bearer ')) {
    const grant = await getAccessToken(auth.slice(7).trim()).catch(() => null)
    if (grant) libraryId = grant.library_id || null
    if (!grant) return unauthorized(request, null, 'Invalid or expired token')
  }

  let msg
  try {
    msg = await request.json()
  } catch {
    return rpcError(null, -32700, 'Parse error', 400)
  }
  if (Array.isArray(msg)) {
    return rpcError(null, -32600, 'Batch requests are not supported', 400)
  }
  const { id, method, params } = msg || {}
  if (!method) return rpcError(id, -32600, 'Invalid request', 400)

  // Notifications (no id) get an empty 202 per the Streamable HTTP transport.
  if (id === undefined || id === null) {
    return new Response(null, { status: 202 })
  }

  switch (method) {
    case 'initialize': {
      const requested = params?.protocolVersion
      return rpcResult(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      })
    }
    case 'ping':
      return rpcResult(id, {})
    case 'tools/list':
      return rpcResult(id, { tools: TOOLS })
    case 'tools/call': {
      if (!libraryId && SIGNED_IN_TOOLS.has(params?.name)) {
        return unauthorized(request, id, 'Sign in to WorkflowStacks to use your saved library')
      }
      try {
        return await callTool(id, params?.name, params?.arguments, libraryId)
      } catch (e) {
        return textResult(id, `Tool failed: ${e?.message || 'unknown error'}`, true)
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`)
  }
}

// No server-initiated stream and no sessions: GET/DELETE are 405 per spec.
export function GET() {
  return Response.json(
    { name: SERVER_INFO.name, transport: 'streamable-http', endpoint: '/api/mcp', hint: 'POST JSON-RPC messages here' },
    { status: 405, headers: { Allow: 'POST, OPTIONS' } }
  )
}

export function DELETE() {
  return new Response(null, { status: 405, headers: { Allow: 'POST, OPTIONS' } })
}

export function OPTIONS() {
  return new Response(null, { status: 204 })
}
