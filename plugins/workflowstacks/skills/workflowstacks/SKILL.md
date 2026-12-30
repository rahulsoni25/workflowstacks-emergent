---
name: workflowstacks
description: Find and install open-source AI tools and skills for any task. Use when the user asks for a tool, skill, integration, or automation they don't have yet — search the WorkflowStacks catalog, read a summary of the best match, and offer to save it to their library.
---

# WorkflowStacks catalog

WorkflowStacks is a free marketplace of open-source AI skills, MCP
servers, and agent tools curated from GitHub. This plugin connects it as an
MCP server, so the catalog is searchable from inside the conversation.

## When to use

- The user wants a capability you don't currently have (scrape a site,
  transcribe audio, drive a desktop app, automate ads reporting…).
- The user asks "is there a tool/skill for X?"
- The user wants to build an agent and needs building blocks.

## How to work

1. Call `search_skills` with the user's task in plain words.
2. Pick the best result (stars and category help) and call `get_skill` with
   its slug. The result is a short summary with links: tell the user what the
   tool does and its limits, give them the setup guide's link, and let them
   decide.
3. If it fits well, offer to save it with `install_skill` so
   `list_my_skills` can recall it in future conversations (requires the
   user to sign in; if they would rather not, give them the listing's page
   URL instead).
4. Setup steps are on the listing page and in the source repository. If the
   user wants help with them, they can paste the part they want to go through.

## Notes

- Every listing is open source; the summary links to the upstream repo.
- Full browsable catalog: https://workflowstacks.com/skills
