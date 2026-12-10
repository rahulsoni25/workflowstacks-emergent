import { rateLimit } from '@/lib/rate-limit'
import { getDb } from '@/lib/mongo'
import { cleanHost } from '@/lib/site-grader/crawl'
import { gradeHost, getCached, freeView, benchmarkFor } from '@/lib/site-grader/service'

export const runtime = 'nodejs'
export const maxDuration = 60
// The crawl fetches other sites; none of it belongs in Next's data cache.
export const dynamic = 'force-dynamic'
export const fetchCache = 'default-no-store'

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i

// GET ?host= returns a grade only if one is already cached. It never crawls,
// so a link to /grade?url=... is safe for crawlers and email scanners to open.
export async function GET(request) {
  const rl = rateLimit(request, 30, 60_000)
  if (rl) return rl
  const host = cleanHost(new URL(request.url).searchParams.get('host'))
  if (!host) return Response.json({ error: 'Enter a website address, like example.com' }, { status: 400 })
  const doc = await getCached(host)
  if (!doc) return Response.json({ cached: false }, { status: 404 })
  return Response.json({ ...freeView(doc, { withFixes: false }), benchmark: await benchmarkFor(doc.result.combined) })
}

// POST { url, email? } grades the site (from cache when fresh). The scores are
// free; the first three fixes are returned once an email is given.
export async function POST(request) {
  const rl = rateLimit(request, 6, 60_000)
  if (rl) return rl
  const body = await request.json().catch(() => ({}))
  const host = cleanHost(body.url)
  if (!host) return Response.json({ error: 'Enter a website address, like example.com' }, { status: 400 })
  const email = typeof body.email === 'string' && EMAIL.test(body.email.trim()) ? body.email.trim().toLowerCase() : null
  if (body.email && !email) return Response.json({ error: 'That email address does not look right.' }, { status: 400 })

  if (body.compare && !email) return Response.json({ error: 'Enter your email to compare with a competitor.' }, { status: 400 })

  const out = await gradeHost(host, request)
  if (out.error) return Response.json({ error: out.error }, { status: out.status })

  // A competitor's site, graded for the side-by-side: scores only, and it
  // needs the email step first so it cannot be used to double the free crawls.
  if (body.compare) {
    return Response.json(freeView(out.doc, { withFixes: false }))
  }

  if (email) {
    const db = await getDb()
    await db.collection('grade_leads').updateOne(
      { email, host },
      { $set: { score: out.doc.result.combined, updated_at: new Date() }, $setOnInsert: { email, host, created_at: new Date() } },
      { upsert: true })
  }
  return Response.json({ ...freeView(out.doc, { withFixes: !!email }), benchmark: await benchmarkFor(out.doc.result.combined) })
}
