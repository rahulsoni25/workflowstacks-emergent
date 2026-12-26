import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ExternalLink, KeyRound, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { getMcpServer, claudeConfigBlock, MCP_SERVERS, MCP_CHECKED } from '@/lib/mcp-servers'
import { softwareApplicationSchema, breadcrumbSchema } from '@/lib/schema'
import CopyConfig from './CopyConfig'

export function generateStaticParams() {
  return Object.keys(MCP_SERVERS).map((slug) => ({ slug }))
}

export function generateMetadata({ params }) {
  const s = getMcpServer(params.slug)
  if (!s) return {}
  return {
    // "Fetch (URL → markdown)" is a label for a list; a search result needs the short name.
    title: `${s.name.replace(/ \(.*\)$/, '')} MCP Server for ${s.client || 'Claude Desktop'}: Setup | WorkflowStacks`,
    description: s.changed
      ? `${s.blurb} The older npm package is no longer maintained. This is the current setup, checked in ${fmtMonth(MCP_CHECKED)}.`
      : `${s.blurb} The config to paste, what to replace in it, and the Cursor and Claude Code installs. Checked in ${fmtMonth(MCP_CHECKED)}.`,
    alternates: { canonical: `/mcp/${s.slug}` },
  }
}

function fmtMonth(d) {
  return new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}
function fmtDay(d) {
  return new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

const STEPS = [
  'Open Claude Desktop → Settings → Developer → Edit Config.',
  'Paste the block above into claude_desktop_config.json (merge it into "mcpServers" if you already have some).',
  'Fill in any placeholder values (paths, API keys).',
  'Fully quit and reopen Claude Desktop. To check it, press + in the chat box and open Connectors.',
]

export default function McpServerPage({ params }) {
  const server = getMcpServer(params.slug)
  if (!server) notFound()
  const client = server.client || 'Claude Desktop'
  const { remote } = server
  const block = remote ? null : claudeConfigBlock(server)
  // One-click installs derived from the same verified config: Cursor's
  // documented MCP-install deeplink (base64 of the server config), and the
  // claude mcp add-json one-liner for Claude Code.
  const cursorDeeplink = remote ? null : `cursor://anysphere.cursor-deeplink/mcp/install?name=${encodeURIComponent(server.slug)}&config=${encodeURIComponent(
    Buffer.from(JSON.stringify(server.config)).toString('base64')
  )}`
  const claudeAddJson = remote ? remote.claudeCode : `claude mcp add-json ${server.slug} '${JSON.stringify(server.config)}'`

  // SoftwareApplication is what tells search + AI answer engines this is a
  // real, installable tool rather than a plain content page — these MCP
  // pages are the site's most differentiated, least-covered content, so
  // they're the ones that most need the machine-readable signal.
  const app = softwareApplicationSchema({
    name: `${server.name} MCP Server`,
    description: `${server.blurb} Setup for ${client}, ${server.needs_key ? 'requires an API key' : 'no API key needed'}.`,
    url: `/mcp/${server.slug}`,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'macOS, Windows, Linux',
    priceUsd: 0,
  })
  const crumbs = breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'MCP Servers', path: '/mcp' },
    { name: server.name, path: `/mcp/${server.slug}` },
  ])

  return (
    <div className="min-h-screen bg-neptune">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(app) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }} />
      <header className="border-b border-teal-500/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-4">
          <Link href="/mcp">
            <Button variant="ghost" className="text-text-secondary hover:text-white hover:bg-white/5">
              <ArrowLeft className="w-4 h-4 mr-2" />All MCP servers
            </Button>
          </Link>
        </div>
      </header>

      <div className="container mx-auto px-4 py-16 max-w-2xl">
        <p className="text-xs tracking-widest uppercase text-[#C6F24E] font-semibold mb-3">{client} · MCP</p>
        <h1 className="text-4xl font-bold text-white mb-3 leading-tight">Add {server.name} to {client}</h1>
        <p className="text-lg text-text-secondary mb-6">{server.blurb}</p>

        <div className="flex flex-wrap items-center gap-3 mb-8 text-sm">
          <span className="text-text-muted">{server.category}</span>
          {server.needs_key ? (
            <span className="flex items-center gap-1.5 text-amber-300"><KeyRound className="w-4 h-4" />Needs an API key</span>
          ) : (
            <span className="flex items-center gap-1.5 text-[#C6F24E]"><Check className="w-4 h-4" />No key needed</span>
          )}
          <a href={server.repo} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-teal-300 hover:text-teal-200">
            <ExternalLink className="w-4 h-4" />{remote ? 'Official documentation' : 'Source repo'}
          </a>
        </div>

        {server.changed && (
          <div role="note" className="mb-8 rounded-xl border border-amber-300/40 bg-amber-300/10 p-5">
            <h2 className="m-0 text-base font-bold text-white">Do not use the old package</h2>
            <p className="mb-0 mt-2 text-sm leading-relaxed text-text-secondary">{server.changed}</p>
          </div>
        )}

        {remote ? (
          <>
            <h2 className="text-white font-bold text-lg mb-3">Server address</h2>
            <CopyConfig code={remote.url} />
            <p className="mt-3 text-sm text-text-muted">{remote.signIn}</p>
            <h2 className="text-white font-bold text-lg mt-8 mb-3">Claude Code command</h2>
            <CopyConfig code={claudeAddJson} />
          </>
        ) : (
          <>
        <h2 className="text-white font-bold text-lg mb-3">One-click installs</h2>
        <div className="space-y-3 mb-2">
          <a href={cursorDeeplink} className="block">
            <Button className="w-full bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white">
              Add to Cursor — one click
            </Button>
          </a>
          <CopyConfig code={claudeAddJson} />
          <p className="text-sm text-text-muted">
            The Cursor button installs it instantly; the command does the same for Claude Code.
            {server.needs_key ? ' Fill in the placeholder API key afterwards.' : ''}
          </p>
        </div>

        <h2 className="text-white font-bold text-lg mt-8 mb-3">Claude Desktop config (manual)</h2>
        <CopyConfig code={block} />
          </>
        )}
        {server.note && (
          <p className="text-sm text-text-muted mt-3 flex items-start gap-2">
            <span className="text-[#C6F24E] font-bold">›</span>{server.note}
          </p>
        )}

        <h2 className="text-white font-bold text-lg mt-10 mb-4">How to add it</h2>
        <div className="space-y-3 mb-10">
          {(remote ? remote.steps : STEPS).map((s, i) => (
            <Card key={i} className="bg-slate-900/60 border-slate-700/50">
              <CardContent className="py-3.5 flex items-start gap-3">
                <span className="text-[#C6F24E] font-bold text-sm leading-none mt-0.5">{String(i + 1).padStart(2, '0')}</span>
                <p className="text-text-secondary text-sm leading-relaxed">{s}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <p className="text-xs text-text-muted mb-8">
          Checked against the maintainer’s documentation and the package registry on {fmtDay(MCP_CHECKED)}. We have not run every
          server ourselves. If this page and the linked documentation differ, follow the documentation.
        </p>

        <Card className="bg-gradient-to-br from-[#C6F24E]/10 to-transparent border-[#C6F24E]/25">
          <CardContent className="py-5 flex flex-wrap items-center justify-between gap-4">
            <p className="text-text-secondary text-sm">Want a whole automation, not just one tool? <span className="text-white font-semibold">Grab a working workflow template.</span></p>
            <Link href="/templates"><Button className="bg-white/5 hover:bg-white/10 text-white border border-[#323A3C]">Browse templates</Button></Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
