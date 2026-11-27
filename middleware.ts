import { NextRequest, NextResponse } from 'next/server'

// Must stay `middleware.ts` (not `proxy.ts`): @opennextjs/cloudflare does not
// pick up the Next 16 `proxy.ts` filename, which would silently disable route
// protection on Cloudflare. Edge-compatible on purpose — no Prisma, no Argon2,
// no node:fs. This only checks that a session cookie is present; the protected
// layout verifies the JWT signature and loads the user via getSession().
const SESSION_COOKIE = 'sakura_session'

export default function middleware(request: NextRequest) {
  if (!request.cookies.get(SESSION_COOKIE)?.value) {
    return NextResponse.redirect(new URL('/login', request.url))
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/chat/:path*'],
}
