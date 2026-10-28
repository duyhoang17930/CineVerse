import type { Pool } from '@cineverse/database'
import { seatHoldRequestSchema } from '@cineverse/contracts'
import { HttpError } from '@cineverse/http'
import type { Express, Request } from 'express'
import { requireBookingServiceToken } from './auth.js'
import { getCinemaSessionLayout } from './cinema-client.js'
import type { BookingConfig } from './config.js'
import {
  createSeatHold,
  existingHoldFingerprint,
  holdFingerprint,
  readOwnedHold,
  readSessionSeats,
  releaseOwnedHold,
} from './repository.js'

export function registerBookingRoutes(app: Express, pool: Pool, config: BookingConfig): void {
  app.use('/internal/v1/booking', requireBookingServiceToken(config.serviceToken))

  app.get('/internal/v1/booking/sessions/:id/seats', async (request, response) => {
    const sessionId = parseUuid(request.params.id, 'session')
    const session = await getCinemaSessionLayout(config, sessionId)
    const seats = await readSessionSeats(pool, session)
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: seats })
  })

  app.post('/internal/v1/booking/holds', async (request, response) => {
    const parsed = seatHoldRequestSchema.safeParse(request.body)
    if (!parsed.success) {
      throw new HttpError(
        400,
        'HOLD_REQUEST_INVALID',
        'Check the session and selected seats, then try again.',
      )
    }
    const ownerId = actorId(request)
    const key = idempotencyKey(request.header('idempotency-key'))
    const seatIds = [...parsed.data.seatIds].sort()
    const fingerprint = holdFingerprint(parsed.data.sessionId, seatIds)
    const existing = await existingHoldFingerprint(pool, ownerId, key)
    if (existing) {
      if (existing.fingerprint !== fingerprint) {
        throw new HttpError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This idempotency key was used for a different seat hold.',
        )
      }
      const hold = await readOwnedHold(pool, existing.id, ownerId)
      if (!hold)
        throw new HttpError(404, 'HOLD_NOT_FOUND', 'The requested seat hold was not found.')
      response.setHeader('Cache-Control', 'no-store')
      response.setHeader('Idempotent-Replay', 'true')
      response.json({ data: hold })
      return
    }

    const session = await getCinemaSessionLayout(config, parsed.data.sessionId)
    const result = await createSeatHold(pool, ownerId, key, session, seatIds, config.holdTtlSeconds)
    response.setHeader('Cache-Control', 'no-store')
    if (result.replay) {
      response.setHeader('Idempotent-Replay', 'true')
      response.json({ data: result.hold })
      return
    }
    response.status(201).json({ data: result.hold })
  })

  app.get('/internal/v1/booking/holds/:id', async (request, response) => {
    const holdId = parseUuid(request.params.id, 'hold')
    const hold = await readOwnedHold(pool, holdId, actorId(request))
    if (!hold) throw new HttpError(404, 'HOLD_NOT_FOUND', 'The requested seat hold was not found.')
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: hold })
  })

  app.delete('/internal/v1/booking/holds/:id', async (request, response) => {
    const holdId = parseUuid(request.params.id, 'hold')
    const hold = await releaseOwnedHold(pool, holdId, actorId(request))
    if (!hold) throw new HttpError(404, 'HOLD_NOT_FOUND', 'The requested seat hold was not found.')
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: hold })
  })
}

function actorId(request: Request): string {
  const value = request.header('x-cineverse-actor-id')
  if (!isUuid(value)) {
    throw new HttpError(401, 'ACTOR_REQUIRED', 'A verified account is required for this operation.')
  }
  return value.toLowerCase()
}

function parseUuid(value: string | string[] | undefined, name: string): string {
  if (typeof value !== 'string' || !isUuid(value)) {
    throw new HttpError(400, 'ID_INVALID', 'The requested ' + name + ' ID is invalid.')
  }
  return value.toLowerCase()
}

function isUuid(value: string | undefined): value is string {
  return Boolean(
    value &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value),
  )
}

function idempotencyKey(value: string | undefined): string {
  if (!value || value.length < 16 || value.length > 128 || !/^[-A-Za-z0-9_.:]+$/.test(value)) {
    throw new HttpError(
      400,
      'IDEMPOTENCY_KEY_INVALID',
      'A valid Idempotency-Key header is required.',
    )
  }
  return value
}
