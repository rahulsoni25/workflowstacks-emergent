import { rateLimit } from '@/lib/rate-limit'
import { getJob, getShot } from '@/lib/cx-scan/jobs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// GET ?id=&t=&n= returns one screenshot from a buyer's finished report.
export async function GET(request) {
  const rl = rateLimit(request, 120, 60_000)
  if (rl) return rl
  const q = new URL(request.url).searchParams
  const job = await getJob(q.get('id'), q.get('t'))
  const n = Number(q.get('n'))
  if (!job || job.status !== 'done' || !Number.isInteger(n)) return new Response('Not found', { status: 404 })
  const data = await getShot(job.id, n)
  if (!data) return new Response('Not found', { status: 404 })
  return new Response(data, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' } })
}
