import { createHash, randomUUID } from 'node:crypto'
import { isIP } from 'node:net'
import type { Pool, PoolClient } from '@cineverse/database'
import { adminPaymentAttemptsQuerySchema } from '@cineverse/contracts'
import { HttpError, writeLog } from '@cineverse/http'
import type { Express, Request } from 'express'
import { z } from 'zod'
import type { PaymentsConfig, VnpayConfig } from './config.js'
import { requirePaymentsServiceToken, requirePaymentsStaff } from './auth.js'
import { listStaffPaymentAttempts, readStaffPaymentAttempt } from './staff-repository.js'
import {
  VNPAY_PROVIDER,
  attemptTxnRef,
  buildVnpayPaymentUrl,
  txnRefAttemptId,
  verifyVnpayResult,
  type VnpayResult,
} from './vnpay.js'

/** The service that owns the paid order: Booking (tickets) or Retail (CineTag shop). */
type OrderType = 'booking' | 'retail'

interface PayableOrder {
  type: OrderType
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
  order_type: OrderType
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
  owner_id: string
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
    const body = z
      .object({
        orderId: z.string().uuid(),
        orderType: z.enum(['booking', 'retail']).default('booking'),
      })
      .strict()
      .safeParse(request.body)
    if (!body.success) {
      throw new HttpError(400, 'PAYMENT_REQUEST_INVALID', 'A valid order ID is required.')
    }
    const { orderId, orderType } = body.data
    const ownerId = actorId(request)
    const idempotencyKey = readIdempotencyKey(request)
    const keyHash = createHash('sha256').update(idempotencyKey).digest('hex')
    const fingerprint = createHash('sha256')
      .update(JSON.stringify(orderType === 'booking' ? { orderId } : { orderId, orderType }))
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
      response.json(attemptPayload(config, existing.rows[0], request))
      return
    }

    const order = await readPayableOrder(config, orderType, orderId, ownerId)
    assertOrderPayable(order)
    const input = { order, ownerId, keyHash, fingerprint }
    const attempt = config.vnpay
      ? await createVnpayAttempt(pool, input)
      : await createUnavailableAttempt(pool, input)
    response.setHeader('Cache-Control', 'no-store')
    response.status(config.vnpay ? 201 : 202).json(attemptPayload(config, attempt, request))
  })

  // VNPay server-to-server notification (IPN), proxied by the Gateway from the public URL.
  // VNPay expects HTTP 200 with { RspCode, Message } and retries until it receives 00 or 02.
  app.get('/internal/v1/payments/vnpay/ipn', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    if (!config.vnpay) {
      response.json(ipnResponses.unknown)
      return
    }
    const query = readProviderQuery(request)
    const result = verifyVnpayResult(config.vnpay, query)
    if (!result) {
      response.json({ RspCode: '97', Message: 'Invalid signature' })
      return
    }
    try {
      const outcome = await applyVnpayResult(pool, config, result, query)
      response.json(ipnResponses[outcome.code])
    } catch (error) {
      writeLog({
        level: 'error',
        event: 'payments.vnpay_ipn_failed',
        service: 'payments',
        errorType: error instanceof Error ? error.name : 'UnknownError',
      })
      response.json(ipnResponses.unknown)
    }
  })

  // Browser return from VNPay. The signed result is verified and applied the same way as the
  // IPN (both are idempotent), so the customer sees the final state even if the IPN is delayed.
  app.get('/internal/v1/payments/vnpay/return', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const ownerId = actorId(request)
    if (!config.vnpay) {
      throw new HttpError(
        503,
        'PAYMENT_PROVIDER_UNAVAILABLE',
        'Cổng thanh toán chưa được cấu hình.',
      )
    }
    const query = readProviderQuery(request)
    const result = verifyVnpayResult(config.vnpay, query)
    if (!result) {
      throw new HttpError(400, 'PAYMENT_SIGNATURE_INVALID', 'Kết quả thanh toán không hợp lệ.')
    }
    const outcome = await applyVnpayResult(pool, config, result, query)
    if (!outcome.attempt || outcome.attempt.owner_id !== ownerId) {
      throw new HttpError(404, 'PAYMENT_ATTEMPT_NOT_FOUND', 'Không tìm thấy giao dịch thanh toán.')
    }
    if (outcome.code === 'amount') {
      throw new HttpError(409, 'PAYMENT_AMOUNT_MISMATCH', 'Số tiền thanh toán không khớp đơn hàng.')
    }
    response.json({
      data: toPublicAttempt(outcome.attempt),
      provider: { responseCode: result.responseCode, transactionNo: result.transactionNo || null },
    })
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
    response.json(attemptPayload(config, attempt, request))
  })
}

const ipnResponses = {
  ok: { RspCode: '00', Message: 'Confirm Success' },
  notFound: { RspCode: '01', Message: 'Order not found' },
  alreadyConfirmed: { RspCode: '02', Message: 'Order already confirmed' },
  amount: { RspCode: '04', Message: 'Invalid amount' },
  unknown: { RspCode: '99', Message: 'Unknown error' },
} as const

type VnpayOutcome = { code: keyof typeof ipnResponses; attempt?: PaymentAttemptRow }

function attemptPayload(config: PaymentsConfig, attempt: PaymentAttemptRow, request: Request) {
  const paymentUrl =
    config.vnpay && attempt.provider_name === VNPAY_PROVIDER
      ? vnpayPaymentUrl(config.vnpay, attempt, request)
      : null
  return {
    data: toPublicAttempt(attempt),
    providerAvailable: Boolean(config.vnpay),
    paymentUrl,
  }
}

/** Rebuilds the (deterministic) VNPay link of a pending attempt while it can still be paid. */
function vnpayPaymentUrl(
  config: VnpayConfig,
  attempt: PaymentAttemptRow,
  request: Request,
): string | null {
  if (attempt.status !== 'pending' || !attempt.expires_at) return null
  if (attempt.expires_at.getTime() <= Date.now()) return null
  const clientIp = request.header('x-cineverse-client-ip')?.trim() ?? ''
  return buildVnpayPaymentUrl(config, {
    txnRef: attemptTxnRef(attempt.id),
    amount: Number(attempt.amount),
    orderInfo: 'Thanh toan don hang CineVerse ' + attempt.order_id.slice(0, 8),
    ipAddress: isIP(clientIp) ? clientIp : '127.0.0.1',
    createdAt: attempt.created_at,
    expiresAt: attempt.expires_at,
  })
}

/**
 * Applies a signature-verified VNPay result exactly once. The attempt row is locked for the
 * whole operation so a concurrent IPN and browser return cannot both confirm the order.
 */
async function applyVnpayResult(
  pool: Pool,
  config: PaymentsConfig,
  result: VnpayResult,
  query: Record<string, string>,
): Promise<VnpayOutcome> {
  const attemptId = txnRefAttemptId(result.txnRef)
  const payloadHash = createHash('sha256')
    .update(
      Object.keys(query)
        .sort()
        .map((key) => key + '=' + query[key])
        .join('&'),
    )
    .digest('hex')
  const eventId = result.txnRef + ':' + (result.transactionNo || 'none') + ':' + result.responseCode

  return inTransaction(pool, async (client) => {
    const selected = await client.query<PaymentAttemptRow>(
      'select * from payments.payment_attempts where id = $1 and provider_name = $2 for update',
      [attemptId, VNPAY_PROVIDER],
    )
    const attempt = selected.rows[0]
    if (!attempt || attempt.provider_reference !== result.txnRef) {
      return { code: 'notFound' as const }
    }
    const recordEvent = (state: 'processed' | 'rejected') =>
      client.query(
        'insert into payments.provider_events ' +
          '(provider_name, provider_event_id, payload_hash, payment_attempt_id, state, processed_at) ' +
          'values ($1, $2, $3, $4, $5, now()) on conflict (provider_name, provider_event_id) do nothing',
        [VNPAY_PROVIDER, eventId, payloadHash, attempt.id, state],
      )
    if (Number(attempt.amount) !== result.amount) {
      await recordEvent('rejected')
      return { code: 'amount' as const, attempt }
    }
    if (attempt.status !== 'pending') {
      return { code: 'alreadyConfirmed' as const, attempt }
    }

    let status: PaymentAttemptRow['status']
    if (result.succeeded) {
      const outcome = await confirmOrderPayment(config, attempt)
      status = outcome === 'confirmed' ? 'succeeded' : 'late_success'
    } else {
      status = result.cancelledByCustomer ? 'cancelled' : 'failed'
    }
    const updated = await client.query<PaymentAttemptRow>(
      'update payments.payment_attempts set status = $2, updated_at = now() where id = $1 returning *',
      [attempt.id, status],
    )
    await recordEvent('processed')
    writeLog({
      level: 'info',
      event: 'payments.vnpay_result_applied',
      service: 'payments',
      status,
      responseCode: result.responseCode,
    })
    return { code: 'ok' as const, attempt: updated.rows[0]! }
  })
}

function orderService(config: PaymentsConfig, type: OrderType) {
  return type === 'retail'
    ? {
        ordersUrl: config.retailServiceUrl + '/internal/v1/retail/orders/',
        token: config.retailServiceToken,
        errorPrefix: 'RETAIL',
      }
    : {
        ordersUrl: config.bookingServiceUrl + '/internal/v1/booking/orders/',
        token: config.bookingServiceToken,
        errorPrefix: 'BOOKING',
      }
}

async function confirmOrderPayment(
  config: PaymentsConfig,
  attempt: PaymentAttemptRow,
): Promise<'confirmed' | 'reconciliation'> {
  const service = orderService(config, attempt.order_type)
  const response = await fetch(
    service.ordersUrl + encodeURIComponent(attempt.order_id) + '/payment-confirmation',
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-CineVerse-Service-Token': service.token,
        'X-CineVerse-Actor-Id': attempt.owner_id,
      },
      body: JSON.stringify({ amount: Number(attempt.amount), currency: attempt.currency.trim() }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    },
  )
  const payload = (await response.json().catch(() => null)) as { outcome?: unknown } | null
  const outcome = payload?.outcome
  if (!response.ok || (outcome !== 'confirmed' && outcome !== 'reconciliation')) {
    throw new Error(
      service.errorPrefix + ' payment confirmation failed with HTTP ' + response.status,
    )
  }
  return outcome
}

function readProviderQuery(request: Request): Record<string, string> {
  const query: Record<string, string> = {}
  for (const [key, value] of new URL(request.originalUrl, 'http://payments.local').searchParams) {
    if (key.startsWith('vnp_') && key.length <= 64 && value.length <= 512 && !(key in query)) {
      query[key] = value
    }
  }
  return query
}

async function readPayableOrder(
  config: PaymentsConfig,
  type: OrderType,
  orderId: string,
  ownerId: string,
): Promise<PayableOrder> {
  const service = orderService(config, type)
  let response: Response
  try {
    response = await fetch(service.ordersUrl + encodeURIComponent(orderId), {
      headers: {
        Accept: 'application/json',
        'X-CineVerse-Service-Token': service.token,
        'X-CineVerse-Actor-Id': ownerId,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    throw new HttpError(
      503,
      service.errorPrefix + '_UNAVAILABLE',
      'The order could not be verified.',
    )
  }
  const invalidResponse = () =>
    new HttpError(
      503,
      service.errorPrefix + '_RESPONSE_INVALID',
      'The order could not be verified.',
    )
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw invalidResponse()
  }
  if (!response.ok) {
    const upstreamCode = readErrorCode(payload)
    throw new HttpError(
      response.status >= 500 ? 503 : response.status,
      upstreamCode ?? service.errorPrefix + '_REQUEST_FAILED',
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
      // Only ticket orders can use promotions or Stars.
      benefitsStatus: type === 'retail' ? z.string().default('none') : z.string(),
    })
    .safeParse(data)
  if (!parsed.success || parsed.data.id !== orderId) throw invalidResponse()
  return { type, ...parsed.data }
}

function assertOrderPayable(order: PayableOrder): void {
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
  input: { order: PayableOrder; ownerId: string; keyHash: string; fingerprint: string },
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
        '(order_id, owner_id, attempt_number, amount, currency, status, idempotency_key_hash, ' +
        'request_fingerprint, order_type) ' +
        "values ($1, $2, $3, $4, $5, 'provider_unconfigured', $6, $7, $8) returning *",
      [
        input.order.id,
        input.ownerId,
        attemptNumber.rows[0]!.attempt_number,
        input.order.totalAmount,
        input.order.currency,
        input.keyHash,
        input.fingerprint,
        input.order.type,
      ],
    )
    return inserted.rows[0]!
  })
}

/**
 * Creates a pending VNPay attempt for the order, or reuses the order's current pending attempt
 * (its payment link is deterministic) so a customer cannot open two parallel charges.
 */
async function createVnpayAttempt(
  pool: Pool,
  input: { order: PayableOrder; ownerId: string; keyHash: string; fingerprint: string },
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
    const pending = await client.query<PaymentAttemptRow>(
      "select * from payments.payment_attempts where order_id = $1 and status = 'pending' for update",
      [input.order.id],
    )
    if (pending.rows[0]) {
      if (pending.rows[0].owner_id !== input.ownerId) {
        throw new HttpError(409, 'ORDER_NOT_PAYABLE', 'This order is not awaiting payment.')
      }
      return pending.rows[0]
    }
    const attemptNumber = await client.query<{ attempt_number: number }>(
      'select coalesce(max(attempt_number), 0)::integer + 1 as attempt_number ' +
        'from payments.payment_attempts where order_id = $1',
      [input.order.id],
    )
    const id = randomUUID()
    const inserted = await client.query<PaymentAttemptRow>(
      'insert into payments.payment_attempts ' +
        '(id, order_id, owner_id, attempt_number, amount, currency, status, provider_name, ' +
        'provider_reference, expires_at, idempotency_key_hash, request_fingerprint, order_type) ' +
        "values ($1, $2, $3, $4, $5, $6, 'pending', $7, $8, $9, $10, $11, $12) returning *",
      [
        id,
        input.order.id,
        input.ownerId,
        attemptNumber.rows[0]!.attempt_number,
        input.order.totalAmount,
        input.order.currency,
        VNPAY_PROVIDER,
        attemptTxnRef(id),
        input.order.expiresAt,
        input.keyHash,
        input.fingerprint,
        input.order.type,
      ],
    )
    return inserted.rows[0]!
  })
}

function toPublicAttempt(attempt: PaymentAttemptRow) {
  return {
    id: attempt.id,
    orderId: attempt.order_id,
    orderType: attempt.order_type,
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
