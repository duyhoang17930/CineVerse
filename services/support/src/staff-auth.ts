import { z } from 'zod'
import { HttpError } from '@cineverse/http'
import type { Request, Response } from 'express'
import type { SupportConfig } from './config.js'

export type StaffPermission = 'support.cases.read' | 'support.cases.manage' | 'support.cases.notes'

export async function requireSupportStaff(
  request: Request,
  response: Response,
  config: SupportConfig,
  permission: StaffPermission,
): Promise<string> {
  const actorId = z.string().uuid().safeParse(request.header('x-cineverse-staff-id'))
  if (!actorId.success) {
    throw new HttpError(401, 'STAFF_SESSION_REQUIRED', 'A verified staff session is required.')
  }
  if (!request.headers.cookie) {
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
      body: JSON.stringify({ userId: actorId.data, permission }),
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
  let result: unknown
  try {
    result = await upstream.json()
  } catch {
    throw new HttpError(
      503,
      'STAFF_AUTHORIZATION_INVALID',
      'Staff authorization is temporarily unavailable.',
    )
  }
  const authorized = z.object({ authorized: z.literal(true) }).safeParse(result)
  if (!authorized.success) {
    throw new HttpError(403, 'STAFF_FORBIDDEN', 'This staff account cannot perform this action.')
  }
  return actorId.data
}
