import { MongoClient } from 'mongodb';
import { revalidateSkill } from '@/lib/revalidate';
import { passesSkillGate, SKILL_GATE } from '@/lib/skill-gate';
import { isAiRelevant, guideRichness } from '@/lib/skill-relevance';
import { TOOLS_ONLY } from '@/lib/catalog-gates';
import { submitUrls } from '@/lib/indexnow';

// ?mode=hot-gate tries each Hot skill at most once in this window.
const HOT_GATE_RETRY_MS = 7 * 24 * 60 * 60 * 1000;

// Next 14 caches every fetch() in a route handler by default ("auto cache"),
// including the GitHub, Groq and Resend calls below. Each cache miss is a
// write to Vercel's ISR store (billed per 8 KB), and these calls almost never
// hit: the star-refresh job sends a per-run GitHub token (new cache key every
// run) and the LLM calls carry unique bodies. That was most of the Hobby-plan
// ISR-write overage (usage window Aug 25 -> Sep 24, 2026). Nothing here needs
// caching, so default fetch() to no-store; an explicit cache option still wins.
export const fetchCache = 'default-no-store';

const client = new MongoClient(process.env.MONGO_URL);
let db;

async function connectDB() {
  if (!db) {
    await client.connect();
    db = client.db(process.env.DB_NAME || 'workflowstacks');
  }
  return db;
}

// Provider resolution: Groq, then OpenRouter, then native Anthropic. With no
// key the provider is 'heuristic' and every LLM mode refuses to run.
function resolveProvider() {
  // Groq first — free tier is fast + generous (great for bulk enrichment).
  if (process.env.GROQ_API_KEY) {
    return {
      name: 'groq',
      // llama-3.3-70b-versatile moved to Groq's Enterprise-only tier (per
      // Groq's own docs; confirmed 404 -- "does not exist or you do not have
      // access to it" -- against a free-tier key on 2026-09-29). Any call on
      // this route with GROQ_API_KEY set would throw and (at the time) silently
      // fall back to heuristic, non-LLM copy -- indistinguishable from a
      // "working" response since the route never failed the request.
      // openai/gpt-oss-120b confirmed live against Groq's real
      // /openai/v1/models catalog the same day.
      model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b'
    };
  }
  if (process.env.OPENROUTER_API_KEY) {
    return {
      name: 'openrouter',
      model: process.env.REWRITE_MODEL || 'anthropic/claude-3.5-haiku'
    };
  }
  if (process.env.ANTHROPIC_API_KEY) {
    return {
      name: 'anthropic',
      model: process.env.REWRITE_MODEL || 'claude-3-5-haiku-latest'
    };
  }
  return { name: 'heuristic', model: null };
}

const PROVIDER = resolveProvider();

// A skill whose LLM rewrite failed is stamped with rewrite_failed_at and left
// out of selection for this long, so daily runs don't keep re-trying (and
// re-paying for) the same failures. Longer than the 24h workflow interval.
const RETRY_FAILED_AFTER_MS = 3 * 24 * 60 * 60 * 1000;

// Selection rules shared by the modes that write (default and ?best=true).
// The judge decides `published` on every rewrite, so selecting a skill is
// enough to publish it: skills hidden for any reason other than "awaiting a
// rewrite" must never be selected.
function rewriteCandidates({ onlyNew }) {
  const retryCutoff = new Date(Date.now() - RETRY_FAILED_AFTER_MS);
  const conditions = [
    // User submission blocked by the content-safety screen ("never published").
    { flagged: { $ne: true } },
    { rewrite_status: { $ne: 'blocked' } },
    // Spam trust gate, an admin's hidden_reason, a deleted/archived repo.
    { hidden: { $ne: true } },
    { hidden_reason: { $in: [null, ''] } },
    { dead_repo: { $ne: true } },
    // LLM failed on it recently: let the next runs move on to other skills.
    { $or: [{ rewrite_failed_at: { $exists: false } }, { rewrite_failed_at: { $lt: retryCutoff } }] },
  ];
  // onlyNew narrows any other selection to skills with no LLM copy: never
  // rewritten, or still holding the heuristic copy this route used to write
  // when the LLM failed (it no longer writes any, so those rows only shrink).
  // It used to be dropped whenever pending=true was also set, so the daily
  // workflow (onlyNew=true&pending=true) selected every skill not rewritten by
  // the current provider -- the whole catalog after a provider change.
  if (onlyNew) {
    conditions.push({ $or: [{ title_human: { $exists: false } }, { rewritten_by: 'heuristic' }] });
  }
  return conditions;
}

// Format star count for honest social proof (no invented numbers)
function formatStars(stars) {
  if (!stars) return '';
  if (stars >= 1000) return `${(stars / 1000).toFixed(stars >= 10000 ? 0 : 1)}k+ GitHub stars`;
  return `${stars} GitHub stars`;
}

// First 3 words of a description, normalized -- the "opener". With no
// constraint, cheap free models converge on 3-4 sentence templates
// ("Get X with Y, for founders...") and repeat them across hundreds of
// listings; that reads as programmatically generated content to search
// engines at catalog scale, even though each page is individually true.
function opener(text) {
  return (text || '').trim().split(/\s+/).slice(0, 3).join(' ').toLowerCase().replace(/[^a-z0-9 ]/g, '');
}

// Sample of openers already in use, to steer the model away from repeats.
// Best-effort: called once per batch, never blocks a rewrite on failure.
async function recentOpeners(database, sampleSize = 40) {
  try {
    const rows = await database.collection('skills')
      .find({ description_human: { $exists: true } }, { projection: { description_human: 1 } })
      .sort({ _id: -1 }).limit(sampleSize).toArray();
    return [...new Set(rows.map((r) => opener(r.description_human)).filter(Boolean))];
  } catch {
    return [];
  }
}

// Call the chosen LLM provider with a system + user prompt, return raw text.
// modelOverride lets the compare mode test a specific model via OpenRouter.
async function callLLM(system, user, modelOverride, maxTokens = 300) {
  // Groq — free, fast, OpenAI-compatible. Only defer to OpenRouter for an explicit
  // OpenRouter slug (compare mode, "provider/model"); judge calls stay on Groq.
  if (PROVIDER.name === 'groq' && !(modelOverride && modelOverride.includes('/'))) {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: PROVIDER.model,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`Groq ${res.status}: ${(await res.text()).substring(0, 200)}`);
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content || '';
  }

  if (PROVIDER.name === 'openrouter' || (modelOverride && process.env.OPENROUTER_API_KEY)) {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'X-Title': 'WorkflowStacks'
      },
      body: JSON.stringify({
        model: modelOverride || PROVIDER.model,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ]
      })
    });
    if (!res.ok) {
      throw new Error(`OpenRouter ${res.status}: ${(await res.text()).substring(0, 200)}`);
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content || '';
  }

  // Native Anthropic
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: PROVIDER.model,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: user }]
    })
  });
  if (!res.ok) {
    throw new Error(`Anthropic ${res.status}: ${(await res.text()).substring(0, 200)}`);
  }
  const data = await res.json();
  return data.content?.[0]?.text || '';
}

// ---- LLM-powered rewrite (OpenRouter or Anthropic) ----------------------
async function rewriteWithLLM(skill, modelOverride, bannedOpeners = []) {
  const stars = skill.github_stars || 0;
  const topics = (skill.github_topics || []).join(', ');

  const system =
    'You are a senior marketplace copywriter. You write short, punchy, click-worthy ' +
    'listing copy for a marketplace of free GitHub tools/skills aimed at startup founders ' +
    'across every niche. Be compelling but STRICTLY truthful: never invent statistics, ' +
    'percentages, user counts, or claims not supported by the input. You may use the real ' +
    'GitHub star count provided. Lead with the concrete value/outcome for a founder. ' +
    'Vary your sentence structure every time -- this copy runs across hundreds of listings ' +
    'and repeating the same opening pattern (e.g. always "Get X with Y" or "Build X with Y") ' +
    'makes the whole catalog look machine-generated to search engines. Open with the tool name, ' +
    'the outcome, an action verb, a question, or a comparison -- mix it up. ' +
    'Respond with ONLY a JSON object, no prose, no code fences.';

  // README (when a GitHub token is configured) gives far richer context
  const readme = (skill.readme_preview || '').slice(0, 500);
  const banned = bannedOpeners.slice(0, 15);
  const user =
    `Rewrite this listing.\n\n` +
    `Name: ${skill.name}\n` +
    `Category: ${skill.category}\n` +
    `Current description: ${skill.description_original || skill.description || 'n/a'}\n` +
    (readme ? `README excerpt: ${readme}\n` : '') +
    `GitHub stars: ${stars}\n` +
    `Language: ${skill.language || 'n/a'}\n` +
    `Topics: ${topics || 'n/a'}\n\n` +
    (banned.length
      ? `Do NOT start the description with any of these phrasings already used elsewhere in the catalog: ${banned.map((o) => `"${o}..."`).join(', ')}.\n\n`
      : '') +
    `Return JSON: {"title": "...", "description": "..."}\n` +
    `Rules:\n` +
    `- title: a benefit-driven headline, max ~65 chars, no clickbait lies. Keep the real tool name in it.\n` +
    `- description: 1-2 sentences, max ~160 chars, say what a founder gets and who it's for.\n` +
    `- Only mention the star count if it is >= 1000, phrased as "${formatStars(stars) || 'N/A'}".\n` +
    `- No emojis. No invented metrics.`;

  let parsed = parseJsonObject(await callLLM(system, user, modelOverride));
  if (!parsed.title || !parsed.description) {
    throw new Error('LLM returned incomplete JSON');
  }
  // One retry if the model ignored the ban list and reused a known opener --
  // cheap free models drift back to their default template under pressure.
  if (banned.includes(opener(parsed.description))) {
    const retryUser = user + `\n\nYour previous attempt started with a banned phrasing. Use a genuinely different sentence structure this time.`;
    try {
      const retry = parseJsonObject(await callLLM(system, retryUser, modelOverride));
      if (retry.title && retry.description) parsed = retry;
    } catch { /* keep the first attempt */ }
  }
  return { title: parsed.title.trim(), description: parsed.description.trim() };
}

// Tolerant JSON extraction (handles code fences + stray prose from open models)
function parseJsonObject(text) {
  let t = (text || '').replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const m = t.match(/\{[\s\S]*\}/);
  return JSON.parse(m ? m[0] : t);
}

// ---- LLM-as-judge: score a proposed rewrite 1-10 ------------------------
async function judgeCopy(skill, result, judgeModel) {
  const system =
    'You are a strict marketplace copy critic. Score listing copy from 1-10 for how well it ' +
    'drives clicks from startup founders WHILE staying truthful. Penalize: invented stats, ' +
    'clickbait, vagueness, missing the real tool name, or exceeding limits (title ~65 chars, ' +
    'description ~160 chars). Reward: concrete benefit, clear target audience, a specific hook, ' +
    'and honesty. Respond with ONLY JSON.';
  const user =
    `Tool: ${skill.name}\n` +
    `Real description: ${skill.description_original || skill.description || 'n/a'}\n` +
    `GitHub stars: ${skill.github_stars || 0}\n\n` +
    `Proposed title: ${result.title}\n` +
    `Proposed description: ${result.description}\n\n` +
    `Return JSON: {"score": <integer 1-10>, "reason": "<one short sentence>"}`;

  const parsed = parseJsonObject(await callLLM(system, user, judgeModel));
  let score = parseInt(parsed.score, 10);
  if (isNaN(score)) score = 0;
  return { score: Math.max(0, Math.min(10, score)), reason: parsed.reason || '' };
}

// ---- Enrichment: generate the actual on-page deliverable ----------------
// A practical "how to use this" guide so a skill page completes the user's goal.
async function enrichSkillGuide(skill) {
  const system =
    'You write concise, practical "how to use this" guides for AI tools and skills, ' +
    'aimed at non-technical startup founders. Be specific, concrete, and actionable — ' +
    'no fluff, no invented claims. Respond with ONLY a JSON object.';
  const readme = (skill.readme_preview || '').slice(0, 600);
  const user =
    `Tool: ${skill.name}\n` +
    `What it is: ${skill.description_human || skill.description || 'n/a'}\n` +
    `Category: ${skill.category}\nLanguage: ${skill.language || 'n/a'}\n` +
    (readme ? `README: ${readme}\n` : '') +
    `${skill.github_url ? 'GitHub: ' + skill.github_url + '\n' : ''}\n` +
    `Write a guide that is SPECIFIC to THIS tool — not generic boilerplate. Use real, concrete\n` +
    `commands/config from the README when present; never write filler like "install dependencies".\n` +
    `Return JSON: {\n` +
    `  "whatItDoes": "one clear sentence a founder understands",\n` +
    `  "whenToUse": ["3 short bullet situations where this is the right tool"],\n` +
    `  "install": "the exact first command to install/run it (real, tool-specific, e.g. 'npx n8n start' or 'pip install crewai') — or the first concrete setup step if there is no install command",\n` +
    `  "quickStart": ["4-5 concrete, tool-specific steps — reference actual commands, files, or config from the README, not generic verbs"],\n` +
    `  "examplePrompt": "one ready-to-paste prompt or command showing a real, non-trivial use of THIS tool",\n` +
    `  "gotcha": "one specific, real pitfall or prerequisite a first-time user hits (API key, runtime version, paid dependency, etc.)"\n` +
    `}`;
  const parsed = parseJsonObject(await callLLM(system, user, undefined, 900));
  return {
    whatItDoes: String(parsed.whatItDoes || '').trim(),
    whenToUse: Array.isArray(parsed.whenToUse) ? parsed.whenToUse.slice(0, 4) : [],
    install: String(parsed.install || '').trim(),
    quickStart: Array.isArray(parsed.quickStart) ? parsed.quickStart.slice(0, 6) : [],
    examplePrompt: String(parsed.examplePrompt || '').trim(),
    gotcha: String(parsed.gotcha || '').trim(),
  };
}

// Turn a playbook (goal + skills) into the actual executable, numbered plan.
async function enrichPlaybook(playbook, skills) {
  const skillList = skills.map((s) => s.title_human || s.name).join(', ');
  const system =
    'You turn a founder goal into a concrete, numbered playbook they can execute today. ' +
    'Each step is specific and references which skill/tool to use. No fluff. ONLY JSON.';
  const user =
    `Playbook: ${playbook.title}\n` +
    `Problem it solves: ${playbook.problem || 'n/a'}\n` +
    `Goal: ${playbook.description || 'n/a'}\n` +
    `Available skills: ${skillList || 'general AI tools'}\n\n` +
    `Return JSON: {\n` +
    `  "timeEstimate": "e.g. 48 hours / 1 week",\n` +
    `  "outcome": "one sentence on what the founder will have at the end",\n` +
    `  "steps": [{ "title": "short step title", "detail": "what to do, concretely", "skill": "which skill/tool" }]\n` +
    `}  // 4-7 steps`;
  const parsed = parseJsonObject(await callLLM(system, user, undefined, 1500));
  return {
    timeEstimate: String(parsed.timeEstimate || '').trim(),
    outcome: String(parsed.outcome || '').trim(),
    steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 8) : [],
  };
}

// Turn a persona (role + skills) into a real "AI employee" spec.
async function enrichPersona(persona, skills) {
  const skillList = skills.map((s) => s.title_human || s.name).join(', ');
  const system =
    'You define an "AI employee" persona for a founder — what it does, what it handles, ' +
    'and a short operating brief. Concrete and practical. ONLY JSON.';
  const user =
    `Persona: ${persona.name}\n` +
    `Best for: ${persona.audience || 'founders'}\n` +
    `Summary: ${persona.description || 'n/a'}\n` +
    `Skills it has: ${skillList || 'general AI tools'}\n\n` +
    `Return JSON: {\n` +
    `  "whatItDoes": "1-2 sentences: what this AI employee handles for you",\n` +
    `  "handles": ["4-6 concrete tasks/responsibilities it takes off your plate"],\n` +
    `  "brief": "a 2-3 sentence operating brief written as the agent's role/personality"\n` +
    `}`;
  const parsed = parseJsonObject(await callLLM(system, user, undefined, 900));
  return {
    whatItDoes: String(parsed.whatItDoes || '').trim(),
    handles: Array.isArray(parsed.handles) ? parsed.handles.slice(0, 6) : [],
    brief: String(parsed.brief || '').trim(),
  };
}

// Simple concurrency pool
async function pool(items, size, worker) {
  const results = [];
  let i = 0;
  const runners = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

// Admin guard — this endpoint spends real money (LLM calls), so it must be locked.
function requireAdmin(request) {
  const secret = process.env.ADMIN_SECRET;
  // Header-only — query params leak into access logs / browser history / Referer.
  const provided = request.headers.get('x-admin-secret');
  // Fail CLOSED: LLM-spend endpoints must never be public, even if the env is missing.
  if (!secret || provided !== secret) {
    return Response.json({ error: 'Unauthorized — admin secret required' }, { status: 401 });
  }
  return null;
}

const MODES = ['enrich-skills', 'hot-gate', 'enrich-playbooks', 'enrich-personas'];

async function handle(request) {
  // Capability probe, before auth (no DB, no LLM, nothing written).
  // refresh-content.yml runs from main the moment it merges, but this route
  // only changes on the weekly deploy, and every deployed version before
  // ?mode=hot-gate existed treats an unknown mode as the default rewrite
  // (selects from the start of the catalog and can set published:false).
  // The workflow calls this first and skips the step until it answers.
  if (new URL(request.url).searchParams.get('probe') === 'hot-gate') {
    return Response.json({ hotGate: true });
  }

  const denied = requireAdmin(request);
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const onlyNew = searchParams.get('onlyNew') === 'true';
  const limit = parseInt(searchParams.get('limit') || '0', 10);

  // Enrichment: generate the actual deliverable content for pages.
  // ?mode=enrich-skills (batched via skip/limit) | ?mode=enrich-playbooks
  const mode = searchParams.get('mode');
  // A misspelt or not-yet-deployed mode must never fall through to the
  // default rewrite, which writes.
  if (mode && !MODES.includes(mode)) {
    return Response.json({ error: `unknown mode "${mode}"`, modes: MODES }, { status: 400 });
  }

  const database = await connectDB();
  if (mode === 'enrich-skills') {
    if (PROVIDER.name === 'heuristic') {
      return Response.json({ error: 'Enrichment needs an LLM key (OpenRouter/Anthropic)' }, { status: 400 });
    }
    const skip = parseInt(searchParams.get('skip') || '0', 10);
    const onlyMissing = searchParams.get('pending') === 'true';
    const q = onlyMissing ? { use_guide: { $exists: false } } : {};
    // ?top=true re-enriches the highest-star (most-viewed) skills first.
    const sort = searchParams.get('top') === 'true' ? { github_stars: -1 } : { _id: 1 };
    let cur = database.collection('skills').find(q).sort(sort);
    if (skip > 0) cur = cur.skip(skip);
    if (limit > 0) cur = cur.limit(limit);
    const skills = await cur.toArray();
    let done = 0;
    const errs = [];
    await pool(skills, 4, async (skill) => {
      try {
        const guide = await enrichSkillGuide(skill);
        await database.collection('skills').updateOne({ id: skill.id }, { $set: { use_guide: guide } });
        revalidateSkill(skill);
        done++;
      } catch (e) {
        if (errs.length < 5) errs.push(`${skill.name}: ${e.message}`);
      }
    });
    return Response.json({ mode, processed: skills.length, enriched: done, sampleErrors: errs });
  }

  // ?mode=hot-gate -- bring this week's fastest-growing skills up to the
  // index gate (lib/skill-gate.js).
  //
  // The Hot list (velocity_7d: most GitHub stars gained in 7 days) is what
  // people are searching for this week, and the homepage -- the one page
  // Google has indexed -- links five of them. On 2026-11-23 all five carried
  // noindex. Of the top ten (live /api/skills/<slug>), seven had never been
  // scored: the default rewrite below walks the catalog in _id order, ~150
  // rows a day, so a repo ingested last week waits behind ~2,500 older ones.
  // Two more (rea, firecrawl) had a score but a guide of 555 and 585 chars
  // against the 600 floor.
  //
  // Per skill, sequentially (Groq free-tier TPM):
  //   - copy with no passing score: rewrite + judge; write it only if it
  //     scores >= the gate. A lower score writes nothing.
  //   - guide under the floor: regenerate; keep whichever is longer.
  // It never sets `published` and never selects a hidden, flagged or dead
  // skill, so it cannot hide a page or publish one hidden on purpose.
  // Attempts are logged in hot_gate_attempts rather than on the skill, so the
  // page payload (and its ISR output) only changes when the content does.
  // A page that becomes indexable is pushed to IndexNow (Bing, and through it
  // ChatGPT search and Copilot) the same run.
  if (mode === 'hot-gate') {
    if (PROVIDER.name === 'heuristic') {
      return Response.json({ error: 'hot-gate needs an LLM key' }, { status: 400 });
    }
    const n = Math.min(limit > 0 ? limit : 3, 6);
    const poolSize = Math.min(Math.max(parseInt(searchParams.get('pool') || '20', 10) || 20, 5), 60);
    const col = database.collection('skills');
    const attempts = database.collection('hot_gate_attempts');
    // Same base filter as the Hot list (getWeeklyLists in app/api/[[...path]]),
    // plus the exclusions every writing mode must honour.
    const hot = await col.find({
      published: { $ne: false },
      ...TOOLS_ONLY,
      velocity_7d: { $gt: 0 },
      slug: { $nin: [null, ''] },
      dead_repo: { $ne: true },
      flagged: { $ne: true },
      hidden: { $ne: true },
      hidden_reason: { $in: [null, ''] },
      rewrite_status: { $ne: 'blocked' },
    }).sort({ velocity_7d: -1, github_stars: -1 }).limit(poolSize).toArray();

    const cutoff = new Date(Date.now() - HOT_GATE_RETRY_MS);
    const recent = new Set(
      (await attempts.find({ id: { $in: hot.map((s) => s.id) }, at: { $gte: cutoff } }, { projection: { id: 1 } }).toArray())
        .map((a) => a.id)
    );
    // Relevance is judged from the upstream repo; no rewrite can change it.
    const todo = hot.filter((s) => !passesSkillGate(s) && isAiRelevant(s) && !recent.has(s.id)).slice(0, n);

    const bannedOpeners = await recentOpeners(database);
    const results = [];
    const nowIndexable = [];
    for (const s of todo) {
      const r = { slug: s.slug, velocity_7d: s.velocity_7d, scoreBefore: s.rewrite_score ?? null, guideBefore: guideRichness(s.use_guide) };
      const $set = {};
      const hasPassingScore = typeof s.rewrite_score === 'number' && s.rewrite_score >= SKILL_GATE.minRewriteScore;
      if (!hasPassingScore) {
        try {
          const copy = await rewriteWithLLM(s, undefined, bannedOpeners);
          // No judge override: stays on the provider's own endpoint.
          const verdict = await judgeCopy(s, copy, undefined);
          r.copyScore = verdict.score;
          if (verdict.score >= SKILL_GATE.minRewriteScore) {
            Object.assign($set, {
              title_human: copy.title,
              description_human: copy.description,
              name_original: s.name_original || s.name,
              description_original: s.description_original || s.description,
              rewritten_by: PROVIDER.name,
              rewritten_at: new Date(),
              rewrite_score: verdict.score,
              rewrite_status: 'done',
            });
          }
        } catch (e) {
          r.copyError = String(e.message || e).slice(0, 120);
        }
      }
      if (r.guideBefore < SKILL_GATE.minGuideRichness) {
        try {
          const guide = await enrichSkillGuide($set.description_human ? { ...s, description_human: $set.description_human } : s);
          r.guideAfter = guideRichness(guide);
          if (r.guideAfter > r.guideBefore) $set.use_guide = guide;
        } catch (e) {
          r.guideError = String(e.message || e).slice(0, 120);
        }
      }
      if (Object.keys($set).length) {
        await col.updateOne({ id: s.id }, { $set });
        revalidateSkill(s);
      }
      r.written = Object.keys($set);
      r.indexable = passesSkillGate({ ...s, ...$set });
      if (r.indexable) nowIndexable.push(`https://workflowstacks.com/skills/${s.slug}`);
      await attempts.updateOne(
        { id: s.id },
        { $set: { id: s.id, slug: s.slug, at: new Date(), indexable: r.indexable, copyScore: r.copyScore ?? null, guide: r.guideAfter ?? r.guideBefore } },
        { upsert: true }
      );
      results.push(r);
    }
    const indexnow = nowIndexable.length ? await submitUrls(nowIndexable) : null;
    return Response.json({
      mode,
      engine: `${PROVIDER.name} (${PROVIDER.model})`,
      hotConsidered: hot.length,
      alreadyIndexable: hot.filter(passesSkillGate).length,
      processed: todo.length,
      nowIndexable: nowIndexable.length,
      indexnow,
      results,
    });
  }

  if (mode === 'enrich-playbooks') {
    if (PROVIDER.name === 'heuristic') {
      return Response.json({ error: 'Enrichment needs an LLM key' }, { status: 400 });
    }
    const playbooks = await database.collection('playbooks').find({}).toArray();
    let done = 0;
    const errs = [];
    for (const pb of playbooks) {
      try {
        const skills = await database.collection('skills').find({ id: { $in: pb.skillIds || [] } }).toArray();
        const enriched = await enrichPlaybook(pb, skills);
        await database.collection('playbooks').updateOne({ id: pb.id }, { $set: enriched });
        done++;
      } catch (e) {
        if (errs.length < 5) errs.push(`${pb.title}: ${e.message}`);
      }
    }
    return Response.json({ mode, processed: playbooks.length, enriched: done, sampleErrors: errs });
  }

  if (mode === 'enrich-personas') {
    if (PROVIDER.name === 'heuristic') {
      return Response.json({ error: 'Enrichment needs an LLM key' }, { status: 400 });
    }
    const personas = await database.collection('personas').find({}).toArray();
    let done = 0;
    const errs = [];
    for (const pa of personas) {
      try {
        const skills = await database.collection('skills').find({ id: { $in: pa.skillIds || [] } }).toArray();
        const enriched = await enrichPersona(pa, skills);
        await database.collection('personas').updateOne({ id: pa.id }, { $set: enriched });
        done++;
      } catch (e) {
        if (errs.length < 5) errs.push(`${pa.name}: ${e.message}`);
      }
    }
    return Response.json({ mode, processed: personas.length, enriched: done, sampleErrors: errs });
  }

  // Compare mode: run the same skills through 2+ models, return both, write nothing.
  // e.g. /api/agent-rewrite?compare=anthropic/claude-3.5-haiku,google/gemini-2.0-flash-exp:free&limit=3
  const compare = searchParams.get('compare');
  if (compare) {
    if (!process.env.OPENROUTER_API_KEY) {
      return Response.json(
        { error: 'Compare mode needs OPENROUTER_API_KEY set in .env.local' },
        { status: 400 }
      );
    }
    const models = compare.split(',').map((m) => m.trim()).filter(Boolean);
    const n = limit > 0 ? limit : 3;
    const sample = await database.collection('skills').find({}).limit(n).toArray();

    const comparison = [];
    for (const skill of sample) {
      const row = { original: skill.name_original || skill.name, models: {} };
      for (const model of models) {
        try {
          const r = await rewriteWithLLM(skill, model);
          row.models[model] = r;
        } catch (e) {
          row.models[model] = { error: e.message };
        }
      }
      comparison.push(row);
    }
    return Response.json({ mode: 'compare', models, count: sample.length, comparison });
  }

  // Best mode: escalate up a model ladder, judge each output, keep the best,
  // stop when score >= target. e.g. /api/agent-rewrite?best=true&target=9&limit=5
  if (searchParams.get('best') === 'true') {
    if (!process.env.OPENROUTER_API_KEY && !process.env.ANTHROPIC_API_KEY) {
      return Response.json(
        { error: 'Best mode needs OPENROUTER_API_KEY (or ANTHROPIC_API_KEY) in .env.local' },
        { status: 400 }
      );
    }
    const ladder = (
      searchParams.get('ladder') ||
      'google/gemma-4-31b-it:free,google/gemini-2.0-flash-exp:free,anthropic/claude-3.5-haiku,anthropic/claude-sonnet-4'
    )
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    const judgeModel = searchParams.get('judge') || 'anthropic/claude-3.5-haiku';
    const target = Math.min(10, parseInt(searchParams.get('target') || '9', 10));

    let cur = database.collection('skills').find({ $and: rewriteCandidates({ onlyNew }) });
    if (limit > 0) cur = cur.limit(limit);
    const skills = await cur.toArray();

    let updated = 0;
    let llmFailed = 0;
    const scoreboard = [];
    // Small pool — free models are rate-limited
    await pool(skills, 2, async (skill) => {
      let chosen = null;
      const trail = [];
      for (const model of ladder) {
        let result;
        try {
          result = await rewriteWithLLM(skill, model);
        } catch (e) {
          trail.push({ model, error: e.message.substring(0, 80) });
          continue;
        }
        let judged;
        try {
          judged = await judgeCopy(skill, result, judgeModel);
        } catch (e) {
          judged = { score: 0, reason: 'judge failed' };
        }
        trail.push({ model, score: judged.score });
        if (!chosen || judged.score > chosen.score) {
          chosen = { result, score: judged.score, model, reason: judged.reason };
        }
        if (judged.score >= target) break;
      }
      if (!chosen) {
        // Every model failed: same rule as the default mode -- no copy
        // written, not counted, no revalidatePath; only stamp the attempt.
        llmFailed++;
        await database.collection('skills').updateOne(
          { id: skill.id },
          { $set: { rewrite_failed_at: new Date() } }
        );
        return;
      }

      await database.collection('skills').updateOne(
        { id: skill.id },
        {
          $set: {
            title_human: chosen.result.title,
            description_human: chosen.result.description,
            name_original: skill.name_original || skill.name,
            description_original: skill.description_original || skill.description,
            rewritten_by: chosen.model,
            rewrite_score: chosen.score,
            rewrite_trail: trail,
            rewritten_at: new Date()
          },
          $unset: { rewrite_failed_at: '' }
        }
      );
      revalidateSkill(skill);
      updated++;
      scoreboard.push({
        skill: skill.name_original || skill.name,
        winner: chosen.model,
        score: chosen.score,
        title: chosen.result.title
      });
    });

    const avg = scoreboard.length
      ? (scoreboard.reduce((s, r) => s + r.score, 0) / scoreboard.length).toFixed(1)
      : 0;
    return Response.json({
      mode: 'best',
      ladder,
      judge: judgeModel,
      target,
      updated,
      llmFailures: llmFailed,
      averageScore: Number(avg),
      scoreboard: scoreboard.sort((a, b) => b.score - a.score)
    });
  }

  // No LLM key: refuse, like the enrich modes. This mode used to write
  // template copy with published:false instead, hiding every skill it touched.
  if (PROVIDER.name === 'heuristic') {
    return Response.json(
      { error: 'Rewriting needs an LLM key (GROQ_API_KEY, OPENROUTER_API_KEY or ANTHROPIC_API_KEY)' },
      { status: 400 }
    );
  }

  // pending=true selects only skills not yet rewritten by the current LLM provider,
  // so production runs can batch through all rows within the 60s function limit.
  const conditions = rewriteCandidates({ onlyNew });
  if (searchParams.get('unpublished') === 'true') {
    conditions.push({ published: false });
  } else if (searchParams.get('pending') === 'true') {
    conditions.push({ rewritten_by: { $ne: PROVIDER.name } });
  }
  const query = { $and: conditions };
  // ?top=true (the daily workflow sends it) takes the most-starred skills
  // first. _id keeps the order stable so skip/limit pagination is consistent
  // across force re-runs.
  const sort = searchParams.get('top') === 'true' ? { github_stars: -1, _id: 1 } : { _id: 1 };
  let cursor = database.collection('skills').find(query).sort(sort);
  const skip = parseInt(searchParams.get('skip') || '0', 10);
  if (skip > 0) cursor = cursor.skip(skip);
  if (limit > 0) cursor = cursor.limit(limit);
  const skills = await cursor.toArray();

  // Quality gate: judge each rewrite and only publish if it scores >= gateMin.
  const gate = searchParams.get('gate') !== 'false';
  const gateMin = Math.min(10, parseInt(searchParams.get('gateMin') || '8', 10));
  const judgeModel = searchParams.get('judge') || PROVIDER.model;
  let updated = 0;
  let llmOk = 0;
  let llmFailed = 0;
  let publishedCount = 0;
  const errors = [];
  // Openers already in the catalog, so this batch doesn't add to a pile-up
  // of "Get X with Y" listings that reads as templated at catalog scale.
  const bannedOpeners = await recentOpeners(database);

  await pool(skills, 4, async (skill) => {
    let result;
    try {
      result = await rewriteWithLLM(skill, undefined, bannedOpeners);
      llmOk++;
    } catch (e) {
      // LLM failed (outage, rate limit, bad JSON). Leave the skill exactly
      // as it is -- no fallback copy, no published flip, no revalidatePath,
      // not counted as updated -- and only stamp the attempt. Writing
      // heuristic copy with published:false here meant a provider outage
      // unpublished and revalidated up to 25 x 6 skills per workflow run.
      llmFailed++;
      if (errors.length < 5) errors.push(`${skill.name}: ${e.message}`);
      await database.collection('skills').updateOne(
        { id: skill.id },
        { $set: { rewrite_failed_at: new Date() } }
      );
      return;
    }

    // Quality gate — judge the rewrite; publish only if it clears the bar.
    let score = null;
    let published = true; // default-publish when gate is off
    if (gate) {
      try {
        const verdict = await judgeCopy(skill, result, judgeModel);
        score = verdict.score;
        published = score >= gateMin;
      } catch (e) {
        published = true; // don't hide good work if the judge errors
      }
    }
    if (published) publishedCount++;

    await database.collection('skills').updateOne(
      { id: skill.id },
      {
        $set: {
          title_human: result.title,
          description_human: result.description,
          name_original: skill.name_original || skill.name,
          description_original: skill.description_original || skill.description,
          rewritten_by: PROVIDER.name,
          rewritten_at: new Date(),
          rewrite_score: score,
          rewrite_status: published ? 'done' : 'pending',
          published
        },
        $unset: { rewrite_failed_at: '' }
      }
    );
    revalidateSkill(skill);
    updated++;
  });

  return Response.json({
    success: true,
    engine: `${PROVIDER.name} (${PROVIDER.model})`,
    total: skills.length,
    updated,
    published: publishedCount,
    gate: gate ? `on (>= ${gateMin})` : 'off',
    // refresh-content.yml loops on llmRewrites: 0 means the provider produced
    // nothing this batch (outage, or nothing left to do), so it stops.
    llmRewrites: llmOk,
    llmFailures: llmFailed,
    sampleErrors: errors
  });
}

export async function GET(request) {
  try {
    return await handle(request);
  } catch (error) {
    console.error('agent-rewrite error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}

export const POST = GET;
export const maxDuration = 300;
