// Some listings carry a shell command where the page promises a prompt (for
// example "n8n start --workflow=..."). The page labels those as a command, so
// nobody pastes one into a chat. Conservative: a single line that opens with a
// known program, or that opens with a lowercase word and passes a --flag.
const PROGRAMS = /^(?:\$\s*)?(?:npx?|pnpm|yarn|bunx?|node|deno|python3?|pip3?|uvx?|pipx|docker(?:-compose)?|git|curl|wget|brew|cargo|bash|sh|n8n)\s+\S/

export function looksLikeCommand(text) {
  const t = String(text || '').trim()
  if (!t || t.includes('\n')) return false
  // "git ..." and "docker ..." can open an English sentence, so a flag, a path
  // or a short line has to back the first word up.
  if (PROGRAMS.test(t)) return /\s--?[a-z]|[/\\=@]/i.test(t) || t.split(/\s+/).length <= 4
  return /^[a-z][\w.-]*\s(?:.*\s)?--[a-z][\w-]*/.test(t) && !/[?!]$/.test(t)
}
