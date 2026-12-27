export default {
  slug: 'claude-skills-vs-plugins',
  group: 'AI skills',
  title: 'Claude skills vs plugins, projects, connectors and agents: which one you need',
  metaTitle: 'Claude Skills vs Plugins vs Projects: Which to Use',
  description: 'A skill is instructions, a plugin is a package, a project is a workspace and a connector is access. One table to pick from, and what works in each Claude app.',
  keywords: ['claude skills vs plugins', 'claude skills vs projects', 'claude skills vs agents', 'claude skills vs mcp'],
  published: '2026-12-27',
  answer: 'A skill teaches Claude how to do a task. A plugin is a package that can hold several skills, connectors and agents in one install. A project is a workspace that holds the background for one piece of work. A connector lets Claude reach another service. An agent does part of a job separately and reports back.',
  tldr: [
    'Start with one skill. Move to a plugin when you want a whole set, or want to share it.',
    'If you explain the same background again and again, you need a project. If you explain the same steps, you need a skill.',
    'They work together: the project knows the client, the connector brings the data and the skill sets the method.',
  ],
  body: `
We compared what Anthropic's own documentation says about each one. We didn't run tests. Some of the pages we read were copies saved in October and November 2026, and we say so where it matters.

## Pick by what you're trying to fix

| What keeps happening | What you need | Example |
|---|---|---|
| You paste the same instructions again and again | **Skill** | Your weekly report format |
| You explain the same client or subject in every chat | **Project** | One client's brief and files |
| You copy data into Claude from another app | **Connector** (MCP) | Your calendar, files or issue tracker |
| You want a ready-made set, or your team needs the same setup | **Plugin** | Several skills plus the connector they use |
| A side job fills your chat with detail you won't need again | **Agent** (subagent) | Reading many files and returning a summary |

## Skill vs plugin

This is a choice between one thing and a box of things. A skill is a folder with written instructions, and sometimes scripts and reference files. Claude reads its short description first and opens the full text only when your task calls for it.

A plugin is an installable package. It can hold skills, connectors, commands and agents. The skill inside a plugin is the same kind of skill you could add alone.

- **Choose a skill** when you have one job, or want to try something small first.
- **Choose a plugin** when the parts depend on each other, or when several people need the same setup.

In Claude Code the names differ too. A skill called review that you add yourself runs as \`/review\`. The same skill inside a plugin called my-plugin runs as \`/my-plugin:review\`, so you can keep both.

Installing more has a cost. In Claude Code, the name and description of every skill that Claude can start by itself are sent on every turn, even in sessions where you don't use the plugin. They count toward your usage. Turn off the plugins you no longer use.

## Skill vs project

A project holds what Claude should know about one piece of work. A skill holds how to do a task, and it works in any chat. Project knowledge is there in every chat inside that project, while a skill loads only when it's needed.

Anthropic gives a simple signal: if you're copying the same instructions into several projects, make a skill instead.

Projects are available on every plan. Free accounts can have up to five. Anthropic is also rolling out a new version of projects in beta, so yours may look different.

## Skill vs connector (MCP)

A connector gives access and a skill gives method. A calendar connector lets Claude read your meetings. A skill tells it how you like the week summed up. Many jobs need both, which is why some plugins include both.

MCP is the standard that connectors are built on. Developers often say MCP server for the same thing.

## Skill vs agent

A skill adds instructions to the conversation you're in. A subagent works in a separate context and sends back a summary. Use one when a task reads a lot of material, or when several parts can run at the same time. In Claude Code, you can also give a subagent its own skills.

## What works in which app

The same plugin can do more in one app than in another, because each app loads different parts. This table follows Anthropic's support page, in a copy saved on 23 October 2026.

| Part of a plugin | Claude chat | Cowork | Claude Code |
|---|---|---|---|
| Skills | Yes | Yes | Yes |
| Commands | Yes, as a skill | Yes | Yes |
| Agents | Ignored | Yes | Yes |
| Hooks (automatic actions) | Ignored | Yes | Yes |
| Online connector with a fixed address | After you connect it | After you connect it | Yes |
| Connector that runs on your computer | Ignored | Only when the session runs on your computer | Yes |

A plugin that you add to your Claude account also appears in Claude Code when you sign in there with the same account. A plugin that you install from the Claude Code command line stays on that computer.

## Before you install either one

1. Read the skill's \`SKILL.md\` file. It's plain text and shows what Claude will be told to do.
2. For a plugin, look for hooks, scripts and connectors too. In Claude Code, a plugin can run code with your own user permissions.
3. Check who publishes it. Anthropic reviews the plugins in its directory. It doesn't review one you upload yourself or add from a web address.
4. Add one, try it on a real task, then decide on the next.

## Questions people ask

### Do I need a plugin to use a skill?

No. Skills work on their own. A plugin is one way to install them.

### Are Claude skills and plugins free?

Both are available on every Claude plan, Free included, according to Anthropic's help center. Skills need code execution switched on. Anthropic's documentation from October also says that plugins from its public directory show on the Pro, Max, Team and Enterprise plans, so a Free account may see a shorter list. A skill or connector may still use an outside service that charges.

### Can I use a skill, a project and a connector together?

Yes. The project holds the background, the connector brings in live data and the skill sets the method.

### Is MCP the same as a plugin?

No. MCP is how Claude connects to other services. A plugin is a package that can include an MCP connector.

### My plugin is installed but its skill doesn't show. Why?

In Claude Code, plugins load when a session starts, so start a new session or run \`/reload-plugins\` first. If it's still missing, follow our [guide to Claude skills that don't work](/guides/claude-skills-not-working).

### Which skill should I try first?

That depends on your work. See our guides to [skills for marketing](/guides/claude-skills-for-marketing) and [skills that aren't for coding](/guides/claude-skills-not-for-coding).
`,
  sources: [
    { title: 'Claude documentation: connectors, skills and plugins', url: 'https://claude.com/docs/extend/overview' },
    { title: 'Claude documentation: plugin support by app', url: 'https://claude.com/docs/plugins/platform-support' },
    { title: 'Claude documentation: plugins', url: 'https://claude.com/docs/plugins/overview' },
    { title: 'Claude Code documentation: extend Claude Code', url: 'https://code.claude.com/docs/en/features-overview' },
    { title: 'Claude Code documentation: plugins overview', url: 'https://code.claude.com/docs/en/plugins' },
    { title: 'Anthropic: skills explained', url: 'https://claude.com/resources/articles/skills-explained' },
    { title: 'Claude Help Center: what are skills?', url: 'https://support.claude.com/en/articles/12512176-what-are-skills' },
    { title: 'Claude Help Center: use plugins in Claude', url: 'https://support.claude.com/en/articles/13837440-use-plugins-in-claude' },
    { title: 'Claude Help Center: what are projects?', url: 'https://support.claude.com/en/articles/9517075-what-are-projects' },
  ],
  related: [
    { href: '/guides/claude-skills-for-marketing', label: 'Claude skills for marketing: pick by the job' },
    { href: '/guides/claude-skills-not-for-coding', label: 'Claude skills that aren\'t for coding' },
    { href: '/guides/claude-skills-not-working', label: 'Claude skills: free SKILL.md checker and fixes' },
    { href: '/best/claude-skill', label: 'Claude skills ranked by GitHub stars' },
  ],
}
