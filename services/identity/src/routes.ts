import { timingSafeEqual } from 'node:crypto'
import { Router, type Request, type Response } from 'express'
import {
  adminPermissionSchema,
  consentSchema,
  loginSchema,
  passwordUpdateSchema,
  profileUpdateSchema,
  recoverySchema,
  registerSchema,
  ticketEmailSchema,
  verifySchema,
} from '@cineverse/contracts'
import type { Pool } from '@cineverse/database'
import { HttpError, writeLog } from '@cineverse/http'
import { z } from 'zod'
import type { IdentityConfig } from './config.js'
import {
  authenticateUser,
  consumeAuthToken,
  createSession,
  readSessionUser,
  refreshSession as refreshStoredSession,
  registerUser,
  requestAuthToken,
  revokeOtherSessions,
  revokeSession,
  updatePassword,
  type IdentityUser,
} from './auth-store.js'
import { sendAuthEmail } from './auth-email.js'
import {
  assertCsrf,
  clearSessionCookie,
  readSession,
  setSessionCookie,
  type SealedSession,
} from './sessions.js'
import { captureStars, earnStars, readAvailableStars, releaseStars, reserveStars } from './stars.js'
import { sendTicketEmail } from './ticket-email.js'

type CurrentUser = IdentityUser

const staffPermissionRoles = {
  'support.cases.read': ['support_agent'],
  'support.cases.manage': ['support_agent'],
  'support.cases.notes': ['support_agent'],
  'support.cases.contact_reveal': [],
  'catalog.content.read': ['content_editor'],
  'catalog.content.edit': ['content_editor'],
  'catalog.content.review': [],
  'catalog.content.publish': [],
  'catalog.content.archive': [],
  'catalog.media.upload': ['content_editor'],
  'catalog.media.rights': [],
  'cinema.venues.read': ['venue_operator'],
  'cinema.venues.manage': ['venue_operator'],
  'cinema.layouts.manage': [],
  'cinema.sessions.read': ['venue_operator'],
  'cinema.sessions.manage': [],
  'cinema.pricing.read': ['finance_operator'],
  'cinema.pricing.manage': ['finance_operator'],
  'cinema.pricing.publish': [],
  'booking.inventory.manage': ['venue_operator'],
  'booking.offers.read': ['finance_operator'],
  'booking.offers.manage': ['finance_operator'],
  'booking.offers.publish': [],
  'booking.orders.cancel': [],
  'retail.catalog.read': [],
  'retail.products.edit': [],
  'retail.products.publish': [],
  'retail.inventory.adjust': [],
  'retail.orders.fulfill': [],
  'payments.reconciliation.read': [],
} as const
type StaffPermission = keyof typeof staffPermissionRoles
const staffPermissions = Object.keys(staffPermissionRoles) as StaffPermission[]
// Keep platform_admin's allow-list explicit. Catalog, Cinema, Booking offer, and Retail
// management are owner-approved for this role. Contact reveal, order cancellation, and
// fulfillment remain denied until their privacy and payment policies are ready.
const platformAdminPermissions: readonly StaffPermission[] = [
  'support.cases.read',
  'support.cases.manage',
  'support.cases.notes',
  'catalog.content.read',
  'catalog.content.edit',
  'catalog.content.review',
  'catalog.content.publish',
  'catalog.content.archive',
  'catalog.media.upload',
  'catalog.media.rights',
  'cinema.venues.read',
  'cinema.venues.manage',
  'cinema.layouts.manage',
  'cinema.sessions.read',
  'cinema.sessions.manage',
  'cinema.pricing.read',
  'cinema.pricing.manage',
  'cinema.pricing.publish',
  'booking.inventory.manage',
  'booking.offers.read',
  'booking.offers.manage',
  'booking.offers.publish',
  'retail.catalog.read',
  'retail.products.edit',
  'retail.products.publish',
  'retail.inventory.adjust',
  'payments.reconciliation.read',
]

export function registerIdentityRoutes(router: Router, config: IdentityConfig, pool: Pool): void {
  router.use('/internal/identity', (request, response, next) => {
    response.setHeader('Cache-Control', 'no-store')
    const supplied = request.header('x-cineverse-service-token')
    if (!supplied || !constantTimeEqual(supplied, config.internalServiceToken)) {
      next(new HttpError(401, 'SERVICE_AUTH_REQUIRED', 'The request could not be authenticated.'))
      return
    }
    next()
  })

  router.use('/internal/identity', (request, _response, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
      try {
        assertCsrf(request, config)
      } catch (error) {
        next(error)
        return
      }
    }
    next()
  })

  router.use(
    ['/internal/v1/identity/stars', '/internal/v1/identity/ticket-emails'],
    (request, response, next) => {
      response.setHeader('Cache-Control', 'no-store')
      const supplied = request.header('x-cineverse-service-token')
      if (!supplied || !constantTimeEqual(supplied, config.starsServiceToken)) {
        next(new HttpError(401, 'SERVICE_AUTH_REQUIRED', 'The request could not be authenticated.'))
        return
      }
      next()
    },
  )

  router.use('/internal/v1/identity/staff', (request, response, next) => {
    response.setHeader('Cache-Control', 'no-store')
    const supplied = request.header('x-cineverse-service-token')
    if (!supplied || !constantTimeEqual(supplied, config.staffServiceToken)) {
      next(new HttpError(401, 'SERVICE_AUTH_REQUIRED', 'The request could not be authenticated.'))
      return
    }
    next()
  })

  router.get('/internal/v1/identity/staff/permissions', async (request, response) => {
    const actor = await requireCurrentUser(request, response, config, pool)
    const result = await pool.query<{ role_name: string }>(
      'select role_name from identity.user_roles where user_id = $1',
      [actor.id],
    )
    const roles = new Set(result.rows.map((row) => row.role_name))
    const permissions = staffPermissions.filter((permission) =>
      hasStaffPermission(roles, permission),
    )
    response.setHeader('Cache-Control', 'no-store')
    response.json({ staff: { displayName: actor.displayName }, permissions })
  })

  router.post('/internal/v1/identity/staff/authorize', async (request, response) => {
    const input = parseBody(
      z
        .object({
          userId: z.string().uuid(),
          permission: adminPermissionSchema,
        })
        .strict(),
      request.body,
    )
    const actor = await requireCurrentUser(request, response, config, pool)
    if (actor.id !== input.userId) {
      throw new HttpError(403, 'STAFF_FORBIDDEN', 'This staff account cannot perform this action.')
    }
    const permission = input.permission as StaffPermission
    const roles = staffPermissionRoles[permission]
    const result = await pool.query<{ authorized: boolean }>(
      'select exists (select 1 from identity.user_roles ' +
        'where user_id = $1 and role_name = any($2::text[])) as authorized',
      [
        input.userId,
        [...roles, ...(platformAdminPermissions.includes(permission) ? ['platform_admin'] : [])],
      ],
    )
    if (!result.rows[0]?.authorized) {
      throw new HttpError(403, 'STAFF_FORBIDDEN', 'This staff account cannot perform this action.')
    }
    response.json({ authorized: true })
  })

  router.get('/internal/v1/identity/stars/:userId', async (request, response) => {
    const userId = parseBody(z.string().uuid(), request.params.userId)
    const availableStars = await readAvailableStars(pool, userId)
    response.json({ data: { userId, availableStars } })
  })

  router.post('/internal/v1/identity/stars/reservations', async (request, response) => {
    const input = parseBody(
      z
        .object({
          userId: z.string().uuid(),
          orderId: z.string().uuid(),
          points: z.number().int().min(1).max(1_000_000),
        })
        .strict(),
      request.body,
    )
    const idempotencyKey = starsIdempotencyKey(request)
    const reservation = await reserveStars(pool, { ...input, idempotencyKey })
    response.status(reservation.replay ? 200 : 201).json({ data: reservation })
  })

  router.post('/internal/v1/identity/stars/earnings', async (request, response) => {
    const input = parseBody(
      z
        .object({
          userId: z.string().uuid(),
          orderId: z.string().uuid(),
          points: z.number().int().min(1).max(1_000_000),
        })
        .strict(),
      request.body,
    )
    const earning = await earnStars(pool, input)
    response.status(earning.replay ? 200 : 201).json({ data: earning })
  })

  router.post('/internal/v1/identity/ticket-emails', async (request, response) => {
    const sent = await sendTicketEmail(pool, config, parseBody(ticketEmailSchema, request.body))
    response.json({ data: { sent } })
  })

  router.post(
    '/internal/v1/identity/stars/reservations/:orderId/capture',
    async (request, response) => {
      const orderId = parseBody(z.string().uuid(), request.params.orderId)
      const input = parseBody(z.object({ userId: z.string().uuid() }).strict(), request.body)
      const reservation = await captureStars(pool, {
        userId: input.userId,
        orderId,
        idempotencyKey: starsIdempotencyKey(request),
      })
      response.status(200).json({ data: reservation })
    },
  )

  router.post(
    '/internal/v1/identity/stars/reservations/:orderId/release',
    async (request, response) => {
      const orderId = parseBody(z.string().uuid(), request.params.orderId)
      const input = parseBody(z.object({ userId: z.string().uuid() }).strict(), request.body)
      const reservation = await releaseStars(pool, {
        userId: input.userId,
        orderId,
        idempotencyKey: starsIdempotencyKey(request),
      })
      response.status(200).json({ data: reservation })
    },
  )

  router.post('/internal/identity/register', async (request, response) => {
    const input = parseBody(registerSchema, request.body)
    const result = await registerUser(pool, input, config.emailConfirmationRequired)
    if (result.token) {
      await sendAuthEmail(config, result.user.email, 'signup', result.token)
      response.status(202).json({ status: 'confirmation_required' })
      return
    }
    const session = await createSession(pool, result.user.id)
    await setSessionCookie(response, session.sessionId, config, session.sessionStartedAt)
    response.status(201).json({ user: session.user })
  })

  router.post('/internal/identity/login', async (request, response) => {
    const input = parseBody(loginSchema, request.body)
    const user = await authenticateUser(pool, input.email, input.password)
    const session = await createSession(pool, user.id)
    await setSessionCookie(response, session.sessionId, config, session.sessionStartedAt)
    response.json({ user: session.user })
  })

  router.post('/internal/identity/logout', async (request, response) => {
    const session = await readSession(request, config)
    clearSessionCookie(response, config)
    if (session) await revokeSession(pool, session.sessionId)
    response.status(204).end()
  })

  router.post('/internal/identity/refresh', async (request, response) => {
    const session = await requireSealedSession(request, response, config)
    const refreshed = await refreshStoredSession(pool, session.sessionId)
    if (!refreshed) {
      clearSessionCookie(response, config)
      throw new HttpError(401, 'SESSION_EXPIRED', 'Please sign in again.')
    }
    await setSessionCookie(response, refreshed.sessionId, config, refreshed.sessionStartedAt)
    response.json({ user: refreshed.user })
  })

  router.post('/internal/identity/recovery', async (request, response) => {
    const input = parseBody(recoverySchema, request.body)
    const token = await requestAuthToken(pool, input.email, 'recovery')
    if (token) {
      try {
        await sendAuthEmail(config, token.email, 'recovery', token.token)
      } catch {
        writeLog({
          level: 'warn',
          event: 'auth.recovery_delivery_failed',
          service: 'identity',
          requestId: String(response.locals.requestId ?? ''),
        })
      }
    }
    response.status(202).json({ status: 'if_account_exists_email_sent' })
  })

  router.post('/internal/identity/verify', async (request, response) => {
    const input = parseBody(verifySchema, request.body)
    const session = await consumeAuthToken(pool, input.tokenHash, input.type)
    await setSessionCookie(response, session.sessionId, config, session.sessionStartedAt)
    response.json({ user: session.user })
  })

  router.post('/internal/identity/password', async (request, response) => {
    const input = parseBody(passwordUpdateSchema, request.body)
    const current = await requireCurrentSession(request, response, config, pool)
    await updatePassword(pool, current.user.id, input.password)
    await revokeOtherSessions(pool, current.user.id, current.session.sessionId)
    response.status(204).end()
  })

  router.get('/internal/identity/session', async (request, response) => {
    try {
      const user = await requireCurrentUser(request, response, config, pool)
      response.json({ user })
    } catch (error) {
      if (error instanceof HttpError && error.status === 401) {
        clearSessionCookie(response, config)
        response.json({ user: null })
        return
      }
      throw error
    }
  })

  router.get('/internal/identity/profile', async (request, response) => {
    const user = await requireCurrentUser(request, response, config, pool)
    response.json({ profile: { id: user.id, displayName: user.displayName } })
  })

  router.patch('/internal/identity/profile', async (request, response) => {
    const input = parseBody(profileUpdateSchema, request.body)
    const currentUser = await requireCurrentUser(request, response, config, pool)
    const result = await pool.query<{ id: string; display_name: string | null }>(
      `update identity.profiles
       set display_name = $2, updated_at = now()
       where id = $1
       returning id, display_name`,
      [currentUser.id, input.displayName],
    )
    const profile = result.rows[0]
    if (!profile) throw new HttpError(404, 'PROFILE_NOT_FOUND', 'The profile was not found.')
    response.json({ profile: { id: profile.id, displayName: profile.display_name } })
  })

  router.get('/internal/identity/membership', async (request, response) => {
    const user = await requireCurrentUser(request, response, config, pool)
    const result = await pool.query<{ status: string; stars_balance: string }>(
      `select m.status,
              coalesce((select sum(points_delta) from identity.stars_ledger where user_id = m.user_id), 0)::text as stars_balance
       from identity.membership_accounts m
       where m.user_id = $1`,
      [user.id],
    )
    const membership = result.rows[0]
    if (!membership)
      throw new HttpError(404, 'MEMBERSHIP_NOT_FOUND', 'The membership was not found.')
    response.json({
      membership: { status: membership.status, starsBalance: membership.stars_balance },
    })
  })

  router.get('/internal/identity/consents', async (request, response) => {
    const user = await requireCurrentUser(request, response, config, pool)
    const result = await pool.query<{
      purpose: string
      policy_version: string
      accepted: boolean
      decided_at: Date
    }>(
      `select purpose, policy_version, accepted, decided_at
       from identity.consent_events
       where user_id = $1
       order by decided_at desc`,
      [user.id],
    )
    response.json({
      consents: result.rows.map((row) => ({
        purpose: row.purpose,
        policyVersion: row.policy_version,
        accepted: row.accepted,
        decidedAt: row.decided_at.toISOString(),
      })),
    })
  })

  router.post('/internal/identity/consents', async (request, response) => {
    const input = parseBody(consentSchema, request.body)
    const key = z.string().uuid().safeParse(request.header('idempotency-key'))
    if (!key.success) {
      throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
    }

    const expectedVersion = config.consentPolicyVersions[input.purpose]
    if (!expectedVersion) {
      throw new HttpError(
        503,
        'CONSENT_POLICY_UNAVAILABLE',
        'The current policy is not configured.',
      )
    }
    if (input.policyVersion !== expectedVersion) {
      throw new HttpError(
        409,
        'CONSENT_POLICY_STALE',
        'Refresh the current policy before submitting.',
      )
    }

    const user = await requireCurrentUser(request, response, config, pool)
    const inserted = await pool.query<{
      id: string
      purpose: string
      policy_version: string
      accepted: boolean
      decided_at: Date
    }>(
      `insert into identity.consent_events
        (user_id, purpose, policy_version, accepted, idempotency_key)
       values ($1, $2, $3, $4, $5)
       on conflict (user_id, idempotency_key) do nothing
       returning id, purpose, policy_version, accepted, decided_at`,
      [user.id, input.purpose, input.policyVersion, input.accepted, key.data],
    )

    let consent = inserted.rows[0]
    if (!consent) {
      const existing = await pool.query<{
        id: string
        purpose: string
        policy_version: string
        accepted: boolean
        decided_at: Date
      }>(
        `select id, purpose, policy_version, accepted, decided_at
         from identity.consent_events
         where user_id = $1 and idempotency_key = $2`,
        [user.id, key.data],
      )
      consent = existing.rows[0]
      if (
        !consent ||
        consent.purpose !== input.purpose ||
        consent.policy_version !== input.policyVersion ||
        consent.accepted !== input.accepted
      ) {
        throw new HttpError(
          409,
          'IDEMPOTENCY_KEY_REUSED',
          'Use a new key for a different consent decision.',
        )
      }
    }

    response.status(201).json({
      consent: {
        id: consent.id,
        purpose: consent.purpose,
        policyVersion: consent.policy_version,
        accepted: consent.accepted,
        decidedAt: consent.decided_at.toISOString(),
      },
    })
  })
}

function hasStaffPermission(roles: Set<string>, permission: StaffPermission): boolean {
  return (
    (roles.has('platform_admin') && platformAdminPermissions.includes(permission)) ||
    staffPermissionRoles[permission].some((role) => roles.has(role))
  )
}

async function requireCurrentSession(
  request: Request,
  response: Response,
  config: IdentityConfig,
  pool: Pool,
): Promise<{ session: SealedSession; user: CurrentUser }> {
  const session = await requireSealedSession(request, response, config)
  const user = await readSessionUser(pool, session.sessionId)
  if (!user) {
    clearSessionCookie(response, config)
    throw new HttpError(401, 'SESSION_INVALID', 'Please sign in again.')
  }
  return { session, user }
}

async function requireCurrentUser(
  request: Request,
  response: Response,
  config: IdentityConfig,
  pool: Pool,
): Promise<CurrentUser> {
  const current = await requireCurrentSession(request, response, config, pool)
  return current.user
}

async function requireSealedSession(
  request: Request,
  response: Response,
  config: IdentityConfig,
): Promise<SealedSession> {
  const session = await readSession(request, config)
  if (!session) {
    clearSessionCookie(response, config)
    throw new HttpError(401, 'SESSION_REQUIRED', 'Please sign in to continue.')
  }
  return session
}

function starsIdempotencyKey(request: Request): string {
  const parsed = z
    .string()
    .min(16)
    .max(128)
    .regex(/^[-A-Za-z0-9_.:]+$/)
    .safeParse(request.header('idempotency-key'))
  if (!parsed.success) {
    throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
  }
  return parsed.data
}

function parseBody<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const parsed = schema.safeParse(value)
  if (!parsed.success) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Check the submitted fields and try again.')
  }
  return parsed.data
}

function constantTimeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}
