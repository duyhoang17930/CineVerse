import type { Pool, PoolClient } from '@cineverse/database'
import { HttpError, writeLog } from '@cineverse/http'
import { z } from 'zod'
import type { BookingConfig } from './config.js'
import {
  captureIdentityStars,
  earnIdentityStars,
  releaseIdentityStars,
  reserveIdentityStars,
} from './identity-client.js'

interface OutboxEvent {
  id: string
  event_type: 'stars.reserve' | 'stars.release' | 'stars.capture' | 'stars.earn'
  payload: unknown
  attempts: number
}

interface StarsPayload {
  userId: string
  orderId: string
  points: number
}

const starsPayloadSchema = z.object({
  userId: z.string().uuid(),
  orderId: z.string().uuid(),
  points: z.number().int().min(1).max(1_000_000),
})

export function startStarsOutboxWorker(pool: Pool, config: BookingConfig): () => Promise<void> {
  let running = false
  let stopped = false
  let activeSweep = Promise.resolve()

  const sweep = async () => {
    if (running || stopped) return
    running = true
    try {
      for (let count = 0; count < 100 && !stopped; count += 1) {
        const event = await claimNextEvent(pool)
        if (!event) break
        await processEvent(pool, config, event)
      }
    } catch (error) {
      writeLog({
        level: 'error',
        event: 'booking.stars_outbox_failed',
        errorType: error instanceof Error ? error.name : 'UnknownError',
      })
    } finally {
      running = false
    }
  }

  const timer = setInterval(() => {
    if (!running && !stopped) activeSweep = sweep()
  }, 1000)
  timer.unref()
  activeSweep = sweep()
  return async () => {
    stopped = true
    clearInterval(timer)
    await activeSweep
  }
}

async function claimNextEvent(pool: Pool): Promise<OutboxEvent | null> {
  return inTransaction(pool, async (client) => {
    const selected = await client.query<OutboxEvent>(
      'select id, event_type, payload, attempts from booking.hold_events_outbox event_row ' +
        "where delivered_at is null and event_type in ('stars.reserve', 'stars.release', 'stars.capture', 'stars.earn') " +
        'and dead_lettered_at is null and next_attempt_at <= clock_timestamp() ' +
        "and (event_row.event_type <> 'stars.release' or not exists (" +
        'select 1 from booking.hold_events_outbox reserve_row ' +
        "where reserve_row.event_type = 'stars.reserve' and reserve_row.delivered_at is null " +
        "and reserve_row.payload->>'orderId' = event_row.payload->>'orderId')) " +
        'order by id for update skip locked limit 1',
    )
    const event = selected.rows[0]
    if (!event) return null

    const payload = starsPayloadSchema.safeParse(event.payload)
    if (!payload.success) {
      await client.query(
        'update booking.hold_events_outbox set delivered_at = clock_timestamp() where id = $1',
        [event.id],
      )
      writeLog({ level: 'error', event: 'booking.stars_event_invalid', outboxId: event.id })
      return null
    }

    // Earning has no redemption operation to track; the Identity ledger records it once per order.
    if (event.event_type === 'stars.earn') return leaseEvent(client, event.id)

    const operation = await client.query<{ status: string }>(
      'select status from booking.order_star_operations where order_id = $1 for update',
      [payload.data.orderId],
    )
    const status = operation.rows[0]?.status
    if (!status) {
      await client.query(
        'update booking.hold_events_outbox set delivered_at = clock_timestamp() where id = $1',
        [event.id],
      )
      writeLog({ level: 'error', event: 'booking.stars_operation_missing', outboxId: event.id })
      return null
    }

    const inflightState = markInflightState(event.event_type, status)
    if (inflightState === 'complete') {
      await client.query(
        'update booking.hold_events_outbox set delivered_at = clock_timestamp() where id = $1',
        [event.id],
      )
      return null
    }
    if (inflightState && inflightState !== status) {
      await client.query(
        'update booking.order_star_operations set status = $2, updated_at = now() where order_id = $1',
        [payload.data.orderId, inflightState],
      )
    }
    return leaseEvent(client, event.id)
  })
}

async function leaseEvent(client: PoolClient, eventId: string): Promise<OutboxEvent | null> {
  const leased = await client.query<OutboxEvent>(
    'update booking.hold_events_outbox set attempts = attempts + 1, ' +
      "next_attempt_at = clock_timestamp() + interval '30 seconds' where id = $1 " +
      'returning id, event_type, payload, attempts',
    [eventId],
  )
  return leased.rows[0] ?? null
}

function markInflightState(
  eventType: OutboxEvent['event_type'],
  status: string,
): string | 'complete' | null {
  if (eventType === 'stars.reserve') {
    if (['reserved', 'released', 'captured', 'failed'].includes(status)) return 'complete'
    return status === 'pending_reserve' ? 'reserve_inflight' : null
  }
  if (eventType === 'stars.release') {
    if (['released', 'captured', 'failed'].includes(status)) return 'complete'
    return status === 'release_pending' ? 'release_inflight' : null
  }
  if (eventType === 'stars.capture') {
    if (['captured', 'released', 'failed'].includes(status)) return 'complete'
    return status === 'capture_pending' ? 'capture_inflight' : null
  }
  return null
}

async function processEvent(pool: Pool, config: BookingConfig, event: OutboxEvent): Promise<void> {
  const parsed = starsPayloadSchema.safeParse(event.payload)
  if (!parsed.success) return
  const payload: StarsPayload = parsed.data
  try {
    if (event.event_type === 'stars.reserve') {
      await reserveIdentityStars(config, payload)
    } else if (event.event_type === 'stars.release') {
      await releaseIdentityStars(config, payload)
    } else if (event.event_type === 'stars.earn') {
      await earnIdentityStars(config, payload)
    } else {
      await captureIdentityStars(config, payload)
    }
    await completeEvent(pool, event, payload)
  } catch (error) {
    await retryEvent(pool, event, payload, error)
  }
}

async function completeEvent(pool: Pool, event: OutboxEvent, payload: StarsPayload): Promise<void> {
  await inTransaction(pool, async (client) => {
    const operation = await client.query<{ status: string }>(
      'select status from booking.order_star_operations where order_id = $1 for update',
      [payload.orderId],
    )
    const status = operation.rows[0]?.status
    const nextStatus =
      event.event_type === 'stars.reserve'
        ? status === 'reserve_inflight'
          ? 'reserved'
          : undefined
        : event.event_type === 'stars.release'
          ? status === 'release_inflight'
            ? 'released'
            : undefined
          : event.event_type === 'stars.capture' && status === 'capture_inflight'
            ? 'captured'
            : undefined
    if (nextStatus) {
      await client.query(
        'update booking.order_star_operations set status = $2, updated_at = now() where order_id = $1',
        [payload.orderId, nextStatus],
      )
    }
    await client.query(
      'update booking.hold_events_outbox set delivered_at = clock_timestamp(), ' +
        'last_error_code = null where id = $1',
      [event.id],
    )
  })
}

async function retryEvent(
  pool: Pool,
  event: OutboxEvent,
  payload: StarsPayload,
  error: unknown,
): Promise<void> {
  const terminalReserveFailure =
    event.event_type === 'stars.reserve' &&
    error instanceof HttpError &&
    ['STARS_INSUFFICIENT', 'MEMBERSHIP_INACTIVE', 'MEMBERSHIP_NOT_FOUND'].includes(error.code)

  await inTransaction(pool, async (client) => {
    if (terminalReserveFailure) {
      const operation = await client.query<{ status: string }>(
        'select status from booking.order_star_operations where order_id = $1 for update',
        [payload.orderId],
      )
      const status = operation.rows[0]?.status
      if (status === 'reserve_inflight') {
        await client.query(
          "update booking.order_star_operations set status = 'failed', updated_at = now() where order_id = $1",
          [payload.orderId],
        )
      } else if (status === 'release_pending' || status === 'release_inflight') {
        await client.query(
          "update booking.order_star_operations set status = 'released', updated_at = now() where order_id = $1",
          [payload.orderId],
        )
      }
      await client.query(
        'update booking.hold_events_outbox set delivered_at = clock_timestamp() where id = $1',
        [event.id],
      )
      writeLog({
        level: 'warn',
        event: 'booking.stars_reservation_rejected',
        code: (error as HttpError).code,
      })
      return
    }

    if (event.attempts >= 20) {
      await client.query(
        'update booking.hold_events_outbox set dead_lettered_at = clock_timestamp(), ' +
          'last_error_code = $2 where id = $1 and delivered_at is null',
        [event.id, error instanceof Error ? error.name.slice(0, 80) : 'UnknownError'],
      )
      writeLog({
        level: 'error',
        event: 'booking.stars_outbox_dead_lettered',
        outboxId: event.id,
        attempts: event.attempts,
        errorType: error instanceof Error ? error.name : 'UnknownError',
      })
      return
    }

    const delaySeconds = Math.min(300, 2 ** Math.min(event.attempts, 8))
    await client.query(
      'update booking.hold_events_outbox set next_attempt_at = ' +
        'clock_timestamp() + make_interval(secs => $2), ' +
        'last_error_code = $3 where id = $1 and delivered_at is null',
      [event.id, delaySeconds, error instanceof Error ? error.name.slice(0, 80) : 'UnknownError'],
    )
    if (error instanceof HttpError && error.status < 500) {
      writeLog({
        level: 'error',
        event: 'booking.stars_operation_retrying',
        code: error.code,
        attempt: event.attempts,
      })
    }
  })
}

async function inTransaction<T>(
  pool: Pool,
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const result = await operation(client)
    await client.query('commit')
    return result
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
