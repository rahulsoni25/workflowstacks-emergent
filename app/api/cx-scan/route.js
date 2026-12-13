import { rateLimit } from '@/lib/rate-limit'
import { cleanHost } from '@/lib/site-grader/crawl'
import { freeScan } from '@/lib/cx-scan/service'

export const runtime = 'nodejs'
export const maxDuration = 60
// The scan fetches other sites; none of it belongs in Next's data cache.
export const dynamic = 'force-dynamic'
export const fetchCache = 'default-no-store'

// POST { url, email } runs a person's one free Customer Experience Scan, or
// returns the result already stored for them.
export async function POST(request) {
  const rl = rateLimit(request, 5, 60_000)
  if (rl) return rl
  const body = await request.json().catch(() => ({}))
  const host = cleanHost(body.url)
  if (!host) return Response.json({ error: 'Enter a website address, like example.com' }, { status: 400 })
  const out = await freeScan(host, body.email, request)
  if (out.error) return Response.json({ error: out.error, used: out.used || null }, { status: out.status })
  return Response.json({ ...out.view, stored: out.stored })
}
