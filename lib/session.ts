import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'

/**
 * Self-contained credentials session.
 *
 * No Auth.js: a login issues an HS256 JWT stored in an HttpOnly cookie. The
 * token carries only the user id and email; the server verifies the signature
 * on every request. Works unchanged on Node.js and Cloudflare Workers (jose
 * uses WebCrypto).
 */

export const SESSION_COOKIE = 'sakura_session'
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30

const ISSUER = 'sakura-chat'
const AUDIENCE = 'sakura-chat'
const MIN_SECRET_LENGTH = 32

export type SessionUser = {
  userId: string
  email: string
}

function sessionSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim()
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error('AUTH_SECRET is missing or shorter than 32 characters')
  }
  return new TextEncoder().encode(secret)
}

export async function createSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({ email: user.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(sessionSecret())
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, sessionSecret(), {
      issuer: ISSUER,
      audience: AUDIENCE,
    })
    if (!payload.sub || typeof payload.email !== 'string') return null
    return { userId: payload.sub, email: payload.email }
  } catch {
    return null
  }
}

// ---------------------------------------------------------------- cookies

function serializeCookie(name: string, value: string, maxAge: number, secure: boolean): string {
  return [
    `${name}=${value}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
    'SameSite=Lax',
    ...(secure ? ['Secure'] : []),
  ].join('; ')
}

export function sessionCookie(token: string, secure: boolean): string {
  return serializeCookie(SESSION_COOKIE, token, SESSION_MAX_AGE_SECONDS, secure)
}

export function clearSessionCookie(secure: boolean): string {
  return serializeCookie(SESSION_COOKIE, '', 0, secure)
}

export function isSecureRequest(request: Request): boolean {
  const forwarded = request.headers.get('x-forwarded-proto')
  if (forwarded) return forwarded.split(',')[0].trim() === 'https'
  try {
    return new URL(request.url).protocol === 'https:'
  } catch {
    return false
  }
}

function parseCookieHeader(header: string | null): Record<string, string> {
  const cookiesByName: Record<string, string> = {}
  if (!header) return cookiesByName
  for (const part of header.split(';')) {
    const index = part.indexOf('=')
    if (index === -1) continue
    const name = part.slice(0, index).trim()
    const value = part.slice(index + 1).trim()
    if (!name) continue
    try {
      cookiesByName[name] = decodeURIComponent(value)
    } catch {
      cookiesByName[name] = value
    }
  }
  return cookiesByName
}

/** For route handlers that already hold the Request object. */
export async function getSessionFromRequest(request: Request): Promise<SessionUser | null> {
  const token = parseCookieHeader(request.headers.get('cookie'))[SESSION_COOKIE]
  return token ? verifySessionToken(token) : null
}

/** For Server Components, layouts and Server Actions. */
export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  return token ? verifySessionToken(token) : null
}

/**
 * Rejects cross-site form posts. SameSite=Lax already blocks cross-site
 * cookie-bearing requests; this is defence in depth for the credentialed
 * POST endpoints themselves.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true // non-browser clients
  const host = request.headers.get('host')
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}
