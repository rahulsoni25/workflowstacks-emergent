export default {
  slug: 'codex-skills-not-showing-up',
  group: 'AI skills',
  title: 'Codex skills not showing up? 8 causes and how to fix each one',
  metaTitle: 'Codex Skills Not Showing Up? 8 Causes and Fixes',
  description: 'Run one command to check your skill files, then match the cause: wrong folder, hidden BOM, broken symlink, switched off or over the budget. Sources included.',
  keywords: ['codex skills not showing up', 'codex skills not working', 'codex skills folder', 'codex skills how to install'],
  published: '2026-12-25',
  answer: 'Codex looks for skills in .agents/skills inside your project and in ~/.agents/skills for your user account. Each skill needs its own folder with a file named SKILL.md that starts with a name and a description. If yours is in the right place and still missing, restart Codex, then work through the eight causes below.',
  tldr: [
    'The documented user folder is ~/.agents/skills. OpenAI does not list ~/.codex/skills or .claude/skills.',
    'A hidden byte-order mark at the start of SKILL.md can make Codex skip the file, mostly after editing on Windows.',
    'From Codex CLI 0.176.0 the starting list holds only names and locations, so a vague skill name is easy to miss.',
  ],
  body: `
This guide follows OpenAI's Codex skills documentation and user reports, read on 25 December 2026. Codex changes often, so check your version first with \`codex --version\`.

## Run this check first

On a Mac or Linux, run this from your project folder. It lists every skill file in the two main places and flags three common file problems.

\`\`\`bash
find -L .agents/skills "$HOME/.agents/skills" -mindepth 2 -maxdepth 2 -name SKILL.md 2>/dev/null |
while IFS= read -r f; do
  if [ "$(head -c 3 "$f" | od -An -tx1 | tr -d ' \\n')" = "efbbbf" ]; then echo "HIDDEN BOM      $f"
  elif [ "$(head -n 1 "$f" | tr -d '\\r')" != "---" ]; then echo "NO FRONT MATTER $f"
  elif ! grep -q '^name:' "$f" || ! grep -q '^description:' "$f"; then echo "MISSING FIELD   $f"
  else echo "looks fine      $f"; fi
done
\`\`\`

If it prints nothing, there are no skill files at the right depth in those two folders, so start with causes 1 and 2.

## 1. The skill is in the wrong folder

These are the places OpenAI documents:

| Who it is for | Folder |
|---|---|
| One project | \`.agents/skills\` in the folder you start Codex from, or in any folder above it up to the repository root |
| You, in every project | \`~/.agents/skills\` |
| Everyone on the machine | \`/etc/codex/skills\` |

Older posts mention \`~/.codex/skills\`. The current documentation does not list it, and one user reported that skills kept there were missing from the session's list. Move them to \`~/.agents/skills\`.

Skills saved for Claude Code sit in \`.claude/skills\`, which is not on OpenAI's list either. Copy the skill's whole folder across.

## 2. The file is not at the right depth

The path has to be \`skills/your-skill/SKILL.md\`. Two layouts often go wrong:

- \`skills/SKILL.md\`, with no folder for the skill.
- \`skills/repo-name/skills/your-skill/SKILL.md\`, which happens when you copy a whole repository in.

## 3. The front matter is missing or incomplete

The file must open with this block, and both fields are required:

\`\`\`yaml
---
name: your-skill
description: Say what it does and when Codex should use it.
---
\`\`\`

A colon followed by a space inside an unquoted description can break the YAML. Put the text in quotes if it contains one. The [free SKILL.md checker](/guides/claude-skills-not-working) on our Claude guide catches this, because both tools use the same file format.

## 4. The file has a hidden BOM

Some editors, often on Windows, add three invisible bytes called a BOM to the start of a file. One developer traced missing skills on Codex 0.111.0 to this. The error was \`missing YAML frontmatter delimited by ---\`, even though the block was there.

Save the file as "UTF-8", not "UTF-8 with BOM". If the app shows no error, start a fresh session with \`codex exec\`, which is where that developer saw it.

## 5. The symlink is broken

Codex supports symlinked skill folders. In one report the link itself was wrong: a relative link has to be correct from where the link sits, not from where you ran the command. Test it with \`ls -L .agents/skills\`.

In the same thread an OpenAI maintainer said that live updates do not work through a symlink, so restart Codex after you change a linked skill.

## 6. The skill is switched off

Open \`~/.codex/config.toml\` and look for a \`[[skills.config]]\` entry with \`enabled = false\` that matches the skill. If several entries match, the last one wins. Restart Codex after you edit this file.

## 7. You have too many skills

Codex gives its starting list of skills up to 2% of the model's context window. When the list does not fit, it leaves some skills out and shows a warning. Switch off the ones you do not use, or raise \`skills.max_context_tokens\`, which goes up to 10,000.

## 8. It is listed, but Codex never picks it

This is a different problem. From Codex CLI 0.176.0, the starting list leaves out descriptions by default. A skill called \`helper\` then tells Codex very little.

- **Give it a clear name**, such as \`write-release-notes\`.
- **Call it yourself.** Type \`$\` or run \`/skills\` in the CLI or the IDE extension.
- **Bring descriptions back.** Set \`omit_skill_descriptions = false\` under \`[features]\` in \`~/.codex/config.toml\`, then restart.
- **Check its policy.** \`allow_implicit_invocation: false\` in the skill's \`agents/openai.yaml\` means that it runs only when you call it.

## When it is not your fault

Some reports describe the app and not the skill:

- **Codex Cloud.** A report opened on 8 October 2026 says that skills in a repository's \`.agents/skills\` do not reach the cloud task's list. It was open in the copy we read, saved on 10 October. The reporter could still get Codex to open a skill file by telling it to.
- **Windows desktop app.** Two users reported that skills in their project's \`.agents/skills\` were not found, and one of them said that restarting did not help. The report was open in the copy we read, saved on 27 September 2026.
- **Empty \`$\` picker on a Mac.** In May 2026 one user traced it to an old permission value in \`config.toml\`. Changing \`none\` to \`deny\` fixed it for them.

## Questions people ask

### Where does Codex look for skills?

In \`.agents/skills\` in every folder from your current one up to the repository root, then in \`~/.agents/skills\` and \`/etc/codex/skills\`. It also comes with a few skills of its own.

### Do I need to restart Codex after adding a skill?

Usually not, because Codex detects changes by itself. If the skill does not appear, restart it.

### Can I use a Claude skill in Codex?

Often, yes. Both read a folder with a SKILL.md file. Copy the folder to \`.agents/skills\`, and check the instructions for tools that only Claude has. If the skill fails in Claude too, start with [the Claude guide](/guides/claude-skills-not-working).

### How do I install more skills?

Run \`$skill-installer\` inside Codex for OpenAI's curated ones. You can also browse [open-source skills on WorkflowStacks](/skills). Read any skill before you install it, because it gives instructions to an agent that can run commands.
`,
  sources: [
    { title: 'OpenAI: Build skills', url: 'https://learn.chatgpt.com/docs/build-skills' },
    { title: 'Codex issue 11314: symlinked skills folder', url: 'https://github.com/openai/codex/issues/11314' },
    { title: 'Codex issue 15136: skills in ~/.codex/skills', url: 'https://github.com/openai/codex/issues/15136' },
    { title: 'Codex issue 40458: project skills in the Windows app', url: 'https://github.com/openai/codex/issues/40458' },
    { title: 'Codex issue 52266: skills in Codex Cloud', url: 'https://github.com/openai/codex/issues/52266' },
    { title: 'OpenAI community: empty skills picker', url: 'https://community.openai.com/t/codex-desktop-is-the-empty-skills-picker-a-temporary-upgrade-issue/1381921' },
    { title: 'knightli.com: skills not loaded because of a UTF-8 BOM', url: 'https://knightli.com/en/2026/04/29/codex-skill-not-loaded-because-of-utf-8-bom/' },
  ],
  related: [
    { href: '/guides/claude-skills-not-working', label: 'Claude skills: free SKILL.md checker and fixes' },
    { href: '/guides/antigravity-skills', label: 'Antigravity skills: folders and fixes' },
    { href: '/guides/claude-skills-for-marketing', label: 'Claude skills for marketing: pick by the job' },
    { href: '/skills', label: 'Browse open-source skills' },
  ],
}
