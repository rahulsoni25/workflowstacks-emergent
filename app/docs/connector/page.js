import Link from 'next/link'
import { SITE_URL, breadcrumbSchema } from '@/lib/schema'

// User help for the MCP server in app/api/mcp/route.js. Keep the tool list,
// the sign-in notes and the limits in step with that file.
export const metadata = {
  title: 'AI Connector Guide: Use WorkflowStacks in Claude | WorkflowStacks',
  description: 'Connect the WorkflowStacks catalog to Claude, Claude Code or Antigravity: setup, the five tools, example prompts, and fixes for common problems.',
  alternates: { canonical: '/docs/connector' },
}

const ENDPOINT = `${SITE_URL}/api/mcp`

const TOOLS = [
  ['search_skills', 'Searches the catalog by task or topic. Returns up to 20 matches.', 'No', 'Reads only'],
  ['get_skill', 'Returns a short summary of one listing: what it does, known limits, setup time and cost, and links to its setup guide and source code.', 'No', 'Reads only'],
  ['list_my_skills', 'Lists the listings you have saved.', 'Yes', 'Reads only'],
  ['install_skill', 'Saves a listing to your library. It is a bookmark: nothing is installed on your computer.', 'Yes', 'Adds to your library'],
  ['uninstall_skill', 'Removes a listing from your library.', 'Yes', 'Removes from your library'],
]

const PROMPTS = [
  ['Search WorkflowStacks for open-source tools that work with n8n workflows and compare the top three.', 'Uses search_skills. No sign-in.'],
  ['Tell me more about the best match: what it does, its limits, and where I can read the setup guide.', 'Uses get_skill. No sign-in.'],
  ['Save that listing to my WorkflowStacks library.', 'Uses install_skill. Asks you to sign in the first time.'],
  ['What have I saved in WorkflowStacks? Remove the ones I no longer need after checking with me.', 'Uses list_my_skills and uninstall_skill.'],
]

const PROBLEMS = [
  ['The assistant does not use the connector', 'Name it in your request, for example "search WorkflowStacks for...". In Claude, also check that the connector is switched on for that conversation.'],
  ['Sign-in fails with "Unknown client" or "Session expired"', 'The sign-in page was open too long or came from an old link. Close it and start the connection again from your AI app.'],
  ['It asks me to sign in again', 'A connection that has not been used for 30 days ends. Connect again in the same browser and your library is still there.'],
  ['My library is empty after I connected', 'The library belongs to the browser you signed in with, not to a name or email address. Connect from the browser where you saved the listings. Clearing cookies there starts a new, empty library.'],
  ['A search finds nothing', 'Use fewer and plainer words, such as "transcription" in place of a full sentence, or leave out the category.'],
  ['A summary is not available', 'The listing did not pass our automated safety review, so its text is withheld.'],
  ['My app refuses to sign in', 'Sign-in currently works with Claude apps, Claude Code, Antigravity and apps that return to an address on your own computer. Search and summaries need no sign-in in any app.'],
]

const H2 = ({ id, children }) => <h2 id={id} className="mt-12 text-2xl font-bold text-text-primary">{children}</h2>
const Code = ({ children }) => (
  <pre className="mt-3 overflow-x-auto rounded-lg border border-[#262B2D] bg-[#101314] p-4 text-[13px] text-text-primary"><code>{children}</code></pre>
)

export default function ConnectorDocsPage() {
  const crumbs = breadcrumbSchema([
    { name: 'Home', path: '/' },
    { name: 'Docs', path: '/docs' },
    { name: 'AI connector', path: '/docs/connector' },
  ])
  return (
    <div className="min-h-screen bg-[#0A0C0D]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }} />
      <div className="container mx-auto max-w-3xl px-4 py-12 text-[15.5px] leading-relaxed text-text-muted">
        <nav aria-label="Breadcrumb" className="text-[12.5px]">
          <Link href="/docs" className="text-text-muted no-underline hover:text-text-primary">← API docs</Link>
        </nav>
        <h1 className="mt-6 text-4xl font-bold tracking-tight text-text-primary">Use WorkflowStacks inside your AI assistant</h1>
        <p className="mt-3">
          The WorkflowStacks connector is an MCP server. It lets an assistant such as Claude search our catalog of open-source AI tools and read a short summary of any listing. It is free. Searching needs no sign-in, and saving listings to your own library does.
        </p>
        <p className="mt-4">The address, for any app that accepts a remote MCP server:</p>
        <Code>{ENDPOINT}</Code>

        <H2 id="setup">Setup</H2>
        <h3 className="mt-6 text-lg font-semibold text-text-primary">Claude on the web, desktop or phone</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>On the web or desktop, open <strong>Customize</strong>, then <strong>Connectors</strong>, and choose <strong>Add custom connector</strong>.</li>
          <li>Paste the address above and save.</li>
          <li>Ask for something in the catalog. When you first use your library, press <strong>Connect</strong> and approve.</li>
        </ol>
        <h3 className="mt-6 text-lg font-semibold text-text-primary">Claude Code</h3>
        <Code>{`claude mcp add --transport http workflowstacks ${ENDPOINT}`}</Code>
        <p className="mt-2">To use your library, type <code>/mcp</code> in a session, pick workflowstacks and sign in.</p>
        <h3 className="mt-6 text-lg font-semibold text-text-primary">Google Antigravity</h3>
        <p className="mt-2">Open <strong>Manage MCP Servers</strong>, then <strong>View raw config</strong>, and add this to <code>~/.gemini/config/mcp_config.json</code>:</p>
        <Code>{JSON.stringify({ mcpServers: { workflowstacks: { serverUrl: ENDPOINT } } }, null, 2)}</Code>
        <p className="mt-2">Then refresh the list of installed servers in settings. Choose <strong>Authenticate</strong> there if you want to use your library.</p>

        <H2 id="tools">The five tools</H2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-[#262B2D] text-text-primary">
                {['Tool', 'What it does', 'Sign-in', 'Effect'].map((h) => <th key={h} className="py-2 pr-4 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {TOOLS.map(([name, does, signIn, effect]) => (
                <tr key={name} className="border-b border-[#262B2D] align-top">
                  <td className="py-2 pr-4"><code className="text-text-primary">{name}</code></td>
                  <td className="py-2 pr-4">{does}</td>
                  <td className="py-2 pr-4">{signIn}</td>
                  <td className="py-2 pr-4">{effect}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4">The connector does not send setup guides, README text or skill files into your conversation. It gives you the link, so you can read the guide and decide. Read a project&apos;s own README before you run any command from it.</p>

        <H2 id="prompts">Example prompts</H2>
        <ul className="mt-4 list-none space-y-4 p-0">
          {PROMPTS.map(([prompt, note]) => (
            <li key={prompt} className="rounded-lg border border-[#262B2D] bg-[#101314] p-4">
              <p className="m-0 text-text-primary">{prompt}</p>
              <p className="mb-0 mt-1 text-[13px]">{note}</p>
            </li>
          ))}
        </ul>

        <H2 id="problems">Common problems</H2>
        <dl className="mt-4 space-y-5">
          {PROBLEMS.map(([q, a]) => (
            <div key={q}>
              <dt className="font-semibold text-text-primary">{q}</dt>
              <dd className="m-0 mt-1">{a}</dd>
            </div>
          ))}
        </dl>

        <H2 id="data">Your data and removing the connector</H2>
        <p className="mt-3">
          The connector receives only what your assistant sends to a tool, such as search words. The <Link href="/privacy#connector" className="text-[#C6F24E] underline underline-offset-2">privacy policy</Link> lists what we keep and for how long. You can delete saved listings in <Link href="/library" className="text-[#C6F24E] underline underline-offset-2">My Library</Link>. To stop access, remove WorkflowStacks from the connectors in your AI app.
        </p>

        <H2 id="support">Support</H2>
        <p className="mt-3">Email <a href="mailto:rahul@workflowstacks.com" className="text-[#C6F24E] underline underline-offset-2">rahul@workflowstacks.com</a> with the app you use and the message you saw.</p>
      </div>
    </div>
  )
}
