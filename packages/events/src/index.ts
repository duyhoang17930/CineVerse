import { createHash, randomUUID } from 'node:crypto'
import type { Pool, PoolClient } from '@cineverse/database'
import { writeLog } from '@cineverse/http'
import { z } from 'zod'

export const eventEnvelopeSchema = z
  .object({
    eventId: z.string().uuid(),
    eventType: z
      .string()
      .regex(/^[a-z][a-z0-9]*(?:[._][a-z0-9]+)*$/)
      .max(120),
    version: z.number().int().positive().max(32_767),
    occurredAt: z.string().datetime(),
    aggregate: z
      .object({
        type: z
          .string()
          .regex(/^[a-z][a-z0-9_-]*$/)
          .max(80),
        id: z.string().min(1).max(128),
      })
      .strict(),
    payload: z.record(z.string(), z.unknown()),
    correlationId: z.string().uuid().optional(),
  })
  .strict()

export type EventEnvelope = z.infer<typeof eventEnvelopeSchema>

export interface EventPublisher {
  /** Resolve only after the transport has durably accepted the event. */
  publish(envelope: EventEnvelope, idempotencyKey: string): Promise<void>
}

export type OutboxTable = 'booking.hold_events_outbox' | 'retail.outbox'
export type InboxSchema = 'booking' | 'retail'

export interface OutboxRelayOptions {
  pool: Pool
  table: OutboxTable
  aggregateType: 'booking' | 'retail'
  publisher: EventPublisher
  pollIntervalMs?: number
  batchSize?: number
  leaseSeconds?: number
  maxAttempts?: number
}

interface ClaimedOutboxEvent {
  id: string
  event_id: string
  event_type: string
  event_version: number
  aggregate_id: string
  payload: unknown
  created_at: Date
  attempts: number
  lease_token: string
}

const outboxTableSql: Record<OutboxTable, string> = {
  'booking.hold_events_outbox': 'booking.hold_events_outbox',
  'retail.outbox': 'retail.outbox',
}

export function startOutboxRelay(options: OutboxRelayOptions): () => Promise<void> {
  const table = outboxTableSql[options.table]
  if ((options.table === 'booking.hold_events_outbox') !== (options.aggregateType === 'booking')) {
    throw new Error('Outbox table and aggregate type do not match')
  }
  const batchSize = boundedInteger(options.batchSize, 10, 1, 100)
  const leaseSeconds = boundedInteger(options.leaseSeconds, 30, 5, 300)
  const maxAttempts = boundedInteger(options.maxAttempts, 20, 1, 100)
  const pollIntervalMs = boundedInteger(options.pollIntervalMs, 1_000, 100, 60_000)
  let running = false
  let stopped = false
  let activeSweep = Promise.resolve()

  const sweep = async () => {
    if (running || stopped) return
    running = true
    try {
      while (!stopped) {
        const events = await claimOutboxBatch(
          options.pool,
          table,
          options.aggregateType,
          batchSize,
          leaseSeconds,
        )
        if (!events.length) break
        for (const event of events) {
          if (stopped) break
          await deliver(options, table, event, maxAttempts)
        }
      }
    } catch (error) {
      writeLog({
        level: 'error',
        event: 'events.outbox_sweep_failed',
        service: options.aggregateType,
        errorType: safeErrorType(error),
      })
    } finally {
      running = false
    }
  }

  const timer = setInterval(() => {
    if (!running && !stopped) activeSweep = sweep()
  }, pollIntervalMs)
  timer.unref()
  activeSweep = sweep()

  return async () => {
    stopped = true
    clearInterval(timer)
    await activeSweep
  }
}

export async function consumeEventOnce(
  pool: Pool,
  schema: InboxSchema,
  input: unknown,
  handler: (client: PoolClient, envelope: EventEnvelope) => Promise<void>,
): Promise<boolean> {
  const envelope = eventEnvelopeSchema.parse(input)
  const table =
    schema === 'booking' ? 'booking.inbox_event_receipts' : 'retail.inbox_event_receipts'
  const fingerprint = createHash('sha256')
    .update(JSON.stringify(canonicalize(envelope)))
    .digest('hex')
  const client = await pool.connect()
  try {
    await client.query('begin')
    const receipt = await client.query(
      `insert into ${table}
         (event_id, event_type, event_version, aggregate_type, aggregate_id, event_fingerprint)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (event_id) do nothing returning event_id`,
      [
        envelope.eventId,
        envelope.eventType,
        envelope.version,
        envelope.aggregate.type,
        envelope.aggregate.id,
        fingerprint,
      ],
    )
    if (!receipt.rowCount) {
      const existing = await client.query<{ event_fingerprint: string }>(
        `select event_fingerprint from ${table} where event_id = $1`,
        [envelope.eventId],
      )
      if (existing.rows[0]?.event_fingerprint !== fingerprint) {
        throw new Error('EVENT_ID_CONFLICT')
      }
      await client.query('commit')
      return false
    }
    await handler(client, envelope)
    await client.query('commit')
    return true
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

async function claimOutboxBatch(
  pool: Pool,
  table: string,
  aggregateType: string,
  batchSize: number,
  leaseSeconds: number,
): Promise<ClaimedOutboxEvent[]> {
  const client = await pool.connect()
  const leaseToken = randomUUID()
  try {
    await client.query('begin')
    const claimed = await client.query<ClaimedOutboxEvent>(
      `with available as (
         select outbox.id from ${table} as outbox
         where outbox.delivered_at is null and outbox.dead_lettered_at is null
           and outbox.next_attempt_at <= clock_timestamp()
           and (outbox.lease_until is null or outbox.lease_until <= clock_timestamp())
           and outbox.event_type not like 'stars.%'
           and not exists (
             select 1 from ${table} as earlier
             where earlier.aggregate_id = outbox.aggregate_id
               and earlier.id < outbox.id
               and earlier.event_type not like 'stars.%'
               and earlier.delivered_at is null and earlier.dead_lettered_at is null
           )
         order by outbox.created_at, outbox.id
         for update skip locked
         limit $1
       )
       update ${table} as outbox
       set lease_token = $2,
           lease_until = clock_timestamp() + make_interval(secs => $3),
           attempts = outbox.attempts + 1,
           last_attempt_at = clock_timestamp()
       from available
       where outbox.id = available.id
       returning outbox.id::text, outbox.event_id::text, outbox.event_type,
         outbox.event_version, outbox.aggregate_id::text, outbox.payload,
         outbox.created_at, outbox.attempts, outbox.lease_token::text`,
      [batchSize, leaseToken, leaseSeconds],
    )
    await client.query('commit')
    return claimed.rows.map((row) => ({ ...row, lease_token: row.lease_token || leaseToken }))
  } catch (error) {
    await client.query('rollback')
    writeLog({
      level: 'error',
      event: 'events.outbox_claim_failed',
      service: aggregateType,
      errorType: safeErrorType(error),
    })
    throw error
  } finally {
    client.release()
  }
}

async function deliver(
  options: OutboxRelayOptions,
  table: string,
  event: ClaimedOutboxEvent,
  maxAttempts: number,
): Promise<void> {
  const parsed = eventEnvelopeSchema.safeParse({
    eventId: event.event_id,
    eventType: event.event_type,
    version: event.event_version,
    occurredAt: event.created_at.toISOString(),
    aggregate: { type: options.aggregateType, id: event.aggregate_id },
    payload: event.payload,
  })
  if (!parsed.success) {
    await deadLetter(options.pool, table, event, 'EVENT_ENVELOPE_INVALID')
    writeLog({
      level: 'error',
      event: 'events.outbox_invalid',
      service: options.aggregateType,
      outboxId: event.id,
    })
    return
  }

  try {
    await options.publisher.publish(parsed.data, parsed.data.eventId)
    const updated = await options.pool.query(
      `update ${table} set delivered_at = clock_timestamp(), lease_token = null,
         lease_until = null, last_error_code = null
       where id = $1 and lease_token = $2 and delivered_at is null`,
      [event.id, event.lease_token],
    )
    if (!updated.rowCount) {
      writeLog({
        level: 'warn',
        event: 'events.outbox_ack_lease_lost',
        service: options.aggregateType,
        outboxId: event.id,
      })
    }
  } catch (error) {
    const errorCode = safeErrorType(error)
    if (event.attempts >= maxAttempts) {
      await deadLetter(options.pool, table, event, errorCode)
      writeLog({
        level: 'error',
        event: 'events.outbox_dead_lettered',
        service: options.aggregateType,
        outboxId: event.id,
        attempts: event.attempts,
        errorType: errorCode,
      })
      return
    }
    const delaySeconds = Math.min(900, 2 ** Math.min(event.attempts, 9))
    await options.pool.query(
      `update ${table} set next_attempt_at = clock_timestamp() + make_interval(secs => $3),
         lease_token = null, lease_until = null, last_error_code = $4
       where id = $1 and lease_token = $2 and delivered_at is null`,
      [event.id, event.lease_token, delaySeconds, errorCode.slice(0, 80)],
    )
    writeLog({
      level: 'warn',
      event: 'events.outbox_retry_scheduled',
      service: options.aggregateType,
      outboxId: event.id,
      attempts: event.attempts,
      delaySeconds,
      errorType: errorCode,
    })
  }
}

async function deadLetter(
  pool: Pool,
  table: string,
  event: ClaimedOutboxEvent,
  errorCode: string,
): Promise<void> {
  await pool.query(
    `update ${table} set dead_lettered_at = clock_timestamp(), lease_token = null,
       lease_until = null, last_error_code = $3
     where id = $1 and lease_token = $2 and delivered_at is null`,
    [event.id, event.lease_token, errorCode.slice(0, 80)],
  )
}

function boundedInteger(
  value: number | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  const normalized = value ?? fallback
  if (!Number.isInteger(normalized) || normalized < minimum || normalized > maximum) {
    throw new Error(`Outbox worker option must be an integer from ${minimum} to ${maximum}`)
  }
  return normalized
}

function safeErrorType(error: unknown): string {
  return (error instanceof Error ? error.name : 'UnknownError').slice(0, 80)
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value)
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
      .map(([key, item]) => [key, canonicalize(item)]),
  )
}
