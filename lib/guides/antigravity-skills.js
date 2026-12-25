export default {
  slug: 'antigravity-skills',
  group: 'AI skills',
  title: 'Antigravity skills: how to add them, and what to do when they do not show',
  metaTitle: 'Antigravity Skills: How to Add Them and Fix Missing Ones',
  description: 'The exact folders Antigravity reads for skills in the app, CLI and IDE, how to move Claude skills over, and fixes when a skill does not show in the slash menu.',
  keywords: ['antigravity skills', 'antigravity skills not showing', 'antigravity skills how to add', 'antigravity global skills folder'],
  published: '2026-12-25',
  answer: 'Put the skill folder in .agents/skills/ inside your project, or in ~/.gemini/config/skills/ to use it in every project. The folder must hold a SKILL.md file that starts with a name and description. Type a slash in the prompt box to see it. If it is missing, it is most often in an older folder such as ~/.gemini/antigravity/skills/.',
  tldr: [
    'Project skills: <project>/.agents/skills/<skill>/SKILL.md.',
    'Skills for every project: ~/.gemini/config/skills/<skill>/SKILL.md. On Windows that is %USERPROFILE%\\.gemini\\config\\skills\\.',
    'Antigravity looks one folder deep, so a skill inside another folder is skipped.',
  ],
  body: `
## Which folder Antigravity reads

The folder changed during 2026, and many older tutorials and installers still use the previous one. This is what Google's documentation lists as of December 2026.

| Folder | App | CLI | IDE |
|---|---|---|---|
| \`<project>/.agents/skills/\` | Yes | Yes | Yes |
| \`~/.gemini/config/skills/\` | Yes | Yes | Yes |
| \`~/.agents/skills/\` | Yes | Yes | Not listed |
| \`~/.gemini/antigravity/skills/\` (older) | Not listed | Not listed | Still supported |
| \`~/.gemini/skills/\` | Not listed | Yes | Not listed |
| \`.agent/skills/\` in the project (older) | Still supported | Still supported | Still supported |

If you use more than one of them, pick \`~/.gemini/config/skills/\`. It is the one global folder that all three read.

## Add a skill in two minutes

1. Create the folder. The folder name becomes the command.

\`\`\`bash
mkdir -p ~/.gemini/config/skills/weekly-report
\`\`\`

2. Save this as \`SKILL.md\` inside it.

\`\`\`yaml
---
name: weekly-report
description: Writes the Monday client report from a CSV of ad results. Use when the user asks for a weekly report or client update. Don't use for invoices.
---

1. Read the CSV the user gives you.
2. Compare this week with last week.
3. Write five sentences: what changed, why, and what to do next.
\`\`\`

3. Type \`/weekly-report\` in the prompt box, or ask for a weekly report in your own words. Antigravity rereads skills before each turn, and in the CLI you can force it with \`/skills reload\`.

The "Don't use for" line is Google's own advice. It stops a skill from starting on the wrong request.

## Bring a Claude skill over

Both tools read the same SKILL.md format, so you copy the folder and change nothing inside it.

\`\`\`bash
mkdir -p ~/.gemini/config/skills
cp -R ~/.claude/skills/my-skill ~/.gemini/config/skills/
\`\`\`

The same works for anything from our catalog. Our command line tool saves to the Claude folder, so copy the result across:

\`\`\`bash
npx workflowstacks add claude-seo
mkdir -p ~/.gemini/config/skills
cp -R ~/.claude/skills/claude-seo ~/.gemini/config/skills/
\`\`\`

Copy the folder instead of linking to it. In November 2026 a user reported on Google's developer forum that Antigravity 2.0 on macOS skipped project skills reached through a symbolic link, and that a plain copy worked.

## Skill not showing: check in this order

1. **Folder.** Is it one of the folders in the table above? In July 2026 a user reported that an installer had put its skills in \`~/.gemini/antigravity-ide/skills/\`, where the IDE did not list them. The forum answer was to move them to \`~/.gemini/config/skills/\`.
2. **Depth.** \`skills/my-skill/SKILL.md\` loads. \`skills/marketing/my-skill/SKILL.md\` does not, unless a \`skills.json\` file names it.
3. **File name.** It must be \`SKILL.md\`.
4. **First line.** The file must start with three dashes and a description. Paste it into the [SKILL.md checker](/guides/claude-skills-not-working).
5. **Same name twice.** The project copy wins over the global copy. In the CLI, \`~/.gemini/antigravity-cli/skills/\` wins over both.
6. **Hidden on purpose.** \`disable-slash-command: true\` removes a skill from the slash menu while the agent can still use it.
7. **Remote agents.** Skills on your computer are not available in remote sessions. Commit them to \`.agents/skills\` in the repository or upload them in Customizations.

In the app, Settings, Projects, Customizations shows what was loaded. In the CLI, run \`/skills\`.

## The size limits

| Limit | Value |
|---|---|
| Skill text loaded at once | 24,000 bytes, cut from the bottom |
| All skills, subagents, workflows and MCP tools together | 20,000 tokens |
| Description | 1,024 characters recommended |
| Body | under 500 lines recommended |

When the 20,000 tokens are used up, the largest items are dropped first. Installing a pack of a thousand skills therefore makes your own skills less likely to load. Start with the three or four you will use this week.

## Questions people ask

### What is the difference between .agent and .agents?

\`.agents/skills\`, with an s, is the current default. \`.agent/skills\` is the older name and still works.

### Can one folder serve both Claude Code and Antigravity?

Google's documentation does not list \`~/.claude/skills/\` as a folder that Antigravity reads. Keep one original and copy it to the other place when it changes.

### Are Antigravity skills free?

The format is open and most published skills are free, open-source files on GitHub. Read a skill before you install it, because it can include scripts that your agent will run.
`,
  sources: [
    { title: 'Google Antigravity docs: agent skills', url: 'https://antigravity.google/docs/skills' },
    { title: 'Google Antigravity docs: customization discovery', url: 'https://antigravity.google/docs/customization-discovery.md' },
    { title: 'Google AI developers forum: global skills not showing as slash commands (July to September 2026)', url: 'https://discuss.ai.google.dev/t/global-gsd-skills-not-showing-as-slash-commands/173945' },
    { title: 'Google AI developers forum: skills behind symlinks are not found (November 2026)', url: 'https://discuss.ai.google.dev/t/workspace-skills-under-agents-skills-are-not-discovered-when-using-directory-symlinks-antigravity-2-0-macos/206205' },
  ],
  related: [
    { href: '/for/antigravity', label: 'Open-source skills for Antigravity' },
    { href: '/guides/claude-skills-not-working', label: 'SKILL.md checker and Claude fixes' },
    { href: '/hot', label: 'Fastest-growing skills this week' },
  ],
}
