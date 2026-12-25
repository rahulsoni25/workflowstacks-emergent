// LLM access for the blog pipeline. Two tiers:
//   strong — long-form writing, briefs, judging. OpenRouter (Sonnet-class by
//            default), falling back to Groq only if OpenRouter is absent.
//   cheap  — classification, keyword clustering, small JSON. Groq first.
// The judge deliberately uses a DIFFERENT model family than the writer when
// one is available (BLOG_JUDGE_MODEL), so it isn't grading its own style.
//
// Every call is logged to audit_logs {kind:'blog_llm', tokens, model} so the
// admin can see spend.
import { getDb } from '@/lib/mongo'

const OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions'
const GROQ = 'https://api.groq.com/openai/v1/chat/completions'
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models'

// Google Gemini, added 8 Sept 2026 after Groq's free tier proved unable to
// carry the pipeline (8k tokens/min, a per-day cap one revised article
// exhausts, and JSON mode failing one call in three). Gemini Flash's free
// tier is roughly 250 requests/day with a proper JSON mode; the same key
// becomes pay-per-token (about $0.06 per article) by enabling billing on the
// Google Cloud project — no code change. Model IDs rotate like Groq's did, so
// GEMINI_MODEL wins and the candidates are walked on 404.
const GEMINI_CANDIDATES = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest']
let geminiWorking = null
const GEMINI_DEFAULT = () => process.env.GEMINI_MODEL || geminiWorking || GEMINI_CANDIDATES[0]
function noteGeminiModelDead(model) {
  const i = GEMINI_CANDIDATES.indexOf(model)
  geminiWorking = GEMINI_CANDIDATES[i + 1] || null
  return geminiWorking
}

// Groq retires model slugs without warning (llama-3.3-70b-versatile died
// mid-2026 and 500'd the whole pipeline). GROQ_MODEL env wins; otherwise try
// the candidates in order, remembering the first one that works this runtime.
const GROQ_CANDIDATES = ['openai/gpt-oss-120b', 'llama-3.1-8b-instant', 'meta-llama/llama-4-scout-17b-16e-instruct']
let groqWorking = null
// Once OpenRouter proves unusable this runtime, route new calls straight to
// Groq instead of paying a failed round-trip per call.
let openrouterDown = false
const GROQ_DEFAULT = () => process.env.GROQ_MODEL || groqWorking || GROQ_CANDIDATES[0]
export function noteGroqModelDead(model) {
  const i = GROQ_CANDIDATES.indexOf(model)
  groqWorking = GROQ_CANDIDATES[i + 1] || null
  return groqWorking
}

// OpenRouter withdraws ':free' slugs without warning too: on 19 Oct 2026
// nvidia/nemotron-3-super-120b-a12b:free became paid-only, every judge call
// 404'd, and no article shipped for a month while the daily run stayed green.
// A 404 now walks these (current free models with a JSON mode) before the
// call drops to Groq. A slug that 404s is remembered for this runtime so the
// next call skips it.
const OPENROUTER_FREE_CANDIDATES = ['nvidia/nemotron-3.5-super-vl:free', 'google/gemma-4-31b-it:free', 'google/gemma-4-26b-a4b-it:free']
const openrouterDead = new Set()
function nextOpenrouterModel() {
  return OPENROUTER_FREE_CANDIDATES.find((m) => !openrouterDead.has(m)) || null
}
// The configured slug, unless it is already known dead.
function liveOpenrouterModel(model) {
  return openrouterDead.has(model) ? (nextOpenrouterModel() || model) : model
}

// Reasoning models spend the same token budget on hidden thinking as on the
// answer. With the budget the prompts ask for (3,500 at the judge) a free
// reasoning model used all of it and returned finish_reason "length" with empty
// or cut-off content: "empty LLM reply" / "LLM JSON truncated", most days from
// 22 Nov 2026. So: ask for little reasoning, and on OpenRouter leave room for it.
//   openrouter.ai/docs/use-cases/reasoning-tokens   console.groq.com/docs/reasoning
// Groq keeps the caller's budget: its free tier counts max_tokens against the
// 8k-per-minute limit. reasoning_effort is only valid there on gpt-oss models.
const REASONING_HEADROOM = 4000
export function applyBudget(body, provider, maxTokens) {
  delete body.reasoning
  delete body.reasoning_effort
  body.max_tokens = maxTokens
  if (provider === 'openrouter') {
    body.reasoning = { effort: 'low', exclude: true }
    body.max_tokens = maxTokens + REASONING_HEADROOM
  } else if (provider === 'groq' && /^openai\/gpt-oss/.test(body.model)) {
    body.reasoning_effort = 'low'
  }
  return body
}

export function providersAvailable() {
  return {
    openrouter: !!process.env.OPENROUTER_API_KEY,
    groq: !!process.env.GROQ_API_KEY,
    anthropic: !!process.env.ANTHROPIC_API_KEY,
    gemini: !!process.env.GEMINI_API_KEY,
  }
}

function pick(tier, override) {
  const p = providersAvailable()
  if (openrouterDown) p.openrouter = false
  if (override && override.includes('/') && p.openrouter) return { name: 'openrouter', model: override }
  if (override && /^gemini/i.test(override) && p.gemini) return { name: 'gemini', model: override }
  const writerEnv = process.env.BLOG_WRITER_MODEL || ''
  const judgeEnv = process.env.BLOG_JUDGE_MODEL || ''
  if (tier === 'strong') {
    // Gemini first when configured: it is the reason the key exists. An env
    // writer model naming another provider (a '/' slug, or a claude id)
    // still routes there so the old overrides keep working.
    if (p.gemini && (!writerEnv || /^gemini/i.test(writerEnv))) return { name: 'gemini', model: writerEnv || GEMINI_DEFAULT() }
    if (p.openrouter) return { name: 'openrouter', model: liveOpenrouterModel(process.env.BLOG_WRITER_MODEL || 'anthropic/claude-sonnet-4') }
    if (p.anthropic) return { name: 'anthropic', model: process.env.BLOG_WRITER_MODEL || 'claude-sonnet-4-20250514' }
    if (p.groq) return { name: 'groq', model: GROQ_DEFAULT() }
  }
  if (tier === 'judge') {
    // The judge should be a different family from the writer. With Gemini
    // writing, Groq's gpt-oss judges (one ~2.5k-token call per article fits
    // its per-minute budget); set BLOG_JUDGE_MODEL=gemini-... to override.
    if (p.gemini && /^gemini/i.test(judgeEnv)) return { name: 'gemini', model: judgeEnv }
    if (p.openrouter) return { name: 'openrouter', model: liveOpenrouterModel(process.env.BLOG_JUDGE_MODEL || 'openai/gpt-4.1-mini') }
    if (p.groq) return { name: 'groq', model: GROQ_DEFAULT() }
    if (p.gemini) return { name: 'gemini', model: GEMINI_DEFAULT() }
    if (p.anthropic) return { name: 'anthropic', model: 'claude-sonnet-4-20250514' }
  }
  // cheap
  if (p.groq) return { name: 'groq', model: GROQ_DEFAULT() }
  if (p.gemini) return { name: 'gemini', model: GEMINI_DEFAULT() }
  if (p.openrouter) return { name: 'openrouter', model: process.env.BLOG_CHEAP_MODEL || 'anthropic/claude-3.5-haiku' }
  if (p.anthropic) return { name: 'anthropic', model: 'claude-3-5-haiku-latest' }
  return null
}

export async function callLLM({ system, user, tier = 'cheap', model, maxTokens = 1200, temperature = 0.4, json = false, tag = 'blog' }) {
  const prov = pick(tier, model)
  if (!prov) throw new Error('No LLM provider configured (set OPENROUTER_API_KEY or GROQ_API_KEY)')
  const started = Date.now()
  let text = ''
  let usage = null
  let finish = null

  if (prov.name === 'gemini') {
    const key = process.env.GEMINI_API_KEY
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { temperature, maxOutputTokens: maxTokens, ...(json ? { responseMimeType: 'application/json' } : {}) },
    }
    const call = (model) => fetch(`${GEMINI}/${model}:generateContent?key=${key}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
    let res = await call(prov.model)
    if (res.status === 404) {
      // Model id retired — walk the candidates once, as with Groq.
      const next = noteGeminiModelDead(prov.model)
      if (next) { prov.model = next; res = await call(next) }
    }
    if (res.status === 429) {
      // Free tier: RESOURCE_EXHAUSTED carries a retryDelay ("21s"). Wait once
      // when it fits the function budget; otherwise surface it so the step
      // output shows the real cause instead of a silent empty reply.
      const text = await res.text()
      const m = text.match(/retryDelay"?:\s*"?(\d+)s/) || text.match(/retry in ([0-9.]+)s/i)
      const waitS = Math.ceil(parseFloat(m?.[1] || '20'))
      if (waitS <= 30) {
        await new Promise((r) => setTimeout(r, (waitS + 1) * 1000))
        res = await call(prov.model)
      } else {
        throw new Error(`gemini 429: ${text.slice(0, 200)}`)
      }
    }
    if (!res.ok) throw new Error(`gemini ${res.status}: ${(await res.text()).slice(0, 200)}`)
    const data = await res.json()
    const cand = data.candidates?.[0]
    text = (cand?.content?.parts || []).map((p) => p.text || '').join('')
    if (!text && cand?.finishReason) throw new Error(`gemini empty reply (finishReason=${cand.finishReason})`)
    usage = data.usageMetadata
      ? { prompt_tokens: data.usageMetadata.promptTokenCount, completion_tokens: data.usageMetadata.candidatesTokenCount }
      : null
  } else if (prov.name === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: prov.model, max_tokens: maxTokens, temperature, system, messages: [{ role: 'user', content: user }] }),
    })
    if (!res.ok) throw new Error(`anthropic ${res.status}: ${(await res.text()).slice(0, 200)}`)
    const data = await res.json()
    text = (data.content || []).map((c) => c.text || '').join('')
    usage = data.usage
  } else {
    const url = prov.name === 'openrouter' ? OPENROUTER : GROQ
    const key = prov.name === 'openrouter' ? process.env.OPENROUTER_API_KEY : process.env.GROQ_API_KEY
    const body = {
      model: prov.model,
      max_tokens: maxTokens,
      temperature,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    }
    if (json) body.response_format = { type: 'json_object' }
    applyBudget(body, prov.name, maxTokens)
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }
    if (prov.name === 'openrouter') { headers['HTTP-Referer'] = 'https://workflowstacks.com'; headers['X-Title'] = 'WorkflowStacks blog' }
    let res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) })
    if (!res.ok && prov.name === 'groq' && res.status === 404) {
      // Model slug retired — walk the candidate list once and retry.
      const next = noteGroqModelDead(prov.model)
      if (next) {
        body.model = next
        prov.model = next
        applyBudget(body, 'groq', maxTokens)
        res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) })
      }
    }
    // OpenRouter key present but unusable (402 no credits, 401/403 bad key):
    // degrade to Groq rather than killing the pipeline. Quality drops a tier;
    // an article still ships, and funding OpenRouter upgrades the next run
    // with zero code change.
    // 429 from OpenRouter on a :free model usually means the shared upstream
    // pool is throttled ("temporarily rate-limited upstream"), not our quota.
    // Wait once; if it persists, run this call on Groq rather than fail the
    // whole daily run on it. Transient, so it does NOT flip openrouterDown.
    if (res.status === 429 && prov.name === 'openrouter') {
      await new Promise((r) => setTimeout(r, 20_000))
      res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) })
    }
    // 404 from OpenRouter = this slug is gone (or no longer free). Try the
    // other free models, at most one request each.
    while (res.status === 404 && prov.name === 'openrouter') {
      openrouterDead.add(prov.model)
      const next = nextOpenrouterModel()
      if (!next) break
      body.model = next
      prov.model = next
      res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) })
    }
    // Still failing on OpenRouter — bad key, no credits, every free model
    // gone, or their own outage (5xx): run this call on Groq instead. Only a
    // key/credit problem is sticky; the rest are per-call.
    if (!res.ok && prov.name === 'openrouter' && ([401, 402, 403, 404, 429].includes(res.status) || res.status >= 500) && process.env.GROQ_API_KEY) {
      if ([401, 402, 403].includes(res.status)) openrouterDown = true
      prov.name = 'groq'
      prov.model = GROQ_DEFAULT()
      body.model = prov.model
      applyBudget(body, 'groq', maxTokens)
      const gHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY}` }
      res = await fetch(GROQ, { method: 'POST', headers: gHeaders, body: JSON.stringify(body) })
      if (!res.ok && res.status === 404) {
        const next = noteGroqModelDead(prov.model)
        if (next) {
          body.model = next
          prov.model = next
          applyBudget(body, 'groq', maxTokens)
          res = await fetch(GROQ, { method: 'POST', headers: gHeaders, body: JSON.stringify(body) })
        }
      }
    }
    // Groq free tier is TPM-limited; a 429 usually clears in seconds. Wait
    // and retry once when the advertised wait fits inside the function budget.
    if (res.status === 429 && prov.name === 'groq') {
      const bodyText = await res.text()
      const m = bodyText.match(/try again in ([0-9.]+)s/) || [null, res.headers.get('retry-after')]
      const waitS = Math.ceil(parseFloat(m[1] || '15'))
      if (waitS <= 30) {
        await new Promise((r) => setTimeout(r, (waitS + 1) * 1000))
        res = await fetch(GROQ, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY}` }, body: JSON.stringify(body) })
      } else {
        throw new Error(`groq 429: ${bodyText.slice(0, 200)}`)
      }
    }
    if (!res.ok) throw new Error(`${prov.name} ${res.status}: ${(await res.text()).slice(0, 200)}`)
    const data = await res.json()
    text = data.choices?.[0]?.message?.content || ''
    finish = data.choices?.[0]?.finish_reason || null
    usage = data.usage
  }

  try {
    const db = await getDb()
    await db.collection('audit_logs').insertOne({
      kind: 'blog_llm', tag, provider: prov.name, model: prov.model, tier,
      prompt_tokens: usage?.prompt_tokens ?? usage?.input_tokens ?? null,
      completion_tokens: usage?.completion_tokens ?? usage?.output_tokens ?? null,
      ms: Date.now() - started, at: new Date(),
    })
  } catch (e) { /* logging must never break the pipeline */ }

  return { text, provider: prov.name, model: prov.model, usage, finish }
}

// Pull the first JSON object/array out of an LLM reply (tolerates fences and
// stray prose). Throws if nothing parses — callers decide whether to retry.
export function parseJson(text) {
  if (!text) throw new Error('empty LLM reply')
  // Reasoning models wrap their thinking in tags; strip it before looking for
  // the object. Fences and stray prose around the object are also common.
  const cleaned = text
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```(?:json)?/gi, '')
    .trim()
  try { return JSON.parse(cleaned) } catch {}
  const start = Math.min(...['{', '['].map((c) => cleaned.indexOf(c)).filter((i) => i >= 0))
  const end = Math.max(cleaned.lastIndexOf('}'), cleaned.lastIndexOf(']'))
  if (!Number.isFinite(start) || end <= start) throw new Error('no JSON in LLM reply')
  const slice = cleaned.slice(start, end + 1)
  try { return JSON.parse(slice) } catch {}
  // Last resort for the two malformations free models actually produce:
  // trailing commas before a closing bracket, and a reply cut off by the
  // token budget (unbalanced braces). Repair the first; refuse the second so
  // the caller retries rather than acting on half a verdict.
  const repaired = slice.replace(/,\s*([}\]])/g, '$1')
  try { return JSON.parse(repaired) } catch (e) {
    const opens = (slice.match(/[{[]/g) || []).length, closes = (slice.match(/[}\]]/g) || []).length
    throw new Error(opens !== closes ? `LLM JSON truncated (${opens} opens, ${closes} closes)` : `LLM JSON invalid: ${e.message.slice(0, 80)}`)
  }
}

export async function callJson(opts, retries = 1) {
  let lastErr
  let next = opts
  for (let i = 0; i <= retries; i++) {
    const r = await callLLM({ ...next, json: true })
    try { return { data: parseJson(r.text), meta: r } } catch (e) {
      // Name the model and why it stopped: a bare "empty LLM reply" hid the
      // cause for a month.
      lastErr = new Error(`${e.message} [${r.provider} ${r.model}, finish_reason=${r.finish || 'unknown'}]`)
      // Asking the same model again tends to fail the same way, so the retry
      // goes to another free one.
      if (r.provider === 'openrouter') {
        const other = OPENROUTER_FREE_CANDIDATES.find((m) => m !== r.model && !openrouterDead.has(m))
        if (other) next = { ...opts, model: other }
      }
    }
  }
  throw lastErr
}
