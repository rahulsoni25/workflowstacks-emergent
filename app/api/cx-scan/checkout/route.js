import { getStripe, SITE_URL } from '@/lib/stripe'
import { rateLimit } from '@/lib/rate-limit'
import { cleanHost } from '@/lib/site-grader/crawl'
import { crawlForCx, assess } from '@/lib/cx-scan/scan'
import { CX, emailKey } from '@/lib/cx-scan/service'
import { FULL, createJob } from '@/lib/cx-scan/jobs'

export const runtime = 'nodejs'
export const maxDuration = 60
export const dynamic = 'force-dynamic'
export const fetchCache = 'default-no-store'

// POST { url, email } starts a one-time Stripe Checkout for one full scan.
// The site is read first: a site that cannot be scanned is refused before any
// payment, and what was read becomes the report's fix list.
export async function POST(request) {
  const rl = rateLimit(request, 4, 60_000)
  if (rl) return rl
  if (!FULL.open()) return Response.json({ error: 'Full scans are not open yet.' }, { status: 503 })
  const stripe = getStripe()
  if (!stripe) return Response.json({ error: 'Checkout is not available right now.' }, { status: 500 })
  const body = await request.json().catch(() => ({}))
  const host = cleanHost(body.url)
  if (!host) return Response.json({ error: 'Enter a website address, like example.com' }, { status: 400 })
  if (!emailKey(body.email)) return Response.json({ error: 'Enter a valid email address.' }, { status: 400 })
  const email = String(body.email).trim().toLowerCase()

  let site
  try { site = await crawlForCx(host, { budgetMs: 30000 }) } catch (e) {
    return Response.json({ error: e.userFacing ? e.message + ' Nothing was charged.' : 'Could not read that site, so it cannot be scanned. Nothing was charged.' }, { status: 422 })
  }
  const job = await createJob({ host, liveHost: site.host, email, scan: assess(site) })
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'usd',
          product_data: { name: `Customer Experience Scan: ${host}`, description: 'Every fix found on the site, plus an AI mystery shopper visit with a scorecard and screenshots.' },
          unit_amount: Math.round(CX.priceUsd * 100),
        },
        quantity: 1,
      }],
      customer_email: email,
      success_url: `${SITE_URL}/cx-scan/report/${job.id}?t=${job.token}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SITE_URL}/cx-scan`,
      metadata: { type: 'cx_scan', jobId: job.id, host },
    })
    return Response.json({ url: session.url })
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}
