# AI connector (MCP server)

Code: `app/api/mcp/route.js`, sign-in in `app/api/oauth/*` and `app/oauth/authorize`,
user help at `/docs/connector`, privacy section 5. Check changes with
`node scripts/connector-check.mjs`.

## Against Claude's connector review criteria (read 2026-12-25)

Criteria: https://claude.com/docs/connectors/building/review-criteria
Sign-in: https://claude.com/docs/connectors/building/lazy-authentication

| Requirement | State |
|---|---|
| Title and read-only or destructive label on every tool | Done |
| No text telling Claude to follow outside instructions | Done in our wording. A reviewer may still object, because README excerpts are third-party text |
| No promotion in tool text | Done. The newsletter tool was removed from the connector |
| Library tools start sign-in with HTTP 401 | Done, tested offline. Not yet tried from Claude |
| Public help page with example prompts and support address | Done, `/docs/connector` |
| Privacy policy covers the connector | Draft. The owner has to confirm it |
| Way in for reviewers | Owner. Sign-in is anonymous, so a reviewer can approve without a password, but starts with an empty library |

## Behaviour to know about

- Signed-out calls to `list_my_skills`, `install_skill` and `uninstall_skill` used to
  return a text hint with status 200. They now return 401. Apps that cannot sign in
  show an error for those three tools only.
- `get_skill` no longer returns install commands or "introduce yourself" steps. The
  installable SKILL.md from `/api/skills/{slug}/claude-skill` is unchanged.
- Expired sign-in records are refused but never deleted. A TTL index on
  `oauth_grants.expires_at` would remove them; the privacy text says they may remain.
- Callback addresses other than Anthropic's and local ones are allowed one exact
  address at a time (`EXACT_REDIRECTS` in `app/api/oauth/register/route.js`).

## Preview builds on 2026-12-25

Every build of `preview/claude-connector` failed after about 20 seconds (300a5f0,
e321f9c, 83e56a5). The identical files built from `preview/build-check` (acb7a63), as did
the three smaller steps before it. So the files build, and the cause of the failures is
not known: it could be chance, or something tied to the branch such as its build cache.
`preview/seo-growth` had one failure too (46feddf) and passed on the next commit.
The logs need the owner's Vercel login. If a release fails this way, the live site
stays as it was.
