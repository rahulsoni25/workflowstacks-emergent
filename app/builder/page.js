'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, Zap, CheckCircle2, Copy, Sparkles, ExternalLink, Search, X, HelpCircle, ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { getUserId, getHandle, setHandle as saveHandle } from '@/lib/identity'
import { trackEvent } from '@/lib/analytics'
import LaunchInTools from '@/components/LaunchInTools'
import Disclosure from '@/components/Disclosure'

// Done-for-You tiers. The price bands match /build-for-me and /pricing
// ("from $500", set 2026-07-15), which superseded the $99/$249/$499 tiers this
// form launched with on 2026-06-18. The ids are what /api/dfy-request accepts
// (`starter` | `pro` | `agency`), so only the copy and prices change here.
const DFY_TIERS = [
  { id: 'starter', label: 'Single agent', price: '$500–750', desc: 'One agent, built into your tools, delivered within 7 days' },
  { id: 'pro', label: 'Agent + integrations', price: '$750–1,500', desc: 'Custom skill picks, extra integrations, 1 week of support' },
  { id: 'agency', label: 'Multi-agent / white-label', price: '$1,500+', desc: 'Several agents, white-label setup, handover walkthrough' },
]

// useSearchParams() opts a page out of static rendering unless a Suspense
// boundary sits above it, and Next 14 makes the missing boundary a BUILD
// error (missing-suspense-with-csr-bailout). The root app/loading.js used to
// be that boundary for every page; it was removed on 2026-10-20 so unknown
// URLs get a real 404, which made /builder the one page that failed to
// prerender — the cause of the failed 2026-10-22 production deploy. The
// exported page wraps this component in Suspense (bottom of the file).
function BuilderPageInner() {
  const searchParams = useSearchParams()
  const initialGoal = searchParams?.get('goal') || ''
  const [step, setStep] = useState(initialGoal ? 2 : 1)
  const [goal, setGoal] = useState(initialGoal)
  const [skills, setSkills] = useState([])
  const [selectedSkillIds, setSelectedSkillIds] = useState([])
  const [loading, setLoading] = useState(false)
  const [agentBlueprint, setAgentBlueprint] = useState(null)
  const [copied, setCopied] = useState(false)
  const [publish, setPublish] = useState(false)
  const [handle, setHandle] = useState('')
  const [price, setPrice] = useState('')
  const [dfyEmail, setDfyEmail] = useState('')
  const [dfyName, setDfyName] = useState('')
  const [dfyTime, setDfyTime] = useState('')
  const [dfyTier, setDfyTier] = useState('starter')
  const [dfyRequested, setDfyRequested] = useState(false)
  const [skillQuery, setSkillQuery] = useState('')
  const [skillCategory, setSkillCategory] = useState('all')
  const [expandedSkillId, setExpandedSkillId] = useState(null)
  // Use-case search: server-side, matches against explainer fields
  const [useCaseQuery, setUseCaseQuery] = useState('')
  const [useCaseResults, setUseCaseResults] = useState(null)
  const [useCaseLoading, setUseCaseLoading] = useState(false)
  // Goal-based recommendations: auto-fired when Step 2 loads with a goal
  const [recommendations, setRecommendations] = useState(null)
  const [recommendationsLoading, setRecommendationsLoading] = useState(false)
  const [recommendedGoal, setRecommendedGoal] = useState('')
  const SAMPLE_USECASES = [
    'transcribe meetings',
    'build a chatbot for my docs',
    'send personalized cold emails',
    'generate images from text',
    'analyze a spreadsheet with AI',
    'turn a PDF into structured data',
  ]
  const runUseCaseSearch = async (q) => {
    const query = (q ?? useCaseQuery).trim()
    if (!query) { setUseCaseResults(null); return }
    setUseCaseLoading(true)
    try {
      const r = await fetch('/api/search-skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, limit: 12 }),
      })
      const j = await r.json()
      setUseCaseResults(j.results || [])
    } catch (e) {
      setUseCaseResults([])
    } finally {
      setUseCaseLoading(false)
    }
  }
  const clearUseCaseSearch = () => { setUseCaseQuery(''); setUseCaseResults(null) }

  // LLM reads the goal, picks 4-7 skills that together fully solve it.
  // Re-fires if the user edits the goal then comes back to Step 2.
  const [recContext, setRecContext] = useState('')
  const [recSummary, setRecSummary] = useState('')
  const [recMissing, setRecMissing] = useState('')
  const [recConfidence, setRecConfidence] = useState('')
  const [recTemplate, setRecTemplate] = useState(null)
  useEffect(() => {
    if (step !== 2 || !goal || !goal.trim()) return
    if (recommendedGoal === goal && recommendations) return
    setRecommendationsLoading(true)
    setRecommendedGoal(goal)
    setRecContext(''); setRecSummary(''); setRecMissing(''); setRecConfidence('')
    fetch('/api/recommend-skills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ goal }),
    })
      .then(r => r.json())
      .then(j => {
        setRecommendations(j.recommended || [])
        setRecContext(j.context_understood || '')
        setRecSummary(j.solution_summary || '')
        setRecMissing(j.what_is_missing || '')
        setRecConfidence(j.confidence || '')
        setRecTemplate(j.matched_template || null)
      })
      .catch(() => setRecommendations([]))
      .finally(() => setRecommendationsLoading(false))
  }, [step, goal])

  const addAllRecommended = () => {
    if (!recommendations) return
    const next = new Set(selectedSkillIds)
    for (const r of recommendations) next.add(r.id)
    setSelectedSkillIds(Array.from(next))
  }

  // One agent saved (POST /api/agent-templates succeeded). Counts and a flag
  // only: no goal text, no handle. `dfy_request` is tracked by the API route.
  const trackAgentSave = (skillCount) => {
    const paid = publish && (parseFloat(price) || 0) > 0
    trackEvent('agent_save', { skills: skillCount, paid, public: publish, content_category: paid ? 'paid-agent' : 'agent' })
  }

  // "Deploy this stack" — adds primary picks (defaults to all rec'd if no roles),
  // then triggers blueprint generation and advances to Step 3.
  const deployRecommendedStack = async () => {
    if (!recommendations || recommendations.length === 0) return
    const primaries = recommendations.filter(r => (r._rec_role || 'primary') === 'primary')
    const targets = primaries.length > 0 ? primaries : recommendations
    const newIds = Array.from(new Set([...selectedSkillIds, ...targets.map(r => r.id)]))
    setSelectedSkillIds(newIds)
    // Wait one tick so the state is committed before generateAgent reads it
    setTimeout(() => {
      // Inline generation (mirrors handleGenerateAgent but uses newIds directly)
      setLoading(true)
      fetch('/api/agent-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal: goal.trim(),
          selectedSkillIds: newIds,
          userId: getUserId(),
          isPublic: publish,
          creatorName: publish ? (saveHandle(handle) || 'anonymous') : undefined,
          price: publish ? (parseFloat(price) || 0) : 0,
        }),
      })
        .then(r => r.json())
        .then(data => {
          if (data.success) { trackAgentSave(newIds.length); setAgentBlueprint(data.template); setStep(3) }
          else alert('Error generating agent: ' + (data.error || 'Unknown error'))
        })
        .catch(() => alert('Error generating agent'))
        .finally(() => setLoading(false))
    }, 50)
  }

  // Save this recommendation as a public, shareable Stack record + go to its URL.
  const saveAndShareStack = async () => {
    if (!recommendations || recommendations.length === 0) return
    try {
      const r = await fetch('/api/stacks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal,
          name: recContext || goal,
          skillIds: recommendations.map(r => r.id),
          creatorHandle: handle || 'anonymous',
          context: recContext,
          summary: recSummary,
          confidence: recConfidence,
          public: true,
        }),
      })
      const j = await r.json()
      if (j.url) window.location.href = j.url
      else alert('Failed to save: ' + (j.error || 'unknown'))
    } catch (e) {
      alert('Error saving stack: ' + e.message)
    }
  }

  // Aggregate cost + time across the recommended stack so users see the
  // total at a glance ("Free + LLM API costs · ~3 hours total to set up").
  const stackTotals = (recs) => {
    if (!recs || recs.length === 0) return { cost: '', time: '', minutes: 0 }
    const costs = new Set()
    let totalMinutes = 0
    for (const r of recs) {
      const c = r?.explainer?.cost_to_run || ''
      if (c) costs.add(c)
      const t = r?.explainer?.time_to_setup || ''
      // Parse "5 minutes", "30 minutes", "1-2 hours", "Half a day", "1-2 days"
      const lower = t.toLowerCase()
      const numMatch = lower.match(/(\d+)\s*(?:-\s*\d+)?/)
      const n = numMatch ? parseInt(numMatch[1], 10) : 0
      if (lower.includes('minute')) totalMinutes += n
      else if (lower.includes('hour')) totalMinutes += n * 60
      else if (lower.includes('half a day')) totalMinutes += 4 * 60
      else if (lower.includes('day')) totalMinutes += n * 8 * 60
    }
    const hrs = Math.round(totalMinutes / 60)
    const time = totalMinutes === 0 ? 'Varies' :
      totalMinutes < 60 ? `${totalMinutes} min total` :
      hrs < 8 ? `~${hrs} hours total` :
      `~${Math.round(hrs / 8)} days total`
    // Cost: dedupe + summarize
    const arr = Array.from(costs)
    const cost = arr.length === 0 ? 'Varies' :
      arr.every(c => c.toLowerCase().includes('free') && !c.toLowerCase().includes('paid')) ? 'All Free' :
      arr.length === 1 ? arr[0] :
      arr.length <= 3 ? arr.join(' · ') :
      'Mix of free + paid'
    return { cost, time }
  }

  // Plain-English "what this category gives you" — shown in the expanded info panel
  // so a non-technical user understands the role of each skill at a glance.
  const CATEGORY_INFO = {
    'claude-skill': {
      label: 'Claude Skill',
      whatItIs: 'A capability you add to Claude — used inside Claude Desktop, Claude Code, or via the Claude API.',
      bestFor: ['Extending Claude with a specific workflow', 'Drop-in expertise without rebuilding from scratch', 'Reusing the same skill across teams']
    },
    'mcp-server': {
      label: 'MCP Server',
      whatItIs: 'Lets Claude / Cursor / Codex connect to an external service (DB, API, tool) via the Model Context Protocol.',
      bestFor: ['Giving your AI access to live data', 'Letting agents act on external systems (Slack, Gmail, Jira, etc.)', 'Standardized tool-use across AI clients']
    },
    'ai-agent': {
      label: 'AI Agent',
      whatItIs: 'An autonomous agent — runs multi-step tasks on your behalf with minimal supervision.',
      bestFor: ['Long-running tasks (research, code, content)', 'Coordinating multiple tools to complete a goal', 'Replacing repetitive workflows end-to-end']
    },
    'ai-tool': {
      label: 'AI Tool',
      whatItIs: 'A standalone AI-powered tool — run directly or integrate via API.',
      bestFor: ['Adding AI capability to your stack quickly', 'Specialized jobs (transcription, summarization, image gen, etc.)', 'Avoiding building infrastructure yourself']
    },
    'prompt': {
      label: 'Prompt Template',
      whatItIs: 'A ready-to-use prompt template you drop into ChatGPT, Claude, Gemini, or your own LLM.',
      bestFor: ['Repeatable outputs without re-engineering each time', 'Bootstrapping a use case fast', 'Comparing approaches across models']
    },
    'automation': {
      label: 'Automation',
      whatItIs: 'A workflow automation platform — chain steps, AI calls, and integrations without writing custom code.',
      bestFor: ['No-code multi-step pipelines', 'Connecting AI to your existing apps (CRM, email, DB)', 'Self-hosting or cloud — your choice']
    },
    'gemini-extension': {
      label: 'Gemini Extension',
      whatItIs: 'A capability added to Google Gemini.',
      bestFor: ['Extending Gemini with a specific workflow', 'Tapping Gemini\'s long context with new tools']
    },
  }

  const requestDfy = async (e) => {
    e.preventDefault()
    if (!dfyEmail.trim()) return
    try {
      await fetch('/api/dfy-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: dfyEmail.trim(),
          name: dfyName.trim(),
          agent_goal: goal,
          skill_ids: selectedSkillIds,
          preferred_contact_time: dfyTime.trim(),
          tier: dfyTier,
          // The band the tier maps to, so the owner's notification email and
          // the admin pipeline show the same figure /build-for-me sends.
          budget: DFY_TIERS.find((t) => t.id === dfyTier)?.price || '',
        }),
      })
      setDfyRequested(true)
    } catch {
      setDfyRequested(true)
    }
  }

  useEffect(() => {
    try { setHandle(getHandle()) } catch (e) {}
    loadSkills()
  }, [])

  const loadSkills = async () => {
    try {
      const res = await fetch('/api/skills?limit=60')
      const data = await res.json()
      let list = data.skills || []

      // Carry intent from a skill detail (?skill=id) OR a bundle
      // (?skillIds=a,b,c&goal=...) — packs, playbooks, and personas.
      const sp = typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams()
      const multi = sp.get('skillIds')
      const single = sp.get('skill')
      const goalParam = sp.get('goal')
      const preselect = multi
        ? multi.split(',').map((s) => s.trim()).filter(Boolean)
        : single
          ? [single]
          : []

      // Make sure every pre-selected skill is in the list (fetch any missing)
      for (const id of preselect) {
        if (!list.find((s) => s.id === id)) {
          try {
            const r = await fetch(`/api/skills/${id}`)
            const d = await r.json()
            if (d.skill) list = [d.skill, ...list]
          } catch (e) { /* ignore */ }
        }
      }

      if (goalParam) setGoal(goalParam)
      if (preselect.length) {
        setSelectedSkillIds(preselect)
        setStep(2) // jump straight to skill selection with the bundle loaded
      }
      setSkills(list)
    } catch (e) {
      console.error('Error loading skills:', e)
    }
  }

  const toggleSkill = (skillId) => {
    setSelectedSkillIds(prev => {
      if (prev.includes(skillId)) {
        return prev.filter(id => id !== skillId)
      } else {
        return [...prev, skillId]
      }
    })
  }

  const handleGenerateAgent = async () => {
    if (!goal.trim()) { alert('Please enter your agent goal'); return }
    if (selectedSkillIds.length === 0) { alert('Please select at least one skill'); return }
    // Paid agents must be complete, tuned systems — not a single free tool with a price slapped on.
    if (publish && parseFloat(price) > 0 && selectedSkillIds.length < 3) {
      alert('Paid agents must be a complete system — combine at least 3 skills (buyers can get any single tool free on GitHub). Add more skills, or set the price to $0.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/agent-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal: goal.trim(),
          selectedSkillIds,
          userId: getUserId(),
          isPublic: publish,
          creatorName: publish ? (saveHandle(handle) || 'anonymous') : undefined,
          price: publish ? (parseFloat(price) || 0) : 0,
        })
      })
      const data = await res.json()
      if (data.success) {
        trackAgentSave(selectedSkillIds.length)
        setAgentBlueprint(data.template)
        setStep(3)
      } else {
        alert('Error generating agent: ' + (data.error || 'Unknown error'))
      }
    } catch (e) {
      console.error('Error:', e)
      alert('Error generating agent')
    }
    setLoading(false)
  }

  const handleCopy = async () => {
    if (agentBlueprint?.agentBlueprint) {
      await navigator.clipboard.writeText(agentBlueprint.agentBlueprint)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  // Launch the finished blueprint straight into an AI chat with the prompt prefilled.
  // Always copy to clipboard first so that if the prompt is too long for a URL
  // (browsers cap query strings), the user can paste it with one keystroke.
  const launchIn = async (tool) => {
    const text = agentBlueprint?.agentBlueprint
    if (!text) return
    try { await navigator.clipboard.writeText(text) } catch {}
    const q = encodeURIComponent(text)
    const fits = q.length <= 6000
    const urls = {
      claude: fits ? `https://claude.ai/new?q=${q}` : 'https://claude.ai/new',
      chatgpt: fits ? `https://chatgpt.com/?q=${q}` : 'https://chatgpt.com/',
      gemini: 'https://gemini.google.com/app',
    }
    if (!fits) { setCopied(true); setTimeout(() => setCopied(false), 2500) }
    window.open(urls[tool] || urls.claude, '_blank', 'noopener,noreferrer')
  }

  const getCategoryColor = (cat) => {
    const colors = {
      'claude-skill': 'bg-violet-500/10 text-violet-400',
      'gemini-extension': 'bg-blue-500/10 text-blue-400',
      'mcp-server': 'bg-emerald-500/10 text-emerald-400',
      'prompt': 'bg-amber-500/10 text-amber-400',
      'ai-agent': 'bg-cyan-500/10 text-cyan-400',
      'ai-tool': 'bg-indigo-500/10 text-indigo-400'
    }
    return colors[cat] || 'bg-slate-500/10 text-text-muted'
  }

  return (
    <div className="min-h-screen bg-neptune">
      <header className="border-b border-teal-500/10 bg-slate-950/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 py-4">
          <Link href="/">
            <Button variant="ghost" className="text-text-secondary hover:text-white hover:bg-white/5">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Home
            </Button>
          </Link>
        </div>
      </header>

      <div className="container mx-auto px-4 py-12 max-w-5xl">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-cyan-500 to-teal-500 rounded-2xl mb-4 shadow-lg shadow-cyan-500/20">
            <Zap className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">Build My Agent</h1>
          <p className="text-xl text-text-secondary">Combine multiple skills into one powerful AI agent prompt</p>
        </motion.div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center gap-4 mb-12">
          {[{ n: 1, label: 'Define Goal' }, { n: 2, label: 'Select Skills' }, { n: 3, label: 'Get Blueprint' }].map((s, i) => (
            <div key={s.n} className="flex items-center gap-2">
              {i > 0 && <div className="w-12 h-0.5 bg-slate-700"></div>}
              <div className={`flex items-center gap-2 ${step >= s.n ? 'text-teal-400' : 'text-text-muted'}`}>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${step >= s.n ? 'bg-teal-500 text-white' : 'bg-slate-800 text-text-muted'}`}>
                  {s.n}
                </div>
                <span className="hidden sm:inline text-sm">{s.label}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="bg-slate-900/60 border-slate-700/50 backdrop-blur-xl">
              <CardHeader>
                <CardTitle className="text-white">What do you want your agent to do?</CardTitle>
                <CardDescription className="text-text-muted">
                  Describe your agent's purpose in natural language
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="bg-teal-500/10 border border-teal-500/20 rounded-lg p-4">
                  <h3 className="text-teal-300 font-semibold mb-2">💡 Examples:</h3>
                  <ul className="text-text-secondary text-sm space-y-1 list-disc list-inside">
                    <li>"Help me write professional emails to clients"</li>
                    <li>"Analyze customer feedback and create monthly reports"</li>
                    <li>"Generate social media content for my business"</li>
                    <li>"Review my code for bugs and suggest improvements"</li>
                  </ul>
                </div>
                <Textarea
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="Example: Help me analyze customer feedback, generate reports, and suggest improvements..."
                  className="min-h-[150px] bg-slate-800/50 border-slate-600/50 text-white placeholder:text-text-muted focus:border-teal-500/50"
                />
                <Button
                  onClick={() => setStep(2)}
                  disabled={!goal.trim()}
                  className="w-full bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white shadow-lg shadow-teal-500/20"
                  size="lg"
                >
                  Next: Select Skills
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="bg-slate-900/60 border-slate-700/50 backdrop-blur-xl">
              <CardHeader>
                <CardTitle className="text-white">Select Skills for Your Agent</CardTitle>
                <CardDescription className="text-text-muted">
                  Choose the capabilities your agent needs ({selectedSkillIds.length} selected)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Recommended by WorkflowStacks — auto-picked based on the goal in Step 1 */}
                {goal && goal.trim() && (() => {
                  const totals = stackTotals(recommendations)
                  const primaries = (recommendations || []).filter(r => (r._rec_role || 'primary') === 'primary')
                  const secondaries = (recommendations || []).filter(r => r._rec_role === 'secondary')
                  const optionals = (recommendations || []).filter(r => r._rec_role === 'optional')
                  const renderCard = (s, sectionKey) => {
                    const isSelected = selectedSkillIds.includes(s.id)
                    const role = s._rec_role || 'primary'
                    const roleStyle = role === 'primary' ? 'bg-violet-500/20 text-violet-200 border-violet-500/40' :
                                     role === 'secondary' ? 'bg-cyan-500/15 text-cyan-200 border-cyan-500/30' :
                                     'bg-slate-700/40 text-text-secondary border-slate-700/50'
                    return (
                      <div
                        key={`${sectionKey}-${s.id}`}
                        onClick={() => toggleSkill(s.id)}
                        className={`p-3 rounded-md border cursor-pointer transition ${
                          isSelected ? 'bg-violet-500/15 border-violet-500/60' : 'bg-slate-900/50 border-slate-700/60 hover:border-violet-500/40'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <div className="flex flex-col items-center flex-shrink-0 mt-0.5">
                            <Checkbox checked={isSelected} />
                            <span className="text-[10px] text-violet-300 font-bold mt-1">#{s._rec_rank ?? '?'}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <h4 className="text-white font-semibold text-sm">{s.title_human || s.name}</h4>
                              <Badge className={getCategoryColor(s.category)}>{s.category}</Badge>
                              <span className={`text-[10px] px-1.5 py-0.5 rounded border ${roleStyle} font-medium uppercase tracking-wide`}>{role}</span>
                              {s.explainer?.difficulty && (
                                <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                                  s.explainer.difficulty === 'beginner' ? 'bg-emerald-500/15 text-emerald-300' :
                                  s.explainer.difficulty === 'advanced' ? 'bg-orange-500/15 text-orange-300' :
                                  'bg-slate-500/15 text-text-secondary'
                                }`}>{s.explainer.difficulty}</span>
                              )}
                              {s.explainer?.time_to_setup && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700/40 text-text-secondary">⏱ {s.explainer.time_to_setup}</span>}
                              {s.explainer?.cost_to_run && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700/40 text-text-secondary">💵 {s.explainer.cost_to_run}</span>}
                            </div>
                            {s._rec_what_it_handles && (
                              <p className="text-[11px] text-text-muted mb-1">
                                <span className="text-violet-300 font-medium">Handles:</span> {s._rec_what_it_handles}
                              </p>
                            )}
                            {s._rec_why && (
                              <p className="text-xs text-text-secondary">
                                <span className="text-violet-300 font-medium">Why this: </span>{s._rec_why}
                              </p>
                            )}
                            {Array.isArray(s.explainer?.best_with_tools) && s.explainer.best_with_tools.length > 0 && (
                              <div className="mt-1 text-[10px] text-cyan-300">Best with: {s.explainer.best_with_tools.join(' · ')}</div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  }
                  return (
                  <div className="p-4 bg-gradient-to-r from-violet-500/10 via-cyan-500/10 to-teal-500/10 border border-violet-500/30 rounded-lg">
                    <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-violet-300" />
                        <span className="text-sm font-semibold text-white">Recommended by WorkflowStacks</span>
                        <span className="text-xs text-text-muted">for "<span className="text-text-secondary">{goal.length > 80 ? goal.slice(0, 80) + '…' : goal}</span>"</span>
                      </div>
                      {recommendations && recommendations.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            onClick={saveAndShareStack}
                            className="bg-slate-800 hover:bg-slate-700 border border-slate-600 text-text-secondary text-xs px-3 h-7"
                            title="Save as a public, shareable stack page"
                          >
                            🔗 Save & share
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={addAllRecommended}
                            className="bg-slate-800 hover:bg-slate-700 border border-slate-600 text-text-secondary text-xs px-3 h-7"
                          >
                            + Add all {recommendations.length}
                          </Button>
                        </div>
                      )}
                    </div>
                    {recommendationsLoading && (
                      <div className="text-sm text-text-secondary py-3 flex items-center gap-2">
                        <span className="inline-block w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
                        Reading your goal and selecting the exact stack that solves it…
                      </div>
                    )}
                    {!recommendationsLoading && recommendations && recommendations.length === 0 && (
                      <div className="text-sm text-text-muted py-2">
                        No strong matches yet — try the use-case search below or browse the full catalog.
                      </div>
                    )}
                    {!recommendationsLoading && recommendations && recommendations.length > 0 && (
                      <div className="space-y-3">
                        {/* A hand-built WORKING template beats a skill list — show it first */}
                        {recTemplate && (
                          <div className="p-3 bg-[#C6F24E]/10 border border-[#C6F24E]/40 rounded-md">
                            <div className="text-[#C6F24E] font-semibold uppercase tracking-wide text-[10px] mb-1">⚡ Ready-made template for this goal</div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-white text-sm font-semibold">{recTemplate.title}</p>
                                <p className="text-text-secondary text-xs mt-0.5">{recTemplate.outcome} Import into n8n, running in ~{recTemplate.setup_minutes} min.</p>
                              </div>
                              <Link href={`/templates/${recTemplate.slug}?goal=${encodeURIComponent(goal || '')}`} className="text-xs font-semibold bg-[#C6F24E] hover:bg-[#A6D62E] text-[#0A0C0D] px-3 py-1.5 rounded whitespace-nowrap">
                                Get the working template →
                              </Link>
                            </div>
                          </div>
                        )}
                        {/* What WorkflowStacks understood about the goal */}
                        {recContext && (
                          <div className="p-2.5 bg-slate-900/50 border border-slate-700/50 rounded text-xs">
                            <div className="text-violet-300 font-semibold uppercase tracking-wide text-[10px] mb-1">What we understood</div>
                            <p className="text-text-secondary">{recContext}</p>
                          </div>
                        )}
                        {/* How the picked skills combine to solve it */}
                        {recSummary && (
                          <div className="p-2.5 bg-teal-500/5 border border-teal-500/30 rounded text-xs">
                            <div className="text-teal-300 font-semibold uppercase tracking-wide text-[10px] mb-1">Recommended solution</div>
                            <p className="text-text-primary">{recSummary}</p>
                          </div>
                        )}
                        {/* Workflow diagram — horizontal flow of skill roles */}
                        {recommendations.length >= 2 && (
                          <div className="bg-slate-900/40 border border-slate-700/50 rounded-md p-3 overflow-x-auto">
                            <div className="text-violet-300 font-semibold uppercase tracking-wide text-[10px] mb-2">How it flows</div>
                            <div className="flex items-center gap-2 min-w-max">
                              {recommendations.slice(0, 7).map((s, i) => (
                                <div key={`flow-${s.id}`} className="flex items-center gap-2">
                                  <div className="flex flex-col items-center text-center min-w-[110px] max-w-[150px]">
                                    <div className="bg-gradient-to-br from-violet-500/30 to-cyan-500/30 border border-violet-500/40 rounded-md px-2 py-1.5 w-full">
                                      <div className="text-[10px] font-semibold text-white truncate" title={s.title_human || s.name}>{s.title_human || s.name}</div>
                                      {s._rec_what_it_handles && (
                                        <div className="text-[9px] text-text-secondary mt-0.5 truncate" title={s._rec_what_it_handles}>{s._rec_what_it_handles}</div>
                                      )}
                                    </div>
                                  </div>
                                  {i < Math.min(recommendations.length, 7) - 1 && (
                                    <span className="text-violet-400 text-lg leading-none">→</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {/* Total cost + time + primary CTA */}
                        <div className="bg-gradient-to-r from-violet-500/15 to-cyan-500/15 border border-violet-500/40 rounded-md p-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-3 text-xs">
                            <div>
                              <div className="text-[10px] text-text-muted uppercase tracking-wide">Stack cost</div>
                              <div className="text-text-primary font-medium">💵 {totals.cost}</div>
                            </div>
                            <div className="h-8 w-px bg-slate-600/60" />
                            <div>
                              <div className="text-[10px] text-text-muted uppercase tracking-wide">Setup</div>
                              <div className="text-text-primary font-medium">⏱ {totals.time}</div>
                            </div>
                            <div className="h-8 w-px bg-slate-600/60" />
                            <div>
                              <div className="text-[10px] text-text-muted uppercase tracking-wide">Skills</div>
                              <div className="text-text-primary font-medium">{recommendations.length} picked</div>
                            </div>
                          </div>
                          <Button
                            type="button"
                            onClick={deployRecommendedStack}
                            disabled={loading}
                            className="bg-gradient-to-r from-violet-500 to-cyan-500 hover:from-violet-600 hover:to-cyan-600 text-white font-semibold text-sm px-4 h-9 shadow-lg shadow-violet-500/20"
                          >
                            {loading ? '⏳ Building…' : '🚀 Deploy this stack →'}
                          </Button>
                        </div>
                        {/* Essential picks — primaries */}
                        {primaries.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="text-violet-300 font-semibold uppercase tracking-wide text-[10px]">★ Essential</span>
                              <span className="text-text-muted">— the core of the solution</span>
                            </div>
                            {primaries.map(s => renderCard(s, 'primary'))}
                          </div>
                        )}
                        {/* Recommended picks — secondaries */}
                        {secondaries.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="text-cyan-300 font-semibold uppercase tracking-wide text-[10px]">+ Recommended</span>
                              <span className="text-text-muted">— makes the stack stronger</span>
                            </div>
                            {secondaries.map(s => renderCard(s, 'secondary'))}
                          </div>
                        )}
                        {/* Optional picks */}
                        {optionals.length > 0 && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="text-text-secondary font-semibold uppercase tracking-wide text-[10px]">○ Optional</span>
                              <span className="text-text-muted">— extras you can add later</span>
                            </div>
                            {optionals.map(s => renderCard(s, 'optional'))}
                          </div>
                        )}
                        {/* Honest gap callout when the catalog can't fully cover the goal */}
                        {recMissing && recMissing.length > 0 && (
                          <div className="p-2.5 bg-amber-500/5 border border-amber-500/30 rounded text-xs">
                            <span className="text-amber-300 font-semibold uppercase tracking-wide text-[10px]">Missing capability: </span>
                            <span className="text-text-secondary">{recMissing}</span>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted pt-2 border-t border-slate-700/40">
                          <span>
                            Confidence: <span className={`font-semibold ${
                              recConfidence === 'high' ? 'text-emerald-300' :
                              recConfidence === 'low' ? 'text-orange-300' :
                              'text-text-secondary'
                            }`}>{recConfidence || '—'}</span>
                          </span>
                          <span>Refine with search below, or browse the full catalog →</span>
                        </div>
                        {/* Done-for-you bridge: the recommender shows WHAT to build;
                            this is the escape hatch for people who don't want to build it */}
                        <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-[#C6F24E]/5 border border-[#C6F24E]/25 rounded-md">
                          <span className="text-xs text-text-secondary">
                            Don't want to set this up yourself? <span className="text-white font-semibold">We'll build this exact stack for you, working in your tools, within 7 days.</span>
                          </span>
                          <Link
                            href={`/build-for-me?goal=${encodeURIComponent(goal || '')}`}
                            className="text-xs font-semibold text-[#C6F24E] hover:text-[#A6D62E] whitespace-nowrap"
                          >
                            Get it built →
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                  )
                })()}

                {/* Use-case search — "what are you trying to do?" — picks skills by job-to-be-done */}
                <div className="p-3 bg-gradient-to-r from-teal-500/5 to-cyan-500/5 border border-teal-500/20 rounded-md">
                  <label className="block text-xs font-semibold uppercase tracking-wide text-teal-300 mb-1.5">
                    🎯 What do you want to do? <span className="text-text-muted normal-case font-normal">— let us pick the right skills</span>
                  </label>
                  <form
                    onSubmit={(e) => { e.preventDefault(); runUseCaseSearch() }}
                    className="flex gap-2"
                  >
                    <input
                      value={useCaseQuery}
                      onChange={(e) => setUseCaseQuery(e.target.value)}
                      placeholder="e.g., transcribe meetings, build a chatbot for my docs…"
                      className="flex-1 bg-slate-900/60 border border-slate-700/60 rounded-md px-3 py-2 text-sm text-white placeholder:text-text-muted focus:border-teal-500/50 outline-none"
                      aria-label="Describe your use case"
                    />
                    <Button type="submit" disabled={useCaseLoading || !useCaseQuery.trim()} className="bg-teal-500 hover:bg-teal-600 text-white text-sm px-4">
                      {useCaseLoading ? '…' : 'Find skills'}
                    </Button>
                    {useCaseResults && (
                      <Button type="button" variant="outline" onClick={clearUseCaseSearch} className="border-slate-700 text-text-secondary text-sm px-3">Clear</Button>
                    )}
                  </form>
                  {!useCaseResults && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {SAMPLE_USECASES.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => { setUseCaseQuery(s); runUseCaseSearch(s) }}
                          className="text-[11px] px-2 py-0.5 bg-slate-800/60 hover:bg-slate-700/60 border border-slate-700/50 rounded text-text-secondary hover:text-white transition"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                  {useCaseResults && (
                    <div className="mt-3 space-y-2">
                      <div className="text-xs text-text-muted">
                        {useCaseResults.length === 0
                          ? 'No matches yet. Try simpler keywords like "image generation" or browse all skills below.'
                          : `Top ${useCaseResults.length} skills for "${useCaseQuery}" — click to add, or scroll for full catalog below.`}
                      </div>
                      {useCaseResults.map((s) => {
                        const isSelected = selectedSkillIds.includes(s.id)
                        return (
                          <div
                            key={s.id}
                            onClick={() => toggleSkill(s.id)}
                            className={`p-3 rounded-md border cursor-pointer transition ${
                              isSelected
                                ? 'bg-teal-500/10 border-teal-500/50'
                                : 'bg-slate-900/40 border-slate-700/60 hover:border-teal-500/30'
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              <Checkbox checked={isSelected} className="mt-0.5" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-0.5">
                                  <h4 className="text-white font-semibold text-sm">{s.title_human || s.name}</h4>
                                  <Badge className={getCategoryColor(s.category)}>{s.category}</Badge>
                                  {s.explainer?.difficulty && (
                                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                                      s.explainer.difficulty === 'beginner' ? 'bg-emerald-500/15 text-emerald-300' :
                                      s.explainer.difficulty === 'advanced' ? 'bg-orange-500/15 text-orange-300' :
                                      'bg-slate-500/15 text-text-secondary'
                                    }`}>{s.explainer.difficulty}</span>
                                  )}
                                </div>
                                {s.matched?.snippet && (
                                  <p className="text-xs text-text-secondary italic">"{s.matched.snippet}"</p>
                                )}
                                {Array.isArray(s.explainer?.best_with_tools) && s.explainer.best_with_tools.length > 0 && (
                                  <div className="mt-1 text-[10px] text-cyan-300">
                                    Best with: {s.explainer.best_with_tools.join(' · ')}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Keyword search + category filter — when you know the name */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                    <input
                      value={skillQuery}
                      onChange={(e) => setSkillQuery(e.target.value)}
                      placeholder="Search skills by name, description, or creator…"
                      className="w-full bg-slate-800/60 border border-slate-700/60 rounded-md pl-9 pr-9 py-2 text-sm text-white placeholder:text-text-muted focus:border-teal-500/50 outline-none"
                      aria-label="Search skills"
                    />
                    {skillQuery && (
                      <button
                        type="button"
                        onClick={() => setSkillQuery('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-white"
                        aria-label="Clear search"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <select
                    value={skillCategory}
                    onChange={(e) => setSkillCategory(e.target.value)}
                    className="bg-slate-800/60 border border-slate-700/60 rounded-md px-3 py-2 text-sm text-white focus:border-teal-500/50 outline-none"
                    aria-label="Filter by category"
                  >
                    <option value="all">All categories</option>
                    {Array.from(new Set(skills.map((s) => s.category).filter(Boolean))).sort().map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                {(() => {
                  const q = skillQuery.trim().toLowerCase()
                  const filtered = skills.filter((s) => {
                    if (skillCategory !== 'all' && s.category !== skillCategory) return false
                    if (!q) return true
                    return [s.title_human, s.name, s.description, s.description_human, s.creator]
                      .filter(Boolean).some((f) => String(f).toLowerCase().includes(q))
                  })
                  return (
                    <>
                      <div className="text-xs text-text-muted">
                        Showing {filtered.length} of {skills.length} skills
                        {skillQuery && <span> matching "{skillQuery}"</span>}
                        {skillCategory !== 'all' && <span> in {skillCategory}</span>}
                      </div>
                      <div className="max-h-[500px] overflow-y-auto space-y-3 pr-2">
                        {filtered.length === 0 ? (
                          <div className="text-center py-12 text-text-muted text-sm">
                            No skills match your search. Try a different keyword or clear filters.
                          </div>
                        ) : filtered.map((skill) => {
                          const isExpanded = expandedSkillId === skill.id
                          const info = CATEGORY_INFO[skill.category]
                          const fullDescription = skill.description_human || skill.description || ''
                          return (
                          <div
                            key={skill.id}
                            onClick={() => toggleSkill(skill.id)}
                            className={`p-4 rounded-lg border cursor-pointer transition-all ${
                              selectedSkillIds.includes(skill.id)
                                ? 'bg-teal-500/10 border-teal-500/50'
                                : 'bg-slate-800/30 border-slate-700/50 hover:border-slate-600'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <Checkbox checked={selectedSkillIds.includes(skill.id)} className="mt-1" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <h3 className="text-white font-semibold text-sm">{skill.title_human || skill.name}</h3>
                                  <Badge className={getCategoryColor(skill.category)}>{skill.category}</Badge>
                                  <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setExpandedSkillId(isExpanded ? null : skill.id) }}
                                    className="ml-auto inline-flex items-center gap-1 text-xs text-text-muted hover:text-teal-300 transition-colors"
                                    aria-label={isExpanded ? 'Hide details' : 'What is this skill?'}
                                    title={isExpanded ? 'Hide details' : 'What is this skill? How can it help?'}
                                  >
                                    <HelpCircle className="w-4 h-4" />
                                    <span className="hidden sm:inline">{isExpanded ? 'Hide' : 'What is this?'}</span>
                                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                  </button>
                                </div>
                                <p className={`text-text-muted text-sm ${isExpanded ? '' : 'line-clamp-2'}`}>{skill.description}</p>
                                {/* Quick-glance trust signals — visible on the card without expansion */}
                                {skill.explainer && (
                                  <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[10px]">
                                    {skill.explainer.difficulty && (
                                      <span className={`px-1.5 py-0.5 rounded ${
                                        skill.explainer.difficulty === 'beginner' ? 'bg-emerald-500/15 text-emerald-300' :
                                        skill.explainer.difficulty === 'advanced' ? 'bg-orange-500/15 text-orange-300' :
                                        'bg-slate-500/15 text-text-secondary'
                                      }`}>{skill.explainer.difficulty}</span>
                                    )}
                                    {skill.explainer.time_to_setup && (
                                      <span className="px-1.5 py-0.5 rounded bg-slate-700/40 text-text-secondary">⏱ {skill.explainer.time_to_setup}</span>
                                    )}
                                    {skill.explainer.cost_to_run && (
                                      <span className="px-1.5 py-0.5 rounded bg-slate-700/40 text-text-secondary">💵 {skill.explainer.cost_to_run}</span>
                                    )}
                                    {Array.isArray(skill.explainer.best_with_tools) && skill.explainer.best_with_tools.length > 0 && (
                                      <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                                        🛠 Best with: {skill.explainer.best_with_tools.join(' · ')}
                                      </span>
                                    )}
                                  </div>
                                )}
                                {isExpanded && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="mt-3 p-4 bg-slate-900/60 border border-slate-700/60 rounded-md space-y-3 text-xs"
                                  >
                                    {/* Rich LLM-generated explainer (preferred) */}
                                    {skill.explainer ? (
                                      <>
                                        <div>
                                          <div className="text-teal-300 font-semibold uppercase tracking-wide text-[10px] mb-1">What it is</div>
                                          <p className="text-text-secondary text-sm leading-relaxed">{skill.explainer.what_it_is}</p>
                                        </div>
                                        {skill.explainer.what_you_can_make && (
                                          <div>
                                            <div className="text-teal-300 font-semibold uppercase tracking-wide text-[10px] mb-1">What you can make</div>
                                            <p className="text-text-secondary">{skill.explainer.what_you_can_make}</p>
                                          </div>
                                        )}
                                        {skill.explainer.how_it_helps && (
                                          <div>
                                            <div className="text-teal-300 font-semibold uppercase tracking-wide text-[10px] mb-1">How it helps</div>
                                            <p className="text-text-secondary">{skill.explainer.how_it_helps}</p>
                                          </div>
                                        )}
                                        {skill.explainer.use_case_example && (
                                          <div className="p-2.5 bg-teal-500/5 border border-teal-500/20 rounded">
                                            <div className="text-teal-300 font-semibold uppercase tracking-wide text-[10px] mb-1">Real use case</div>
                                            <p className="text-text-secondary italic">"{skill.explainer.use_case_example}"</p>
                                          </div>
                                        )}
                                        {(skill.explainer.for_novice || skill.explainer.for_pro) && (
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {skill.explainer.for_novice && (
                                              <div className="p-2 bg-emerald-500/5 border border-emerald-500/20 rounded">
                                                <div className="text-emerald-300 font-semibold text-[10px] uppercase tracking-wide mb-0.5">If you're new</div>
                                                <p className="text-text-secondary">{skill.explainer.for_novice}</p>
                                              </div>
                                            )}
                                            {skill.explainer.for_pro && (
                                              <div className="p-2 bg-violet-500/5 border border-violet-500/20 rounded">
                                                <div className="text-violet-300 font-semibold text-[10px] uppercase tracking-wide mb-0.5">If you're senior</div>
                                                <p className="text-text-secondary">{skill.explainer.for_pro}</p>
                                              </div>
                                            )}
                                          </div>
                                        )}
                                        {skill.explainer.common_confusions && (
                                          <div>
                                            <div className="text-amber-300 font-semibold uppercase tracking-wide text-[10px] mb-1">Common confusion</div>
                                            <p className="text-text-secondary">{skill.explainer.common_confusions}</p>
                                          </div>
                                        )}
                                        {Array.isArray(skill.explainer.best_with_tools) && skill.explainer.best_with_tools.length > 0 && (
                                          <div className="p-2.5 bg-cyan-500/5 border border-cyan-500/20 rounded">
                                            <div className="text-cyan-300 font-semibold uppercase tracking-wide text-[10px] mb-1.5">Best inside these tools</div>
                                            <div className="flex flex-wrap gap-1.5">
                                              {skill.explainer.best_with_tools.map((t, i) => (
                                                <span key={i} className="px-2 py-0.5 bg-cyan-500/15 border border-cyan-500/30 rounded text-cyan-100 font-medium">{t}</span>
                                              ))}
                                            </div>
                                          </div>
                                        )}
                                        {Array.isArray(skill.explainer.works_well_with) && skill.explainer.works_well_with.length > 0 && (
                                          <div>
                                            <div className="text-teal-300 font-semibold uppercase tracking-wide text-[10px] mb-1">Pairs with</div>
                                            <div className="flex flex-wrap gap-1.5">
                                              {skill.explainer.works_well_with.map((w, i) => (
                                                <span key={i} className="px-2 py-0.5 bg-slate-700/40 border border-slate-700/60 rounded text-text-secondary">{w}</span>
                                              ))}
                                            </div>
                                          </div>
                                        )}
                                        {skill.explainer.why_its_here && (
                                          <div className="text-text-muted text-[11px] pt-1 border-t border-slate-700/40">
                                            <span className="text-text-muted">Why we list it:</span> {skill.explainer.why_its_here}
                                          </div>
                                        )}
                                      </>
                                    ) : (
                                      // Fallback to generic category info while enrichment is pending
                                      <>
                                        {info && (
                                          <>
                                            <div>
                                              <div className="text-teal-300 font-semibold uppercase tracking-wide text-[10px] mb-1">What kind of skill is this?</div>
                                              <p className="text-text-secondary">{info.whatItIs}</p>
                                            </div>
                                            <div>
                                              <div className="text-teal-300 font-semibold uppercase tracking-wide text-[10px] mb-1">Best for</div>
                                              <ul className="text-text-secondary space-y-1 list-disc list-inside marker:text-teal-500/60">
                                                {info.bestFor.map((b, i) => <li key={i}>{b}</li>)}
                                              </ul>
                                            </div>
                                          </>
                                        )}
                                        {fullDescription && fullDescription !== skill.description && (
                                          <div>
                                            <div className="text-teal-300 font-semibold uppercase tracking-wide text-[10px] mb-1">In plain English</div>
                                            <p className="text-text-secondary">{fullDescription}</p>
                                          </div>
                                        )}
                                      </>
                                    )}
                                    <div className="flex flex-wrap items-center gap-3 text-text-muted pt-1">
                                      {skill.creator && <span>By <span className="text-text-secondary">{skill.creator}</span></span>}
                                      {skill.language && <span>· {skill.language}</span>}
                                      {skill.github_stars > 0 && <span>· ⭐ {skill.github_stars.toLocaleString()}</span>}
                                    </div>
                                    <a
                                      href={`/skills/${skill.slug || skill.id}`}
                                      target="_blank"
                                      rel="noopener"
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1 text-teal-400 hover:text-teal-300 font-semibold pt-1"
                                    >
                                      Open full details <ExternalLink className="w-3 h-3" />
                                    </a>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                          )
                        })}
                      </div>
                    </>
                  )
                })()}

                {/* Publish to community — the viral loop */}
                <div className="bg-slate-800/40 border border-slate-700/50 rounded-lg p-4 mb-4">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} className="w-4 h-4 accent-teal-500" />
                    <span className="text-white text-sm font-medium">🌍 Publish to the community</span>
                    <span className="text-text-muted text-xs">— get a shareable page others can remix</span>
                  </label>
                  {publish && (
                    <div className="mt-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="text-text-muted text-sm">@</span>
                        <input
                          value={handle}
                          onChange={(e) => setHandle(e.target.value.replace(/^@/, '').slice(0, 30))}
                          placeholder="your-handle"
                          className="flex-1 bg-slate-900/60 border border-slate-700 rounded-md px-3 py-1.5 text-sm text-white focus:border-teal-500/50 outline-none"
                        />
                        <span className="text-text-muted text-xs">creator</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-text-muted text-sm">$</span>
                        <input
                          value={price}
                          onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ''))}
                          placeholder="0"
                          inputMode="decimal"
                          className="w-24 bg-slate-900/60 border border-slate-700 rounded-md px-3 py-1.5 text-sm text-white focus:border-teal-500/50 outline-none"
                        />
                        <span className="text-text-muted text-xs">{price && parseFloat(price) > 0 ? `you keep 85% ($${(parseFloat(price) * 0.85).toFixed(2)}) · 3+ skills required` : 'free — or charge for a complete, tuned system'}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-3">
                  <Button onClick={() => setStep(1)} variant="outline" className="flex-1 border-slate-600 text-text-secondary hover:bg-white/5">
                    Back
                  </Button>
                  <Button
                    onClick={handleGenerateAgent}
                    disabled={selectedSkillIds.length === 0 || loading}
                    className="flex-1 bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white shadow-lg shadow-teal-500/20"
                    size="lg"
                  >
                    {loading ? 'Generating...' : publish ? 'Generate & Publish' : 'Generate Agent Blueprint'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Step 3 */}
        {step === 3 && agentBlueprint && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <Card className="bg-slate-900/60 border-slate-700/50 backdrop-blur-xl">
              <CardHeader>
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  <CardTitle className="text-white">Your Agent Blueprint is Ready!</CardTitle>
                </div>
                <CardDescription className="text-text-muted">
                  One click runs it in Claude, ChatGPT, Gemini, or your AI editor — no copy-paste needed
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Actions first — a newbie's next step is RUN, not reading a
                    wall of prompt text; the full blueprint folds away below. */}
                <div>
                  <Label className="text-white font-semibold">Run it now</Label>
                  <div className="flex flex-col sm:flex-row gap-2 mt-2">
                    <Button onClick={() => launchIn('claude')} className="flex-1 bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white shadow-lg shadow-teal-500/20">
                      <Sparkles className="w-4 h-4 mr-2" />Open in Claude<ExternalLink className="w-3.5 h-3.5 ml-2 opacity-80" />
                    </Button>
                    <Button onClick={() => launchIn('chatgpt')} variant="outline" className="flex-1 border-slate-600 text-text-secondary hover:bg-white/5">
                      Open in ChatGPT<ExternalLink className="w-3.5 h-3.5 ml-2 opacity-70" />
                    </Button>
                    <Button onClick={() => launchIn('gemini')} variant="outline" className="flex-1 border-slate-600 text-text-secondary hover:bg-white/5">
                      Open in Gemini<ExternalLink className="w-3.5 h-3.5 ml-2 opacity-70" />
                    </Button>
                  </div>
                  <p className="text-xs text-text-muted mt-2">Opens a new chat with your agent prefilled — it's also copied to your clipboard, so if it didn't fit just paste (Ctrl/⌘+V).</p>
                </div>

                <LaunchInTools
                  getPrompt={async () => agentBlueprint?.agentBlueprint || ''}
                  label="Or open in your AI app"
                  gridClass="grid-cols-2 sm:grid-cols-4"
                />

                {/* Permanent install: the generated agent as a Claude Skill package */}
                {agentBlueprint?.id && (
                  <a href={`/api/agents/${agentBlueprint.id}/claude-skill?format=zip`} download className="block">
                    <Button variant="outline" className="w-full border-teal-500/30 text-teal-300 hover:bg-teal-500/10">
                      Download as Claude Skill (.zip) — upload once in Claude Settings, use forever
                    </Button>
                  </a>
                )}

                {/* Compact recap — goal and skills at a glance */}
                <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700/50 space-y-3">
                  <div>
                    <Label className="text-white font-semibold">Agent Goal</Label>
                    <p className="text-text-secondary mt-1">{agentBlueprint.goal}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-text-muted text-sm">Skills ({agentBlueprint.skillIds.length}):</span>
                    {agentBlueprint.skills?.map((skill) => (
                      <Badge key={skill.id} className={getCategoryColor(skill.category)}>{skill.name}</Badge>
                    ))}
                  </div>
                </div>

                {/* Raw blueprint is reference material — folded by default */}
                <Disclosure title="See the full agent prompt (what powers your agent)">
                  <div className="flex justify-end">
                    <Button onClick={handleCopy} variant="outline" size="sm" className="border-slate-600 text-text-secondary hover:bg-teal-500/10">
                      {copied ? <><CheckCircle2 className="w-4 h-4 mr-2" />Copied!</> : <><Copy className="w-4 h-4 mr-2" />Copy</>}
                    </Button>
                  </div>
                  <div className="bg-slate-950 rounded-lg p-4 border border-slate-700/50 max-h-[400px] overflow-y-auto">
                    <pre className="text-text-secondary whitespace-pre-wrap font-mono text-sm">{agentBlueprint.agentBlueprint}</pre>
                  </div>
                </Disclosure>

                {/* Done-for-You — captures interest until Stripe is set up */}
                <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-500/20 rounded-xl p-5">
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                      <Sparkles className="w-5 h-5 text-amber-400" />
                    </div>
                    <div className="flex-1">
                      <h4 className="text-white font-semibold mb-1">Want us to set this up for you?</h4>
                      <p className="text-text-muted text-sm mb-3">We'll configure and test this exact agent for your specific workflow — you get a ready-to-use, fully customised setup. Pick a tier below; <strong className="text-amber-300">one-time payment</strong>, no subscription.</p>
                      {dfyRequested ? (
                        <div className="flex items-center gap-2 text-emerald-300 text-sm bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3">
                          <CheckCircle2 className="w-4 h-4" />
                          Application received. We'll email you within 24 hours to confirm scope and send a Stripe link.
                        </div>
                      ) : (
                        <form onSubmit={requestDfy} className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {DFY_TIERS.map((t) => {
                              const active = dfyTier === t.id
                              return (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => setDfyTier(t.id)}
                                  className={`text-left rounded-lg border p-3 transition-all ${
                                    active
                                      ? 'bg-amber-500/10 border-amber-500/60 ring-1 ring-amber-500/40'
                                      : 'bg-slate-800/40 border-slate-700/60 hover:border-slate-500'
                                  }`}
                                >
                                  <div className="flex items-baseline justify-between mb-1">
                                    <span className="text-white font-semibold text-sm">{t.label}</span>
                                    <span className="text-amber-300 font-bold text-sm">{t.price}</span>
                                  </div>
                                  <p className="text-xs text-text-muted leading-snug">{t.desc}</p>
                                </button>
                              )
                            })}
                          </div>
                          <input
                            type="text"
                            value={dfyName}
                            onChange={(e) => setDfyName(e.target.value)}
                            placeholder="your name"
                            className="w-full bg-slate-800/50 border border-slate-700 rounded-md px-3 py-2 text-sm text-white outline-none focus:border-amber-500/50"
                          />
                          <input
                            type="email"
                            value={dfyEmail}
                            onChange={(e) => setDfyEmail(e.target.value)}
                            required
                            placeholder="your email"
                            className="w-full bg-slate-800/50 border border-slate-700 rounded-md px-3 py-2 text-sm text-white outline-none focus:border-amber-500/50"
                          />
                          <input
                            type="text"
                            value={dfyTime}
                            onChange={(e) => setDfyTime(e.target.value)}
                            placeholder="preferred contact time (e.g. weekdays 9–11am PT)"
                            className="w-full bg-slate-800/50 border border-slate-700 rounded-md px-3 py-2 text-sm text-white outline-none focus:border-amber-500/50"
                          />
                          <Button type="submit" className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-lg shadow-amber-500/20" size="sm">
                            Request Done-for-You — {DFY_TIERS.find((t) => t.id === dfyTier)?.price}
                          </Button>
                        </form>
                      )}
                      <p className="text-xs text-text-muted mt-2">No payment yet — we confirm scope first, then send a one-time Stripe checkout link.</p>
                    </div>
                  </div>
                </div>

                {agentBlueprint?.isPublic ? (
                  <div className="bg-teal-500/10 border border-teal-500/30 rounded-lg p-4">
                    <div className="flex items-center gap-2 text-teal-300 font-semibold mb-2">🎉 Live in the community!</div>
                    <p className="text-text-secondary text-sm mb-3">Anyone can now view and remix your agent. Share the link:</p>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/a/${agentBlueprint.id}`}>
                        <Button className="bg-gradient-to-r from-teal-500 to-cyan-500 text-white" size="sm">View public page →</Button>
                      </Link>
                      <Button
                        onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/a/${agentBlueprint.id}`); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
                        variant="outline" size="sm" className="border-teal-500/30 text-teal-300 hover:bg-teal-500/10"
                      >
                        {copied ? 'Link copied!' : 'Copy share link'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-800/40 border border-slate-700/50 rounded-lg p-3 flex items-center gap-2 text-sm text-text-secondary">
                    <CheckCircle2 className="w-4 h-4 text-teal-400" />
                    Saved to <Link href="/my-agents" className="text-teal-300 underline hover:text-teal-200">My Agents</Link> — come back anytime, no login needed.
                  </div>
                )}
                <div className="flex gap-3">
                  <Button
                    onClick={() => { setStep(1); setGoal(''); setSelectedSkillIds([]); setAgentBlueprint(null) }}
                    variant="outline"
                    className="flex-1 border-slate-600 text-text-secondary hover:bg-white/5"
                  >
                    Build Another Agent
                  </Button>
                  <Link href="/my-agents" className="flex-1">
                    <Button className="w-full bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white">
                      View My Agents
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </div>
  )
}

export default function BuilderPage() {
  return (
    // The fallback is what crawlers and slow phones get in the HTML, so it says
    // what the page is. It used to be null: an indexable page with no words on it.
    <Suspense fallback={
      <div className="container mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-4xl font-bold text-white">Build an AI agent, no code</h1>
        <p className="mt-4 text-text-secondary">
          Describe the job in plain words. The builder suggests open-source skills from the catalog, you choose which
          ones to use, and it writes one blueprint that you paste into Claude, ChatGPT or Gemini. It is free.
        </p>
        <p className="mt-4 text-text-secondary">
          Not sure where to start? <Link href="/packs">Starter packs</Link> open here with the skills already chosen, and{' '}
          <Link href="/templates">workflow templates</Link> run on their own in n8n.
        </p>
      </div>
    }>
      <BuilderPageInner />
    </Suspense>
  )
}
