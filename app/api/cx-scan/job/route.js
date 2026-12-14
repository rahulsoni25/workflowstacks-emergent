import { getStripe } from '@/lib/stripe'
import { rateLimit } from '@/lib/rate-limit'
import { getJob, markPaid, buyerView } from '@/lib/cx-scan/jobs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const fetchCache = 'default-no-store'

// GET ?id=&t=[&session_id=] returns a buyer's job. On the buyer's return from
// Stripe the session id is checked once and the job is queued.
export async function GET(request) {
  const rl = rateLimit(request, 40, 60_000)
  if (rl) return rl
  const q = new URL(request.url).searchParams
  let job = await getJob(q.get('id'), q.get('t'))
  if (!job) return Response.json({ error: 'Report not found. Check the link in your email.' }, { status: 404 })
  const sessionId = q.get('session_id') || ''
  if (job.status === 'awaiting_payment' && /^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
    const stripe = getStripe()
    if (stripe) {
      try {
        const session = await stripe.checkout.sessions.retrieve(sessionId)
        if (session.metadata?.jobId === job.id) job = (await markPaid(session)) || job
      } catch {}
    }
  }
  return Response.json(buyerView(job))
}
