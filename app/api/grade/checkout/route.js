import { getStripe, SITE_URL } from '@/lib/stripe'
import { rateLimit } from '@/lib/rate-limit'
import { cleanHost } from '@/lib/site-grader/crawl'
import { getCached, GRADER } from '@/lib/site-grader/service'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Starts a one-time Stripe Checkout for the full report on one site.
export async function POST(request) {
  const rl = rateLimit(request, 10, 60_000)
  if (rl) return rl
  const stripe = getStripe()
  if (!stripe) return Response.json({ error: 'Checkout is not available right now.' }, { status: 500 })
  const body = await request.json().catch(() => ({}))
  const host = cleanHost(body.host)
  if (!host) return Response.json({ error: 'Grade a site first.' }, { status: 400 })
  if (!(await getCached(host))) return Response.json({ error: 'Grade the site first, then buy its report.' }, { status: 400 })
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: { name: `Full site report: ${host}`, description: 'Every SEO, AEO and GEO check with the evidence found and the fix for each.' },
          unit_amount: Math.round(GRADER.priceUsd * 100),
        },
        quantity: 1,
      }],
      customer_creation: 'always',
      success_url: `${SITE_URL}/grade?url=${encodeURIComponent(host)}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SITE_URL}/grade?url=${encodeURIComponent(host)}`,
      metadata: { type: 'grade_report', host },
    })
    return Response.json({ url: session.url })
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}
