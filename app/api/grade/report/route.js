import { getStripe } from '@/lib/stripe'
import { getDb } from '@/lib/mongo'
import { rateLimit } from '@/lib/rate-limit'
import { gradeHost, fullView, benchmarkFor, aiCheckFor } from '@/lib/site-grader/service'

export const runtime = 'nodejs'
export const maxDuration = 60
export const dynamic = 'force-dynamic'
export const fetchCache = 'default-no-store'

// GET ?session_id= returns the full report for a paid Checkout session.
// The session is checked with Stripe the first time and remembered after, so
// the buyer's link keeps working.
export async function GET(request) {
  const rl = rateLimit(request, 15, 60_000)
  if (rl) return rl
  const sessionId = new URL(request.url).searchParams.get('session_id') || ''
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) return Response.json({ error: 'Invalid session id' }, { status: 400 })

  const db = await getDb()
  let purchase = await db.collection('grade_purchases').findOne({ sessionId })
  if (!purchase) {
    const stripe = getStripe()
    if (!stripe) return Response.json({ error: 'Stripe not configured' }, { status: 500 })
    let session
    try { session = await stripe.checkout.sessions.retrieve(sessionId) } catch { return Response.json({ error: 'Session not found' }, { status: 404 }) }
    if (session.payment_status !== 'paid') return Response.json({ error: 'Payment not completed' }, { status: 402 })
    if (session.metadata?.type !== 'grade_report' || !session.metadata?.host) return Response.json({ error: 'Not a report purchase' }, { status: 400 })
    purchase = { sessionId, host: session.metadata.host, email: session.customer_details?.email || null, amount: session.amount_total || 0, created_at: new Date() }
    await db.collection('grade_purchases').updateOne({ sessionId }, { $setOnInsert: purchase }, { upsert: true })
  }

  const out = await gradeHost(purchase.host, null)
  if (out.error) return Response.json({ error: out.error }, { status: out.status })
  // A buyer gets the AI test without asking for it; if it fails the report still loads.
  if (!out.doc.ai) { const t = await aiCheckFor(out.doc); if (t.ai) out.doc.ai = t.ai }
  return Response.json({ ...fullView(out.doc), benchmark: await benchmarkFor(out.doc.result.combined) })
}
