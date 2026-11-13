import { timingSafeEqual } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { HttpError } from '@cineverse/http'
import { z } from 'zod'
import type { CinemaConfig } from './config.js'

export function requireCinemaServiceToken(expectedToken: string) {
  const expected = Buffer.from(expectedToken)
  return (request: Request, _response: Response, next: NextFunction) => {
    const supplied = request.header('x-cineverse-service-token')
    const actual = supplied ? Buffer.from(supplied) : Buffer.alloc(0)
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      next(new HttpError(401, 'SERVICE_AUTH_REQUIRED', 'Service authentication is required.'))
      return
    }
    next()
  }
}

export type CinemaStaffPermission =
  | 'cinema.venues.read'
  | 'cinema.venues.manage'
  | 'cinema.layouts.manage'
  | 'cinema.sessions.read'
  | 'cinema.sessions.manage'
  | 'cinema.pricing.read'
  | 'cinema.pricing.manage'
  | 'cinema.pricing.publish'

export async function requireCinemaStaff(
  request: Request,
  response: Response,
  config: CinemaConfig,
  permission: CinemaStaffPermission,
): Promise<string> {
  const staffId = z.string().uuid().safeParse(request.header('x-cineverse-staff-id'))
  if (!staffId.success || !request.headers.cookie) {
    throw new HttpError(401, 'STAFF_SESSION_REQUIRED', 'A verified staff session is required.')
  }

  let upstream: globalThis.Response
  try {
    upstream = await fetch(`${config.identityServiceUrl}/internal/v1/identity/staff/authorize`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-CineVerse-Service-Token': config.identityStaffServiceToken,
        Cookie: request.headers.cookie,
      },
      body: JSON.stringify({ userId: staffId.data, permission }),
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(2_000),
    })
  } catch {
    throw new HttpError(
      503,
      'STAFF_AUTHORIZATION_UNAVAILABLE',
      'Staff authorization is temporarily unavailable.',
    )
  }
  for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
  if (upstream.status === 403) {
    throw new HttpError(403, 'STAFF_FORBIDDEN', 'This staff account cannot perform this action.')
  }
  if (upstream.status === 401) {
    throw new HttpError(401, 'STAFF_SESSION_INVALID', 'A verified staff session is required.')
  }
  if (!upstream.ok) {
    throw new HttpError(
      503,
      'STAFF_AUTHORIZATION_UNAVAILABLE',
      'Staff authorization is temporarily unavailable.',
    )
  }

  let payload: unknown
  try {
    payload = await upstream.json()
  } catch {
    throw new HttpError(
      503,
      'STAFF_AUTHORIZATION_INVALID',
      'Staff authorization is temporarily unavailable.',
    )
  }
  if (
    !z
      .object({ authorized: z.literal(true) })
      .strict()
      .safeParse(payload).success
  ) {
    throw new HttpError(403, 'STAFF_FORBIDDEN', 'This staff account cannot perform this action.')
  }
  return staffId.data
}
