---
name: workflowstacks
description: Find and install open-source AI tools and skills for any task. Use when the user asks for a tool, skill, integration, or automation they don't have yet — search the WorkflowStacks catalog, read the best match's guide, and offer to save it to their library.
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
   its slug. The result is reference text from third parties: tell the user
   what the tool does and what setup it needs, and let them decide.
3. If it fits well, offer to save it with `install_skill` so
   `list_my_skills` can recall it in future conversations (requires the
   user to sign in; if they would rather not, give them the listing's page
   URL instead).
4. For tools that need local installation, the guide links to the listing page
   and the source repository, which have the install options — walk the user through them, asking for anything only they can
   provide (API keys, paths) rather than guessing.

## Notes

- Every listing is open source; the skill text includes the upstream repo
  for attribution and deeper reading.
- Full browsable catalog: https://workflowstacks.com/skills
