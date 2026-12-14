import { rateLimit } from '@/lib/rate-limit'
import { workerAllowed, claimJob, completeJob, failJob, addShot, queueSummary } from '@/lib/cx-scan/jobs'

export const runtime = 'nodejs'
export const maxDuration = 30
export const dynamic = 'force-dynamic'
export const fetchCache = 'default-no-store'

// The scan worker's only door. Every call carries the shared secret in
// x-cx-worker-secret; without CX_WORKER_SECRET set, every call is refused.
// POST { action: 'claim' | 'shot' | 'complete' | 'fail' | 'status', ... }
export async function POST(request) {
  const rl = rateLimit(request, 60, 60_000)
  if (rl) return rl
  if (!workerAllowed(request)) return Response.json({ error: 'Not allowed' }, { status: 401 })
  const body = await request.json().catch(() => ({}))
  if (body.action === 'claim') return Response.json({ job: await claimJob(body.worker) })
  if (body.action === 'status') return Response.json(await queueSummary())
  if (body.action === 'shot') { const out = await addShot(body.id, body); return Response.json(out, { status: out.error ? out.status : 200 }) }
  if (body.action === 'complete' || body.action === 'fail') {
    const out = body.action === 'complete' ? await completeJob(body.id, body) : await failJob(body.id, body.reason)
    return Response.json(out, { status: out.error ? out.status : 200 })
  }
  return Response.json({ error: 'Unknown action' }, { status: 400 })
}
