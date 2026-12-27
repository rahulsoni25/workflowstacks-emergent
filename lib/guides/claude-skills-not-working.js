export default {
  slug: 'claude-skills-not-working',
  group: 'AI skills',
  title: 'Claude skills not showing up or not working: how to fix it',
  metaTitle: 'Claude Skills Not Showing Up or Working? Fixes + Checker',
  description: 'Paste your SKILL.md into the free checker, then match your symptom to the fix. Covers Claude Code, the Claude app and Cowork, with the official source for each step.',
  keywords: ['claude skills not showing up', 'claude skills not working', 'claude code skills not loading', 'SKILL.md checker'],
  published: '2026-12-25',
  tool: 'skill-checker',
  answer: 'A Claude skill usually fails for one of four reasons: the file is in the wrong folder, the first line of SKILL.md is not three dashes, the description does not say when to use it, or the skill is switched off. In Claude Code, type the skill name after a slash. If it runs that way, the folder is right and the description is the problem.',
  tldr: [
    'Claude Code reads personal skills from ~/.claude/skills/<name>/SKILL.md and project skills from .claude/skills/<name>/SKILL.md.',
    'In the Claude app, skills need code execution switched on, and the ZIP folder name must match the skill name.',
    'Broken YAML does not stop a skill loading in Claude Code. It loads with no description, so Claude never picks it by itself.',
  ],
  body: `
## Find your symptom

| What you see | Most likely cause | What to do |
|---|---|---|
| \`/my-skill\` is not in the menu | Wrong folder, or \`user-invocable: false\` | Check the path in the next section, then run \`/reload-skills\` |
| \`/my-skill\` works, but Claude never uses it by itself | Weak description, broken YAML, or \`disable-model-invocation: true\` | Rewrite the description and run the validator below |
| It worked with 5 skills and stopped with 50 | Descriptions were dropped to fit the listing budget | Run \`/doctor\`, then switch off skills you do not use |
| Claude follows it once, then forgets | The conversation was compacted, or the wording covers one step only | Run the skill again and move key rules to the top of the file |
| The Skills section is missing in the Claude app | Code execution is off | Turn on "Code execution and file creation" in Settings, Capabilities |
| The ZIP upload is refused | Folder name and skill name differ, no SKILL.md, or odd characters | Rename the folder to match \`name\`, then zip the folder |
| The skill folders disappeared from your computer | An older Claude Code version moved them | Look in \`~/.claude/skills/.trash/\` |

## Check the folder first

Claude Code looks in fixed places. One folder too deep is enough to hide a skill.

| Where | Path | Who gets it |
|---|---|---|
| Personal | \`~/.claude/skills/my-skill/SKILL.md\` | You, in every project on this computer |
| Project | \`.claude/skills/my-skill/SKILL.md\` | Everyone who works in that repository |
| Plugin | \`skills/my-skill/SKILL.md\` inside the plugin | Anyone with the plugin on, as \`/plugin-name:my-skill\` |

Three details catch people out:

- **Same name twice.** A personal skill wins over a project skill with the same name, so you may be running an old copy.
- **Reserved folder names.** A folder called \`synced\`, or one that starts with \`anthropic-skills\`, does not load as your own skill.
- **Skills in subfolders.** A skill inside \`apps/web/.claude/skills/\` loads only after Claude reads or edits a file in \`apps/web\`.

Claude Code watches these folders, so a new skill normally appears without a restart. If it does not, run:

\`\`\`text
/reload-skills
\`\`\`

## Then check the first lines of the file

Claude Code reads the settings block only when the opening three dashes are the first line. A blank line, a title or a code fence above them is enough to break it.

This is the smallest skill that works everywhere:

\`\`\`yaml
---
name: weekly-report
description: Writes the Monday client report from a CSV of ad results. Use when the user asks for a weekly report, client update or ad summary.
---

1. Read the CSV the user gives you.
2. Compare this week with last week.
3. Write five sentences: what changed, why, and what to do next.
\`\`\`

A colon followed by a space inside the description breaks the YAML, because YAML reads it as a new setting. Put the whole description in quotes, or remove the colon. In Claude Code the skill still loads, but with empty settings, which is why the slash command works and automatic use does not.

Claude Code 2.1.233 and later can find these files for you:

\`\`\`bash
claude plugin validate ~/.claude/skills
claude plugin validate .claude/skills
\`\`\`

## Fix a skill that Claude ignores

Claude sees only the name and description until it decides to open a skill. The description has to contain the words you would type.

| | Description |
|---|---|
| Ignored | Helps with reports. |
| Used | Writes the Monday client report from a CSV of ad results. Use when the user asks for a weekly report, client update or ad summary. |

Put the main use first. Claude Code cuts the text at 1,536 characters, and the open Agent Skills standard allows 1,024, so stay under 1,024 if you want the same file to work in other tools.

If you have many skills, the list itself is the limit. Claude Code gives skill descriptions a budget of 1% of the model's context window. Past that it keeps every name but drops descriptions, starting with the skills you use least. \`/doctor\` shows the size, \`/skill-doctor\` shows which skills you never use, and the \`skillListingBudgetFraction\` setting raises the budget.

## In the Claude app and Cowork

1. Open Settings, then Capabilities, and turn on **Code execution and file creation**.
2. Open Customize, then Skills, and check that the skill is switched on.
3. To add your own, zip the folder, not the loose file. The folder name must match the skill name.
4. On a Team or Enterprise plan, ask the owner whether skills and user-created skills are allowed. Greyed-out skills usually mean code execution is off for the organization.

Skills are available on every plan: Free, Pro, Max, Ultra, Team and Enterprise. In the newer app layout, **Plugins** in the sidebar takes the place of Customize, and the code execution switch is called **Create and edit files**.

## What the checker looks at

The checker above runs in your browser and sends nothing to us. It applies the published rules: dashes on line 1, a closing line of dashes, a \`name\` of up to 64 lowercase letters, numbers and single hyphens, a description of up to 1,024 characters, no unquoted colon, and a body under 500 lines. It cannot see your folder path or your settings, so use the table at the top for those.

## Questions people ask

### Do I need to restart Claude Code after adding a skill?

Usually not. Claude Code watches the skill folders and picks up changes in the open session. Run \`/reload-skills\` if a new one does not appear.

### Why does /my-skill work when Claude never uses it alone?

The slash command needs only the folder. Automatic use needs a readable description. Either the YAML is broken, the description does not match what you type, or \`disable-model-invocation: true\` is set.

### Do Claude skills work in Antigravity or Codex?

The SKILL.md format is an open standard, so the file usually moves over unchanged. The folder does not. See [where Antigravity looks for skills](/guides/antigravity-skills) and [why Codex skills do not show up](/guides/codex-skills-not-showing-up).
`,
  sources: [
    { title: 'Claude Code docs: skills, including the troubleshooting section', url: 'https://code.claude.com/docs/en/skills' },
    { title: 'Claude Help Center: use skills in Claude', url: 'https://support.claude.com/en/articles/12512180-use-skills-in-claude' },
    { title: 'Agent Skills specification', url: 'https://agentskills.io/specification' },
  ],
  related: [
    { href: '/for/claude-code', label: 'Open-source skills for Claude Code' },
    { href: '/guides/codex-skills-not-showing-up', label: 'Codex skills not showing up: 8 causes' },
    { href: '/guides/antigravity-skills', label: 'Antigravity skills: folders and fixes' },
    { href: '/guides/claude-skills-for-marketing', label: 'Claude skills for marketing: pick by the job' },
    { href: '/guides/claude-skills-not-for-coding', label: 'Claude skills that aren\'t for coding' },
    { href: '/guides/claude-skills-vs-plugins', label: 'Claude skills vs plugins, projects and agents' },
    { href: '/hot', label: 'Fastest-growing skills this week' },
  ],
}
