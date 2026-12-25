# Daily blog pipeline: why it failed, and why it is paused

Checked 2026-12-25.

## The failure

The run stops at the judge step. Every failed log read ends in `empty LLM reply` or
`LLM JSON truncated`. Issue #124 tracks it from 2026-11-22; the run list shows a failure
on every day from Nov 25 to Dec 25 except Dec 18 and 22.

Cause (inferred from the errors and the providers' docs, because the old message did not
name the model): the judge runs on a free reasoning model, whose hidden thinking counts
against `max_tokens`. With 3,500 tokens it often ran out before writing the verdict.
`lib/blog/llm.js` now asks for low reasoning effort, leaves 4,000 tokens of room on
OpenRouter, retries on a different free model, and names the model and
`finish_reason` in the error. Tested with stand-in replies only, not with the live
providers.

## Why the schedule is off

- 0 of 26 `/blog` pages were in Google on 2026-12-25 (Search Console, reports/seo/daily).
- The judge held both articles that it managed to grade in December (scores 5 and 6, gate 8).
- Topics repeat: three articles on Shopify review replies, three on support ticket replies.
- **Published articles describe tests that did not happen.** All four articles read
  claim test results under the owner's name. Two give test dates after their own
  publication date: `/blog/n8n-runway-automation` (published Sep 26, "test" Oct 12) and
  `/blog/shopify-review-reply-n8n-claude` (published Sep 24, "test" Oct 2). The
  writer is a language model that cannot run anything, and the old prompts asked for a
  "We tried it" section. The prompts and the checker now forbid it.

## Open, for the owner

The 17 articles published from Sep 10 to Oct 18 are still live. Suggested: take them
down or mark them noindex, then bring back only those rewritten from a real run.
