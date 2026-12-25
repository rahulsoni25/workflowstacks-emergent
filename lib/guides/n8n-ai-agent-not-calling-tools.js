export default {
  slug: 'n8n-ai-agent-not-calling-tools',
  group: 'n8n',
  title: 'n8n AI agent not calling its tools: find the cause in five steps',
  metaTitle: 'n8n AI Agent Not Calling Tools? Find the Cause in 5 Steps',
  description: 'Your n8n AI Agent answers in text and never uses its tool. A five-step test finds out why, with a free four-node workflow to test in and prompt wording to copy.',
  keywords: ['n8n ai agent not calling tool', 'n8n ai agent not using tools', 'n8n ai agent template', 'n8n ai agent example'],
  published: '2026-12-25',
  answer: 'An n8n AI Agent skips a tool when the model does not see a reason to use it. Usually the tool description is vague, the system message never says when the tool is required, or two tools overlap. Test with one model and one tool, make the tool mandatory in the system message, and open the execution log to see whether a call happened.',
  tldr: [
    'Read the execution log, not the answer. A correct answer does not prove the tool ran.',
    'Reduce the workflow to one model and one tool, then add things back one at a time.',
    'Tell the agent when to use the tool, and also when not to.',
  ],
  body: `
## First, is it selection or failure?

Open the last execution and click the AI Agent node. Two different problems look the same in the chat window.

| In the log | It means | Go to |
|---|---|---|
| No tool call at all | The model decided it did not need the tool | Steps 1 to 4 |
| A tool call with an error under it | The tool ran and failed | Step 5 |
| A call to a different tool | Two descriptions overlap | Step 3 |
| Many calls, then it stops | It reached Max Iterations, which is 10 by default | Step 5 |

## Step 1: strip it down to one tool

Build the smallest agent that can show the problem:

\`\`\`text
Chat Trigger -> AI Agent -> Chat Model
                    |
                    +-- one tool (start with Calculator)
\`\`\`

Take out Memory while you test. Ask "What is 4,817 times 392?" and look for the Calculator call in the log. If that works, your model and agent are fine, and the problem is in your own tool or your instructions.

You can start from our free [AI Support Agent template](/templates/ai-support-agent). We read the file for this guide, and it has four working nodes: a chat trigger, the agent, an OpenAI chat model set to \`gpt-4o-mini\`, and a memory that keeps the last 10 messages. It has no tool attached. It answers only from the business details in its system message, so it is a clean base to add one tool to.

## Step 2: make the tool mandatory in the system message

A model that thinks it knows the answer will not look it up. Say when it must.

\`\`\`text
You answer questions about orders.

- For any question about an order, you must call the order_lookup tool first.
- Never answer from memory or guess an order status.
- If the tool returns nothing, say that you could not find the order.
- Do not call order_lookup for questions about opening hours or returns.
\`\`\`

The last line matters as much as the first. It gives you something to test: ask about opening hours and check that the tool stays quiet.

## Step 3: rewrite the tool description

The agent picks tools by their descriptions. Cover five things: what it does, when to use it, what it needs, what it returns, and when not to use it.

| | Tool description |
|---|---|
| Skipped | Gets order data. |
| Used | Looks up one order by its order number, such as 10482. Use when the customer asks where an order is or when it arrives. Needs the order number. Returns status, courier and expected date. Do not use for refunds. |

If two tools could answer the same question, join them or make each description name what the other one is for.

## Step 4: check what you connected

- **Chat model.** n8n's page for the tools agent lists OpenAI, Groq, Mistral Cloud, Anthropic and Microsoft Foundry chat models. With any other model, test the Calculator before you blame your tool.
- **Input fields.** If the tool expects a number and the model sends "order 10482", the call is refused. Describe the format and give an example.
- **Memory.** Add it back last. If the tool stops working at that point, old messages are steering the model. If you copied the workflow and see an error in Simple Memory, n8n's advice is to delete that node and add it again.

## Step 5: if the tool runs but fails

Run the tool node on its own with a fixed input. An HTTP Request tool that returns 401 or 404 has an address or login problem, and no prompt will fix that.

If the agent keeps calling and never finishes, read what the tool returns. A tool that answers with an empty list and no explanation invites the model to try again. Return a plain sentence such as "No order found with that number".

## Errors with a known fix

| Message | Cause | Fix from n8n's docs |
|---|---|---|
| A Chat Model sub-node must be connected | No model attached | Open the node and click + Chat Model |
| No prompt specified | The agent expects a Chat Trigger | Change the prompt source to Define below |
| 400 Invalid value for 'content' | The prompt is empty (null) | Check that your expression points to a real field |

## Add things back, one at a time

Put back your real tool, then the second tool, then memory, then the full system message. Ask the same two questions after each change: one that needs the tool and one that does not. The change that breaks it is your answer.

## Questions people ask

### Does a correct answer mean the tool was used?

No. The model may have known or guessed it. Only the execution log shows a call.

### How many tools should one agent have?

n8n does not publish a limit that we could find. Fewer tools with clearly different jobs are easier for the model to choose between. If yours keeps picking the wrong one, split the work between two agents.

### Is there a free n8n AI agent template?

Yes. Our [n8n templates](/templates) are free files that you import into your own n8n. You bring your own n8n account and model key.
`,
  sources: [
    { title: 'n8n docs: Tools AI Agent node', url: 'https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.agent/tools-agent' },
    { title: 'n8n docs: AI Agent node common issues', url: 'https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.agent/common-issues/' },
    { title: "n8n community: how to debug an agent that doesn't call its tools (August 2026)", url: 'https://community.n8n.io/t/how-to-debug-an-n8n-ai-agent-that-doesnt-call-its-tools/308788' },
  ],
  related: [
    { href: '/templates/ai-support-agent', label: 'Free AI Support Agent template' },
    { href: '/templates', label: 'All free n8n templates' },
    { href: '/builder', label: 'Describe a job, get an agent plan' },
  ],
}
