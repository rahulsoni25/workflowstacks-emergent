export default {
  slug: 'claude-skills-not-for-coding',
  group: 'AI skills',
  title: 'Claude skills that aren\'t for coding: pick one by the job you have',
  metaTitle: 'Claude Skills Not for Coding: Pick One by Job',
  description: 'Claude skills for documents, sales, contracts, small business and study, sorted by job. No terminal needed for most, plus two small skills you can copy.',
  keywords: ['claude skills not for coding', 'best claude skills not for coding', 'best claude skills for students', 'claude skills for non coders'],
  published: '2026-12-26',
  answer: 'Start with the Word, Excel, PowerPoint and PDF skills. They come with Claude and work by themselves once code execution is on. After that, add one Anthropic plugin that matches your job, such as Sales, Legal or Small Business. If nothing fits, describe the task to Claude and have it write a skill for you.',
  tldr: [
    'You don\'t need to write code or open a terminal for the built-in skills, Anthropic\'s plugins or a skill you make by chatting.',
    'A skill is worth having for a task you repeat. For a one-off task, just ask.',
    'For studying, a short skill of your own is often enough. There is one below to copy.',
  ],
  body: `
We read the documentation of each skill and plugin named here. We did not run them side by side, so this page says what each one is for, not which gives better results. The project pages we read were copies saved between 3 October and 26 December 2026. Names and menus change, so check the linked page if something looks different.

## What a skill does when you don't write code

A skill is a folder of written instructions that Claude opens when your request matches it. Think of it as the note you'd leave a careful colleague: do it in this order, use this format, check these things before you finish.

Anthropic's own advice is that a skill pays off when Claude does a task for you repeatedly and you want it done the same way every time. It lists three cases where a skill is the wrong tool:

- **A one-off task:** describe it in the chat.
- **Live data from another service:** connect that service instead. A skill can't reach it alone.
- **A rule for every conversation:** put it in your personal preferences or project instructions.

## Pick by the job

| Your job | Start with | Works without connecting other apps? |
|---|---|---|
| Make a Word file, spreadsheet, deck or PDF | Claude's built-in document skills | Yes |
| Write a proposal or a long document | \`doc-coauthoring\` | Yes |
| Write team updates, newsletters or FAQs | \`internal-comms\` | Yes |
| Prepare for a sales call, or follow one up | Sales plugin: \`call-prep\`, \`call-summary\` | Yes, from notes you paste |
| Check a contract or an NDA before a lawyer does | Legal plugin: contract review, NDA triage | Yes, from a file or pasted text |
| Compare accounts or explain a change in the numbers | Finance plugin: \`reconciliation\`, \`variance-analysis\` | Yes, from files you upload |
| Run the admin of a small business | Small Business plugin: \`cash-flow-snapshot\`, \`invoice-chase\` | Yes, from exports and files |
| Plan marketing or write copy | Marketing plugin: \`campaign-plan\`, \`draft-content\` | Yes, from what you paste |
| Study from your own notes | The \`quiz-me\` skill on this page | Yes |

## 1. The document skills Claude already has

Anthropic provides skills for Excel, Word, PowerPoint and PDF to all users, on the Free, Pro, Max, Ultra, Team and Enterprise plans. You don't install them or call them by name. Claude uses them when your request needs one.

They need one setting. Open **Settings**, then **Capabilities**, and turn on code execution. The newer layout calls it **Create and edit files**. The name sounds technical, but you never see or write the code.

Ask for the file, not only the words:

\`\`\`text
Turn these notes into a two-page Word document for a client.
Use headings and one table for the costs.
Don't add any figure that isn't in my notes. List what's missing at the end.
\`\`\`

## 2. Two writing skills from Anthropic

**doc-coauthoring** takes you through a long document in three stages. First you give the background and Claude asks questions. Then you build the document one section at a time. Last, a fresh Claude that hasn't seen your chat reads it, to find what a new reader wouldn't follow. In the app, you may have to open a new chat and do that last step yourself. It suits proposals and decision papers. It's too slow for a short email.

**internal-comms** covers progress reports, updates for leadership, company newsletters, answers to common questions and incident write-ups.

Look for both in your skills list, and turn on the one you want. Anthropic's project page describes these example skills as available on paid plans, so you may not see them on Free.

## 3. A plugin for your line of work

A plugin is a bundle of skills for one kind of work. Plugins are available on all plans. In the Claude app, open **Customize**, then **Plugins**, then **Discover**, choose one and press **Add**. In the newer layout, **Plugins** is in the sidebar. To use a skill from it, type \`/\` or press **+** in the chat.

- **Sales:** prepares you for calls, turns notes into a follow-up email, reviews a pipeline and drafts outreach. Its documentation says every skill works from uploaded files or your own input. Connecting your CRM adds account history.
- **Legal:** compares a contract with your standard positions and sorts NDAs into green, yellow and red. Its default positions are based on US law. If you work elsewhere, the UAE or India included, you need to change them first. It doesn't give legal advice.
- **Finance:** covers journal entries, reconciliations, income statements and explanations of variances. It's built for people who already know accounting, and its makers say a qualified professional should review the output.
- **Small Business:** has 44 skills in the copy we read, from cash flow and unpaid invoices to job posts, reviews and proposals. The documentation says each works from a CSV export, a pasted email or a PDF.
- **Marketing:** drafts content, plans campaigns and checks copy against your brand voice. Our [guide to Claude skills for marketing](/guides/claude-skills-for-marketing) compares it with four open-source sets.

Add the one that matches most of your week. Claude chooses a skill from its description, so several that do similar work make the choice harder.

## 4. Skills for students

The built-in document skills already handle slides, essays in Word and PDFs. For studying itself, you want Claude to question you rather than hand you the answer.

There's a small open-source set called school-skills with \`socratic-tutor\`, \`lecture-to-study-guide\` and \`concept-map\`. Its install steps are for Claude Code, so it isn't the easy route if you only use the app. It's also a small project, so read the files before you install it.

A skill of your own does the main job. This one is ready to copy:

\`\`\`markdown
---
name: quiz-me
description: Quizzes the student on their own notes, one question at a time. Use when the user says quiz me, test me, revise with me or help me study for an exam.
---

# Quiz me

1. Ask for the notes or chapter if none are attached. Use only that material.
2. Ask one question at a time. Start easy, then get harder.
3. Wait for the answer. Never show the answer with the question.
4. If the answer is wrong or partial, give one hint and let the student try again.
5. Then explain the answer in two or three plain sentences and name the part of the notes it comes from.
6. After ten questions, list the topics that need another look.

If the notes don't cover something, say so instead of filling the gap.
\`\`\`

Check your school's rules on AI before you use it for graded work.

## 5. Make your own by chatting

You don't have to write the file yourself. Open a new chat and describe the task you repeat. Claude asks about your process, writes the skill and gives you a file to save.

\`\`\`text
I want to create a skill for my weekly client update.
Ask me questions first, one at a time.
I'll attach two past updates that I was happy with.
Tell me what you'd need to know that isn't in them.
\`\`\`

Give it two or three good examples of the finished work. They show the format better than a description does.

Here is a second small skill, for anyone who leaves meetings with messy notes:

\`\`\`markdown
---
name: meeting-follow-up
description: Turns rough meeting notes or a transcript into decisions, actions and a short follow-up email. Use when the user pastes meeting notes or asks for a meeting summary or follow-up.
---

# Meeting follow-up

1. List the decisions that were made. If something was only discussed, put it under Open questions.
2. List each action with an owner and a date. Write "no owner" or "no date" where the notes don't say.
3. Draft a follow-up email of up to 120 words, in plain language.
4. Never guess a name, a number or a deadline.

Show the email as a draft. The user sends it.
\`\`\`

To add either one, save the text as \`SKILL.md\` in a folder with the skill's name, \`quiz-me\` or \`meeting-follow-up\`. Compress the folder to a ZIP. In Claude, choose **Plugins**, **Add**, **Upload plugin**, or go to **Customize**, then **Skills**, in the older layout. The folder has to be inside the ZIP, not just the file. We checked both files against the format rules with our [free SKILL.md checker](/guides/claude-skills-not-working), but we haven't measured how well they perform.

## Before you add a skill from someone else

Anthropic says to install skills only from trusted sources and to review others before you turn them on. You can do that without knowing code:

1. Open \`SKILL.md\` and read it. It's plain writing.
2. Look for anything that sends your files somewhere, or asks for a password or key.
3. If the folder has scripts, ask Claude what each one does before you turn the skill on.
4. Try it first on a file that holds nothing private.

## Questions people ask

### Do I need Claude Code to use skills?

No. The built-in skills, plugins and uploaded skills work in the Claude app. Claude Code is one more place to use them.

### Are these skills free?

The built-in document skills and plugins are available on every plan, the free one included. Your plan's usage limits still apply. A service that you connect, such as a CRM, may need its own paid account.

### Which one should I start with?

The document skills, because they're already there. Then notice which request you keep explaining to Claude again and again. That's your first skill.

### Why isn't Claude using my skill?

Check that it's turned on, then name it in your request. If that doesn't help, our [guide to Claude skills that don't work](/guides/claude-skills-not-working) goes through the causes.

### What's the difference between a skill and a plugin?

A skill is one set of instructions. A plugin is a package that can hold several skills and the connections they use. Our [comparison of skills, plugins, projects and agents](/guides/claude-skills-vs-plugins) has a table to pick from.
`,
  sources: [
    { title: 'Claude Help Center: use skills in Claude', url: 'https://support.claude.com/en/articles/12512180-use-skills-in-claude' },
    { title: 'Claude Help Center: use plugins in Claude', url: 'https://support.claude.com/en/articles/13837440-use-plugins-in-claude' },
    { title: 'Claude documentation: create custom skills', url: 'https://claude.com/docs/skills/how-to' },
    { title: 'Claude Academy: create a skill through conversation', url: 'https://academy.claude.com/tutorials/how-to-create-a-skill-with-claude-through-conversation' },
    { title: 'Anthropic\'s example skills on GitHub', url: 'https://github.com/anthropics/skills' },
    { title: 'Anthropic\'s plugins for knowledge work on GitHub', url: 'https://github.com/anthropics/knowledge-work-plugins' },
    { title: 'school-skills on GitHub', url: 'https://github.com/Jellypod-Inc/school-skills' },
  ],
  related: [
    { href: '/guides/claude-skills-not-working', label: 'Claude skills: free SKILL.md checker and fixes' },
    { href: '/best/claude-skill', label: 'Claude skills ranked by GitHub stars' },
    { href: '/guides/claude-skills-for-marketing', label: 'Claude skills for marketing: pick by the job' },
  ],
}
