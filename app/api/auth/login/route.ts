import { prisma } from '@/lib/db'
import { verifyPassword } from '@/lib/password'
import {
  createSessionToken,
  isSameOrigin,
  isSecureRequest,
  sessionCookie,
} from '@/lib/session'
import { loginSchema } from '@/lib/validation'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return Response.json({ error: '非法请求来源。' }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: '请求格式不正确。' }, { status: 400 })
  }

  const parsed = loginSchema.safeParse(body)
  if (!parsed.success) {
    // Same message as a wrong password: never reveal which field is off.
    return Response.json({ error: '邮箱或密码不正确' }, { status: 401 })
  }

  const { email, password } = parsed.data

  try {
    const user = await prisma.user.findUnique({ where: { email } })
    // verifyPassword still burns a full Argon2 derivation for unknown emails.
    const passwordOk = await verifyPassword(user?.passwordHash ?? null, password)
    if (!user || !passwordOk) {
      return Response.json({ error: '邮箱或密码不正确' }, { status: 401 })
    }

    const token = await createSessionToken({ userId: user.id, email: user.email })
    const headers = new Headers({
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    })
    headers.append('Set-Cookie', sessionCookie(token, isSecureRequest(request)))

    return new Response(JSON.stringify({ ok: true, email: user.email }), {
      status: 200,
      headers,
    })
  } catch (error) {
    console.error('[login] failed:', error)
    return Response.json({ error: '登录失败，请稍后再试。' }, { status: 500 })
  }
}
