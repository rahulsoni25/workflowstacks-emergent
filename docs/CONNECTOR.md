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
| No text telling Claude to follow outside instructions | Done. Since 2026-12-30 get_skill returns facts and links only (see below) |
| No promotion in tool text | Done. The newsletter tool was removed from the connector |
| Library tools start sign-in with HTTP 401 | Done, tested offline. Not yet tried from Claude |
| Public help page with example prompts and support address | Done, `/docs/connector` |
| Privacy policy covers the connector | Draft. The owner has to confirm it |
| Way in for reviewers | Owner. Sign-in is anonymous, so a reviewer can approve without a password, but starts with an empty library |

## Policy 2F, and how sure we are (2026-12-30)

Rule 2F of the Software Directory Policy (last updated 2026-10-27) says software must not
direct Claude to pull behavioural instructions from external sources dynamically. The live
server does that in words ("follow the skill's instructions"). Three versions were weighed:

1. Reword only, still returning README text and setup steps (this branch until 12-30). The
   order is gone, but a skill's README is instructions for a model, so the content still
   arrives that way. Not enough to rely on.
2. Facts and links only (this branch now). No outside instructions reach the
   conversation. This is the version to submit.
3. The Skills extension for MCP. Cleaner in the long run, but it depends on the apps.

Version 2 removes the reason we can see for a rejection. It is not a promise: a reviewer
could still dislike a catalog of skills as such. The tool names `get_skill` and
`install_skill` also say more than the tools do (one reads a summary, the other saves a
bookmark; rule 2B wants names and text to match). The titles and descriptions say so
plainly. Renaming would break people already connected, so it is left for the owner.
The cost: connected users no longer get the whole guide in the conversation.

Submission (docs read 2026-12-30, stored copies from October): claude.ai/directory/manage,
any paid plan. The server goes in as an MCP connector, and the plugin bundle separately.

## Behaviour to know about

- Signed-out calls to `list_my_skills`, `install_skill` and `uninstall_skill` used to
  return a text hint with status 200. They now return 401. Apps that cannot sign in
  show an error for those three tools only.
- `get_skill` returns a fact sheet: no README text, setup steps, commands or example
  prompts. The person opens the setup guide on the website. The installable SKILL.md from `/api/skills/{slug}/claude-skill` is unchanged.
- Expired sign-in records are refused but never deleted. A TTL index on
  `oauth_grants.expires_at` would remove them; the privacy text says they may remain.
- Callback addresses other than Anthropic's and local ones are allowed one exact
  address at a time (`EXACT_REDIRECTS` in `app/api/oauth/register/route.js`).

## Preview builds on 2026-12-25

Three builds of this branch failed after about 20 seconds (300a5f0, e321f9c, 83e56a5).
The same site files then built from `preview/build-check` (acb7a63) and from this
branch (f95e72b). `preview/seo-growth` had one such failure too (46feddf) and passed on
the next commit. So the failures come and go, and the cause is not known: the logs need
the owner's Vercel login. If a release fails this way, the live site stays as it was.
Read the log, then run the build again.
