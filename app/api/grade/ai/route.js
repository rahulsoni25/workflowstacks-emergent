import { rateLimit } from '@/lib/rate-limit'
import { cleanHost } from '@/lib/site-grader/crawl'
import { getCached, aiCheckFor, aiView } from '@/lib/site-grader/service'

export const runtime = 'nodejs'
export const maxDuration = 60
// Calls an LLM; none of it belongs in Next's data cache.
export const dynamic = 'force-dynamic'
export const fetchCache = 'default-no-store'

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i

// POST { host, email } runs the AI recall test for a site that has already
// been graded: five buyer questions put to an AI model, and whether the brand
// is named in each answer. Cached per host.
export async function POST(request) {
  const rl = rateLimit(request, 4, 60_000)
  if (rl) return rl
  const body = await request.json().catch(() => ({}))
  const host = cleanHost(body.host)
  if (!host) return Response.json({ error: 'Grade a site first.' }, { status: 400 })
  if (typeof body.email !== 'string' || !EMAIL.test(body.email.trim())) return Response.json({ error: 'Enter your email to run the AI test.' }, { status: 400 })
  const doc = await getCached(host)
  if (!doc) return Response.json({ error: 'Grade the site first.' }, { status: 400 })
  const out = await aiCheckFor(doc)
  if (out.error) return Response.json({ error: out.error }, { status: out.status })
  return Response.json(aiView(out.ai, false))
}
