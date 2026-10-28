import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { Request, Response } from 'express'
import { parse, serialize } from 'cookie'
import { EncryptJWT, jwtDecrypt } from 'jose'
import { HttpError } from '@cineverse/http'
import type { Session } from '@supabase/supabase-js'
import type { IdentityConfig } from './config.js'

const sessionLifetimeSeconds = 12 * 60 * 60
const csrfLifetimeSeconds = sessionLifetimeSeconds
const csrfHeaderName = 'x-csrf-token'

export interface SealedSession {
  accessToken: string
  refreshToken: string
  accessExpiresAt: number
  sessionStartedAt: number
}

export async function setSessionCookie(
  response: Response,
  session: Session,
  config: IdentityConfig,
  sessionStartedAt = Math.floor(Date.now() / 1000),
): Promise<void> {
  const now = Math.floor(Date.now() / 1000)
  const expiresAt = sessionStartedAt + sessionLifetimeSeconds
  const maxAge = expiresAt - now
  if (maxAge <= 0) throw new HttpError(401, 'SESSION_EXPIRED', 'Please sign in again.')

  const accessExpiresAt = session.expires_at ?? now + session.expires_in
  const token = await new EncryptJWT({
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    accessExpiresAt,
    sessionStartedAt,
  })
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setIssuedAt(now)
    .setExpirationTime(expiresAt)
    .encrypt(config.sessionCookieKey)

  if (token.length > 3800) {
    throw new HttpError(500, 'SESSION_TOO_LARGE', 'The session could not be created.')
  }

  response.append(
    'Set-Cookie',
    serialize(config.sessionCookieName, token, {
      path: '/',
      httpOnly: true,
      secure: config.runtime.environment === 'production',
      sameSite: 'lax',
      maxAge,
    }),
  )
}

export async function readSession(
  request: Request,
  config: IdentityConfig,
): Promise<SealedSession | null> {
  const token = readCookie(request, config.sessionCookieName)
  if (!token) return null

  try {
    const { payload } = await jwtDecrypt(token, config.sessionCookieKey)
    if (
      typeof payload.accessToken !== 'string' ||
      typeof payload.refreshToken !== 'string' ||
      typeof payload.accessExpiresAt !== 'number' ||
      typeof payload.sessionStartedAt !== 'number'
    ) {
      return null
    }
    return {
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      accessExpiresAt: payload.accessExpiresAt,
      sessionStartedAt: payload.sessionStartedAt,
    }
  } catch {
    return null
  }
}

export function clearSessionCookie(response: Response, config: IdentityConfig): void {
  response.append(
    'Set-Cookie',
    serialize(config.sessionCookieName, '', {
      path: '/',
      httpOnly: true,
      secure: config.runtime.environment === 'production',
      sameSite: 'lax',
      maxAge: 0,
      expires: new Date(0),
    }),
  )
}

export function issueCsrfCookie(response: Response, config: IdentityConfig): string {
  const token = randomBytes(32).toString('base64url')
  response.append(
    'Set-Cookie',
    serialize(config.csrfCookieName, token, {
      path: '/',
      httpOnly: false,
      secure: config.runtime.environment === 'production',
      sameSite: 'lax',
      maxAge: csrfLifetimeSeconds,
    }),
  )
  response.setHeader('Cache-Control', 'no-store')
  return token
}

export function assertCsrf(request: Request, config: IdentityConfig): void {
  const origin = request.header('origin')
  const cookieToken = readCookie(request, config.csrfCookieName)
  const headerToken = request.header(csrfHeaderName)
  if (
    !origin ||
    !config.runtime.corsOrigins.includes(origin) ||
    !cookieToken ||
    !headerToken ||
    !constantTimeEqual(cookieToken, headerToken)
  ) {
    throw new HttpError(403, 'CSRF_INVALID', 'The request could not be verified.')
  }
}

function readCookie(request: Request, name: string): string | undefined {
  try {
    return parse(request.headers.cookie ?? '')[name]
  } catch {
    return undefined
  }
}

function constantTimeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}
