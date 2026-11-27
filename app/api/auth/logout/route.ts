import { clearSessionCookie, isSameOrigin, isSecureRequest } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: '非法请求来源。' }, { status: 403 })
  }

  const headers = new Headers({
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  })
  headers.append('Set-Cookie', clearSessionCookie(isSecureRequest(request)))

  return new Response(JSON.stringify({ ok: true }), { status: 200, headers })
}
