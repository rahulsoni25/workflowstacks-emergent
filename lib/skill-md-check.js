// Checks the text of a SKILL.md against the published rules. Pure function, no
// dependencies: components/guides/SkillChecker.js runs it in the browser.
//
// Rules and where they come from (read 2026-12-25):
//   code.claude.com/docs/en/skills   opening --- must be line 1; 1,536-character
//                                    cut; under 500 lines; invocation flags
//   agentskills.io/specification     name and description limits
//   antigravity.google/docs/skills   24,000-byte body limit
// Deliberately not a YAML parser. It reports the mistakes it can be sure of
// and says nothing about the rest.
const KNOWN = new Set([
  'name', 'description', 'when_to_use', 'argument-hint', 'arguments', 'disable-model-invocation', 'user-invocable',
  'allowed-tools', 'disallowed-tools', 'model', 'effort', 'context', 'agent', 'background', 'hooks', 'paths', 'shell',
  'metadata', 'license', 'compatibility', 'disable-slash-command',
])
const QUOTED = /^(".*"|'.*')$/s

export function checkSkillMd(input) {
  const out = []
  const add = (level, title, fix) => out.push({ level, title, fix })
  const text = String(input || '').replace(/\r\n?/g, '\n')
  if (!text.trim()) return out

  const lines = text.replace(/^\uFEFF/, '').split('\n')
  if (lines[0].trimEnd() !== '---') {
    const at = lines.findIndex((l) => l.trim() === '---')
    add('error', 'Line 1 is not three dashes', at > 0
      ? `The three dashes are on line ${at + 1}. Delete everything above them, blank lines included.`
      : 'Add a settings block at the very top: three dashes, then name and description, then three dashes.')
    return out
  }
  const end = lines.findIndex((l, i) => i > 0 && l.trimEnd() === '---')
  if (end < 0) {
    add('error', 'The settings block never closes', 'Add a line with three dashes after the last setting.')
    return out
  }

  // Top-level keys, with indented or block (| and >) continuation lines joined on.
  const fields = {}
  let key = null
  for (let i = 1; i < end; i++) {
    const line = lines[i]
    if (/^\t+/.test(line)) add('error', `Line ${i + 1} starts with a tab`, 'YAML does not allow tabs for indenting. Use two spaces.')
    const m = /^([A-Za-z_][\w-]*)\s*:(?:\s+(.*)|\s*)$/.exec(line)
    if (m) { key = m[1]; fields[key] = { line: i + 1, raw: (m[2] || '').trim(), more: [] } }
    else if (key && (/^\s/.test(line) || !line.trim())) fields[key].more.push(line.trim())
    else if (line.trim() && !line.trim().startsWith('#') && !line.trim().startsWith('- ')) add('error', `Line ${i + 1} is not a setting`, 'Each line in the block needs the form "name: value". If this line belongs to the one above, indent it by two spaces.')
  }
  const isBlock = (f) => /^[|>][+-]?$/.test(f.raw)
  const value = (k) => {
    const f = fields[k]
    if (!f) return ''
    const v = (isBlock(f) ? f.more.join(' ') : [f.raw, ...f.more].join(' ')).trim()
    return QUOTED.test(v) ? v.slice(1, -1) : v
  }

  for (const [k, f] of Object.entries(fields)) {
    if (!isBlock(f) && !/^["'[{]/.test(f.raw) && /:(\s|$)/.test(f.raw)) {
      add('error', `The ${k} on line ${f.line} has a colon that breaks the YAML`, `Put the whole ${k} in double quotes, or remove the colon.`)
    }
    if (!KNOWN.has(k)) add('note', `"${k}" is not a known setting`, 'It is ignored without an error. Check the spelling.')
  }

  const name = value('name')
  if (!name) add('warn', 'No name', 'Claude Code and Antigravity fall back to the folder name, but the open standard requires a name.')
  else {
    if (name.length > 64) add('error', `The name has ${name.length} characters`, 'Keep it to 64 or fewer.')
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) add('warn', `The name "${name.slice(0, 64)}" is outside the standard`, 'Use lowercase letters, numbers and single hyphens, such as weekly-report.')
    add('note', `The folder should be called "${name.slice(0, 64)}"`, 'The Claude app refuses a ZIP when the folder name and the skill name differ.')
  }

  const desc = value('description')
  if (!desc) add('error', 'No description', 'The agent uses the description to decide when to use the skill. Say what it does and when to use it.')
  else {
    if (desc.length > 1536) add('error', `The description has ${desc.length.toLocaleString('en-US')} characters`, 'Claude Code cuts it at 1,536, and the open standard allows 1,024.')
    else if (desc.length > 1024) add('warn', `The description has ${desc.length.toLocaleString('en-US')} characters`, 'It fits in Claude Code, but the open standard allows 1,024.')
    if (desc.length < 60) add('warn', 'The description is very short', 'Name the task and the words you would type, so the agent can match your request.')
    if (!/\b(use|when|whenever|if the user|trigger)\b/i.test(desc) && !value('when_to_use')) add('warn', 'The description does not say when to use the skill', 'Add a sentence that starts with "Use when".')
  }

  if (/^(true|yes|on|1)$/i.test(value('disable-model-invocation'))) add('warn', 'Automatic use is switched off', 'disable-model-invocation is on, so Claude runs this skill only when you type its name after a slash.')
  if (/^(false|no|off|0)$/i.test(value('user-invocable'))) add('warn', 'The skill is hidden from the slash menu', 'user-invocable is off. Remove the line if you want to type the name yourself.')

  const body = lines.slice(end + 1).join('\n').trim()
  if (!body) add('error', 'No instructions under the settings block', 'Write the steps the agent should follow below the second line of dashes.')
  const n = body ? body.split('\n').length : 0
  if (n > 500) add('warn', `The instructions run to ${n.toLocaleString('en-US')} lines`, 'Keep SKILL.md under 500 lines and move reference material into separate files.')
  if (new TextEncoder().encode(body).length > 24000) add('warn', 'The instructions are over 24,000 bytes', 'Antigravity cuts the text from the bottom past that size.')
  return out
}

export const SAMPLE_SKILL_MD = `---
name: Weekly Report
description: Helps with reports: weekly and monthly
---

1. Read the CSV the user gives you.
2. Compare this week with last week.
`
