import { createHash } from 'node:crypto'
import type { Pool, PoolClient } from '@cineverse/database'
import { adminPaymentAttemptsQuerySchema } from '@cineverse/contracts'
import { HttpError } from '@cineverse/http'
import type { Express, Request } from 'express'
import { z } from 'zod'
import type { PaymentsConfig } from './config.js'
import { requirePaymentsServiceToken, requirePaymentsStaff } from './auth.js'
import { listStaffPaymentAttempts, readStaffPaymentAttempt } from './staff-repository.js'

interface BookingOrder {
  id: string
  status: string
  totalAmount: number
  currency: string
  expiresAt: string
  benefitsStatus: string
}

interface PaymentAttemptRow {
  id: string
  order_id: string
  amount: string
  currency: string
  status:
    | 'provider_unconfigured'
    | 'pending'
    | 'succeeded'
    | 'failed'
    | 'cancelled'
    | 'late_success'
    | 'refund_pending'
    | 'refunded'
    | 'reconciliation_required'
  provider_name: string | null
  provider_reference: string | null
  expires_at: Date | null
  created_at: Date
}

export function registerPaymentsRoutes(app: Express, pool: Pool, config: PaymentsConfig): void {
  app.use('/internal/v1/payments', requirePaymentsServiceToken(config.serviceToken))

  app.get('/internal/v1/payments/staff/attempts', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = adminPaymentAttemptsQuerySchema.safeParse(
      Object.fromEntries(
        new URL(request.originalUrl, 'http://payments.local').searchParams.entries(),
      ),
    )
    if (!query.success) throw new HttpError(400, 'QUERY_INVALID', 'Check the payment filters.')
    await requirePaymentsStaff(request, response, config, 'payments.reconciliation.read')
    const cursor = query.data.cursor ? parsePaymentCursor(query.data.cursor) : undefined
    const rows = await listStaffPaymentAttempts(pool, {
      status: query.data.status,
      cursor,
      limit: query.data.limit + 1,
    })
    const hasMore = rows.length > query.data.limit
    const data = rows.slice(0, query.data.limit)
    response.json({
      data,
      page: {
        limit: query.data.limit,
        nextCursor: hasMore && data.length ? encodePaymentCursor(data[data.length - 1]!) : null,
      },
    })
  })

  app.get('/internal/v1/payments/staff/attempts/:id', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const attemptId = parseUuid(request.params.id)
    await requirePaymentsStaff(request, response, config, 'payments.reconciliation.read')
    const attempt = await readStaffPaymentAttempt(pool, attemptId)
    if (!attempt)
      throw new HttpError(404, 'PAYMENT_ATTEMPT_NOT_FOUND', 'Không tìm thấy giao dịch thanh toán.')
    response.json({ data: attempt })
  })

  app.post('/internal/v1/payments/attempts', async (request, response) => {
    const body = z.object({ orderId: z.string().uuid() }).strict().safeParse(request.body)
    if (!body.success) {
      throw new HttpError(400, 'PAYMENT_REQUEST_INVALID', 'A valid order ID is required.')
    }
    const ownerId = actorId(request)
    const idempotencyKey = readIdempotencyKey(request)
    const keyHash = createHash('sha256').update(idempotencyKey).digest('hex')
    const fingerprint = createHash('sha256')
      .update(JSON.stringify({ orderId: body.data.orderId }))
      .digest('hex')

    const existing = await pool.query<PaymentAttemptRow & { request_fingerprint: string }>(
      'select * from payments.payment_attempts where owner_id = $1 and idempotency_key_hash = $2',
      [ownerId, keyHash],
    )
    if (existing.rows[0]) {
      if (existing.rows[0].request_fingerprint !== fingerprint) {
        throw new HttpError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This key was used for a different payment request.',
        )
      }
      response.setHeader('Cache-Control', 'no-store')
      response.setHeader('Idempotent-Replay', 'true')
      response.json({ data: toPublicAttempt(existing.rows[0]) })
      return
    }

    const order = await readBookingOrder(config, body.data.orderId, ownerId)
    assertOrderPayable(order)
    const attempt = await createUnavailableAttempt(pool, {
      order,
      ownerId,
      keyHash,
      fingerprint,
    })
    response.setHeader('Cache-Control', 'no-store')
    response.status(202).json({ data: toPublicAttempt(attempt), providerAvailable: false })
  })

  app.get('/internal/v1/payments/attempts/:id', async (request, response) => {
    const attemptId = parseUuid(request.params.id)
    const result = await pool.query<PaymentAttemptRow>(
      'select * from payments.payment_attempts where id = $1 and owner_id = $2',
      [attemptId, actorId(request)],
    )
    const attempt = result.rows[0]
    if (!attempt)
      throw new HttpError(404, 'PAYMENT_ATTEMPT_NOT_FOUND', 'Không tìm thấy giao dịch thanh toán.')
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: toPublicAttempt(attempt), providerAvailable: false })
  })
}

async function readBookingOrder(
  config: PaymentsConfig,
  orderId: string,
  ownerId: string,
): Promise<BookingOrder> {
  let response: Response
  try {
    response = await fetch(
      config.bookingServiceUrl + '/internal/v1/booking/orders/' + encodeURIComponent(orderId),
      {
        headers: {
          Accept: 'application/json',
          'X-CineVerse-Service-Token': config.bookingServiceToken,
          'X-CineVerse-Actor-Id': ownerId,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(3000),
      },
    )
  } catch {
    throw new HttpError(503, 'BOOKING_UNAVAILABLE', 'The order could not be verified.')
  }
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new HttpError(503, 'BOOKING_RESPONSE_INVALID', 'The order could not be verified.')
  }
  if (!response.ok) {
    const upstreamCode = readErrorCode(payload)
    throw new HttpError(
      response.status >= 500 ? 503 : response.status,
      upstreamCode ?? 'BOOKING_REQUEST_FAILED',
      'The order could not be verified.',
    )
  }
  const data = readData(payload)
  const parsed = z
    .object({
      id: z.string().uuid(),
      status: z.string(),
      totalAmount: z.number().int().positive().safe(),
      currency: z.string().regex(/^[A-Z]{3}$/),
      expiresAt: z.string().datetime(),
      benefitsStatus: z.string(),
    })
    .safeParse(data)
  if (!parsed.success || parsed.data.id !== orderId) {
    throw new HttpError(503, 'BOOKING_RESPONSE_INVALID', 'The order could not be verified.')
  }
  return parsed.data
}

function assertOrderPayable(order: BookingOrder): void {
  if (order.status !== 'awaiting_payment') {
    throw new HttpError(409, 'ORDER_NOT_PAYABLE', 'This order is not awaiting payment.')
  }
  if (Date.parse(order.expiresAt) <= Date.now()) {
    throw new HttpError(409, 'ORDER_EXPIRED', 'This order has expired.')
  }
  if (!['none', 'reserved'].includes(order.benefitsStatus)) {
    throw new HttpError(409, 'ORDER_BENEFITS_PENDING', 'This order is not ready for payment.')
  }
}

async function createUnavailableAttempt(
  pool: Pool,
  input: { order: BookingOrder; ownerId: string; keyHash: string; fingerprint: string },
): Promise<PaymentAttemptRow> {
  return inTransaction(pool, async (client) => {
    await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
      input.ownerId + ':' + input.keyHash,
    ])
    await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [input.order.id])
    const existing = await client.query<PaymentAttemptRow & { request_fingerprint: string }>(
      'select * from payments.payment_attempts where owner_id = $1 and idempotency_key_hash = $2',
      [input.ownerId, input.keyHash],
    )
    if (existing.rows[0]) {
      if (existing.rows[0].request_fingerprint !== input.fingerprint) {
        throw new HttpError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This key was used for a different request.',
        )
      }
      return existing.rows[0]
    }
    const attemptNumber = await client.query<{ attempt_number: number }>(
      'select coalesce(max(attempt_number), 0)::integer + 1 as attempt_number ' +
        'from payments.payment_attempts where order_id = $1',
      [input.order.id],
    )
    const inserted = await client.query<PaymentAttemptRow>(
      'insert into payments.payment_attempts ' +
        '(order_id, owner_id, attempt_number, amount, currency, status, idempotency_key_hash, request_fingerprint) ' +
        "values ($1, $2, $3, $4, $5, 'provider_unconfigured', $6, $7) returning *",
      [
        input.order.id,
        input.ownerId,
        attemptNumber.rows[0]!.attempt_number,
        input.order.totalAmount,
        input.order.currency,
        input.keyHash,
        input.fingerprint,
      ],
    )
    return inserted.rows[0]!
  })
}

function toPublicAttempt(attempt: PaymentAttemptRow) {
  return {
    id: attempt.id,
    orderId: attempt.order_id,
    amount: Number(attempt.amount),
    currency: attempt.currency.trim(),
    status: attempt.status,
    provider: attempt.provider_name,
    createdAt: attempt.created_at.toISOString(),
    expiresAt: attempt.expires_at?.toISOString() ?? null,
  }
}

function parsePaymentCursor(value: string): { id: string; createdAt: string } {
  let payload: unknown
  try {
    payload = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'))
  } catch {
    throw new HttpError(400, 'CURSOR_INVALID', 'The payment cursor is invalid.')
  }
  const parsed = z
    .object({ id: z.string().uuid(), createdAt: z.string().datetime() })
    .strict()
    .safeParse(payload)
  if (!parsed.success) throw new HttpError(400, 'CURSOR_INVALID', 'The payment cursor is invalid.')
  return parsed.data
}

function encodePaymentCursor(attempt: { id: string; createdAt: string }): string {
  return Buffer.from(
    JSON.stringify({ id: attempt.id, createdAt: attempt.createdAt }),
    'utf8',
  ).toString('base64url')
}

function actorId(request: Request): string {
  const parsed = z.string().uuid().safeParse(request.header('x-cineverse-actor-id'))
  if (!parsed.success) throw new HttpError(401, 'ACTOR_REQUIRED', 'A verified actor is required.')
  return parsed.data
}

function readIdempotencyKey(request: Request): string {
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

function parseUuid(value: string): string {
  const parsed = z.string().uuid().safeParse(value)
  if (!parsed.success) throw new HttpError(400, 'INVALID_ID', 'A valid payment ID is required.')
  return parsed.data
}

function readData(payload: unknown): unknown {
  return payload && typeof payload === 'object' && 'data' in payload
    ? (payload as { data: unknown }).data
    : undefined
}

function readErrorCode(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object' || !('error' in payload)) return undefined
  const error = (payload as { error?: unknown }).error
  if (!error || typeof error !== 'object' || !('code' in error)) return undefined
  const code = (error as { code?: unknown }).code
  return typeof code === 'string' ? code : undefined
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
