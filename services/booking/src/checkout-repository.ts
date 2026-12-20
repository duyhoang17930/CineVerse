import { createHash } from 'node:crypto'
import type { Pool, PoolClient } from '@cineverse/database'
import { HttpError } from '@cineverse/http'
import type { CinemaPriceQuote } from './cinema-client.js'
import {
  earnedStars,
  promotionDiscountAmount,
  queueOrderBenefitsCapture,
  queueOrderStarsEarning,
  queueTicketEmail,
  releaseOrderStars,
  releasePromotionClaim,
  reservePromotionClaim,
  type PromotionPrice,
  type StarsEarningTerms,
} from './benefits.js'
import { readOwnedHold } from './repository.js'

export interface CheckoutQuoteInput {
  holdId: string
  locale: string
  tickets: Array<{ ticketClass: string; quantity: number }>
  concessions: Array<{ code: string; quantity: number }>
  promotionCode?: string
  starsToRedeem?: number
}

interface HoldSnapshot {
  id: string
  owner_id: string
  session_id: string
  layout_version: number
  status: 'active' | 'released' | 'expired' | 'confirmed'
  expires_at: Date
  is_expired: boolean
  seat_ids: string[]
}

interface SnapshotLine {
  kind: 'ticket' | 'fee' | 'concession' | 'discount'
  itemCode: string
  label: string
  quantity: number
  unitAmount: bigint
  totalAmount: bigint
  currency: string
  sourceSnapshot: Record<string, unknown>
}

interface StoredLine {
  kind: SnapshotLine['kind']
  item_code: string
  label: string
  quantity: number
  unit_amount: string
  total_amount: string
  currency: string
}

interface QuoteRow {
  id: string
  owner_id: string
  hold_id: string
  session_id: string
  layout_version: number
  session_version: number
  cinema_quote_id: string
  status: 'active' | 'used'
  expires_at: Date
  total_amount: string
  currency: string
}

interface OrderRow {
  id: string
  owner_id: string
  hold_id: string
  quote_id: string
  session_id: string
  layout_version: number
  session_version: number
  status: 'awaiting_payment' | 'cancelled' | 'expired' | 'paid' | 'confirmed' | 'reconciliation'
  total_amount: string
  currency: string
  expires_at?: Date
}

export interface PersistedQuote {
  id: string
  holdId: string
  sessionId: string
  layoutVersion: number
  sessionVersion: number
  status: QuoteRow['status']
  expiresAt: string
  totalAmount: number
  currency: string
  lines: Array<{
    kind: SnapshotLine['kind']
    itemCode: string
    label: string
    quantity: number
    unitAmount: number
    totalAmount: number
    currency: string
  }>
}

export interface PersistedOrder {
  id: string
  holdId: string
  quoteId: string
  sessionId: string
  layoutVersion: number
  sessionVersion: number
  status: OrderRow['status']
  expiresAt: string
  totalAmount: number
  currency: string
  seatIds: string[]
  lines: PersistedQuote['lines']
  benefitsStatus: string
}

export function checkoutQuoteFingerprint(input: CheckoutQuoteInput): string {
  const normalized = {
    holdId: input.holdId,
    locale: input.locale,
    tickets: [...input.tickets].sort((left, right) =>
      left.ticketClass.localeCompare(right.ticketClass),
    ),
    concessions: [...input.concessions].sort((left, right) => left.code.localeCompare(right.code)),
    promotionCode: input.promotionCode?.trim().toUpperCase(),
    starsToRedeem: input.starsToRedeem,
  }
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex')
}

export function orderRequestFingerprint(quoteId: string): string {
  return createHash('sha256').update(JSON.stringify({ quoteId })).digest('hex')
}

export async function existingCheckoutQuote(
  pool: Pool,
  ownerId: string,
  idempotencyKey: string,
): Promise<{ id: string; fingerprint: string; isExpired: boolean } | null> {
  const result = await pool.query<{
    id: string
    request_fingerprint: string
    is_expired: boolean
  }>(
    'select id, request_fingerprint, expires_at <= clock_timestamp() as is_expired from booking.checkout_quotes ' +
      'where owner_id = $1 and idempotency_key = $2',
    [ownerId, idempotencyKey],
  )
  const row = result.rows[0]
  return row
    ? { id: row.id, fingerprint: row.request_fingerprint, isExpired: row.is_expired }
    : null
}

export async function existingOrder(
  pool: Pool,
  ownerId: string,
  idempotencyKey: string,
): Promise<{ id: string; fingerprint: string } | null> {
  const result = await pool.query<{ id: string; request_fingerprint: string }>(
    'select id, request_fingerprint from booking.orders ' +
      'where owner_id = $1 and idempotency_key = $2',
    [ownerId, idempotencyKey],
  )
  const row = result.rows[0]
  return row ? { id: row.id, fingerprint: row.request_fingerprint } : null
}

export async function readHoldForCheckout(
  pool: Pool,
  holdId: string,
  ownerId: string,
): Promise<HoldSnapshot | null> {
  const owned = await readOwnedHold(pool, holdId, ownerId)
  if (!owned) return null
  const result = await pool.query<Omit<HoldSnapshot, 'seat_ids'>>(
    'select id, owner_id, session_id, layout_version, status, expires_at, expires_at <= clock_timestamp() as is_expired ' +
      'from booking.seat_holds where id = $1 and owner_id = $2',
    [holdId, ownerId],
  )
  const hold = result.rows[0]
  if (!hold) return null
  return { ...hold, seat_ids: owned.seatIds }
}

/** Customer-facing list of concessions that checkout can currently price (one row per code). */
export async function listAvailableConcessions(
  pool: Pool,
  locale: string,
): Promise<Array<{ code: string; label: string; amount: number; currency: string }>> {
  const result = await pool.query<{
    code: string
    label: string
    amount: string
    currency: string
  }>(
    `select distinct on (code) code, label, amount::text as amount, currency::text as currency
     from booking.concession_prices
     where status = 'published' and locale = any($1::text[])
       and valid_from <= clock_timestamp()
       and (valid_until is null or valid_until > clock_timestamp())
     order by code, (locale = $2) desc, version desc`,
    [[...new Set([locale, 'vi'])], locale],
  )
  return result.rows
    .map((row) => ({
      code: row.code,
      label: row.label,
      amount: Number(row.amount),
      currency: row.currency.trim(),
    }))
    .sort(
      (left, right) => left.amount - right.amount || left.label.localeCompare(right.label, 'vi'),
    )
}

export async function publishedConcessionPrices(
  pool: Pool,
  codes: string[],
  locale: string,
): Promise<
  Array<{
    id: string
    code: string
    locale: string
    version: number
    label: string
    amount: string
    currency: string
    valid_from: Date
    valid_until: Date | null
    source_owner: string
    source_reference: string
  }>
> {
  if (!codes.length) return []
  const result = await pool.query<{
    id: string
    code: string
    locale: string
    version: number
    label: string
    amount: string
    currency: string
    valid_from: Date
    valid_until: Date | null
    source_owner: string
    source_reference: string
  }>(
    'select id, code, locale, version, label, amount::text as amount, currency::text as currency, ' +
      'valid_from, valid_until, source_owner, source_reference ' +
      'from booking.concession_prices where code = any($1::text[]) and locale = any($2::text[]) ' +
      "and status = 'published' and valid_from <= clock_timestamp() " +
      'and (valid_until is null or valid_until > clock_timestamp()) ' +
      'order by code, locale, version',
    [codes, [...new Set([locale, 'vi'])]],
  )
  return result.rows
}

export function buildCheckoutLines(
  input: CheckoutQuoteInput,
  cinemaQuote: CinemaPriceQuote,
  prices: Awaited<ReturnType<typeof publishedConcessionPrices>>,
  benefits: {
    promotion?: PromotionPrice
    starsMinorPerPoint?: number
    starsCurrency?: string
    availableStars?: bigint
  } = {},
): { lines: SnapshotLine[]; totalAmount: bigint; currency: string; expiresAt: number | null } {
  const selectionByClass = new Map(input.tickets.map((item) => [item.ticketClass, item.quantity]))
  if (cinemaQuote.lines.length !== input.tickets.length) {
    throw new HttpError(
      503,
      'CINEMA_RESPONSE_INVALID',
      'The ticket price is temporarily unavailable.',
    )
  }
  const priceVersions = cinemaQuote.priceVersions
  const lines: SnapshotLine[] = []
  let concessionExpiry: number | null = null
  const ticketSource = {
    cinemaQuoteId: cinemaQuote.id,
    sessionId: cinemaQuote.sessionId,
    sessionVersion: cinemaQuote.sessionVersion,
    priceVersions,
  }

  for (const ticket of cinemaQuote.lines) {
    if (selectionByClass.get(ticket.ticketClass) !== ticket.quantity) {
      throw new HttpError(
        503,
        'CINEMA_RESPONSE_INVALID',
        'The ticket price is temporarily unavailable.',
      )
    }
    selectionByClass.delete(ticket.ticketClass)
    const unitAmount = BigInt(ticket.unitAmount)
    const unitFee = BigInt(ticket.unitFee)
    lines.push({
      kind: 'ticket',
      itemCode: ticket.ticketClass,
      label: ticket.label,
      quantity: ticket.quantity,
      unitAmount,
      totalAmount: unitAmount * BigInt(ticket.quantity),
      currency: ticket.currency,
      sourceSnapshot: ticketSource,
    })
    if (unitFee > 0n) {
      lines.push({
        kind: 'fee',
        itemCode: 'ticket-fee:' + ticket.ticketClass,
        label: 'Ticket service fee',
        quantity: ticket.quantity,
        unitAmount: unitFee,
        totalAmount: unitFee * BigInt(ticket.quantity),
        currency: ticket.currency,
        sourceSnapshot: ticketSource,
      })
    }
  }
  if (selectionByClass.size) {
    throw new HttpError(
      503,
      'CINEMA_RESPONSE_INVALID',
      'The ticket price is temporarily unavailable.',
    )
  }

  const priceByCode = new Map<string, typeof prices>()
  for (const price of prices) {
    priceByCode.set(price.code, [...(priceByCode.get(price.code) ?? []), price])
  }
  for (const requested of input.concessions) {
    const candidates = priceByCode.get(requested.code) ?? []
    const exact = candidates.filter((price) => price.locale === input.locale)
    const selected = exact.length ? exact : candidates.filter((price) => price.locale === 'vi')
    if (!selected.length) {
      throw new HttpError(
        409,
        'CONCESSION_UNAVAILABLE',
        'An approved price is not available for this concession.',
      )
    }
    if (selected.length !== 1) {
      throw new HttpError(
        409,
        'CONCESSION_PRICE_AMBIGUOUS',
        'The concession price is not available for checkout.',
      )
    }
    const price = selected[0]!
    if (price.currency.trim() !== cinemaQuote.currency) {
      throw new HttpError(409, 'CURRENCY_MISMATCH', 'Selected items use different currencies.')
    }
    const unitAmount = BigInt(price.amount)
    if (price.valid_until) {
      const priceExpiry = price.valid_until.getTime()
      concessionExpiry =
        concessionExpiry === null ? priceExpiry : Math.min(concessionExpiry, priceExpiry)
    }
    lines.push({
      kind: 'concession',
      itemCode: price.code,
      label: price.label,
      quantity: requested.quantity,
      unitAmount,
      totalAmount: unitAmount * BigInt(requested.quantity),
      currency: price.currency.trim(),
      sourceSnapshot: {
        priceId: price.id,
        version: price.version,
        locale: price.locale,
        validFrom: price.valid_from.toISOString(),
        validUntil: price.valid_until?.toISOString() ?? null,
        sourceOwner: price.source_owner,
        sourceReference: price.source_reference,
      },
    })
  }

  const ticketSubtotal = lines
    .filter((line) => line.kind === 'ticket')
    .reduce((total, line) => total + line.totalAmount, 0n)
  if (benefits.promotion && input.promotionCode) {
    if (benefits.promotion.currency.trim() !== cinemaQuote.currency) {
      throw new HttpError(409, 'CURRENCY_MISMATCH', 'The promotion uses a different currency.')
    }
    const amount = promotionDiscountAmount(benefits.promotion, ticketSubtotal)
    lines.push({
      kind: 'discount',
      itemCode: 'promotion:' + benefits.promotion.id,
      label: benefits.promotion.label,
      quantity: 1,
      unitAmount: amount,
      totalAmount: -amount,
      currency: cinemaQuote.currency,
      sourceSnapshot: {
        benefitType: 'promotion',
        campaignId: benefits.promotion.id,
        version: benefits.promotion.version,
        discountType: benefits.promotion.discount_type,
        discountValue: benefits.promotion.discount_value,
        maximumDiscount: benefits.promotion.maximum_discount,
        appliedAmount: amount.toString(),
      },
    })
  }
  if (input.starsToRedeem !== undefined) {
    if (input.promotionCode) {
      throw new HttpError(
        409,
        'BENEFIT_COMBINATION_UNAVAILABLE',
        'Choose one benefit for this checkout.',
      )
    }
    if (
      benefits.starsMinorPerPoint === undefined ||
      benefits.starsCurrency !== cinemaQuote.currency ||
      benefits.availableStars === undefined ||
      BigInt(input.starsToRedeem) > benefits.availableStars
    ) {
      throw new HttpError(409, 'STARS_UNAVAILABLE', 'Stars are not available for this checkout.')
    }
    const amount = BigInt(input.starsToRedeem) * BigInt(benefits.starsMinorPerPoint)
    if (amount <= 0n || amount > ticketSubtotal || !Number.isSafeInteger(Number(amount))) {
      throw new HttpError(
        409,
        'STARS_REDEMPTION_INVALID',
        'The requested Stars amount is unavailable.',
      )
    }
    lines.push({
      kind: 'discount',
      itemCode: 'stars-redemption',
      label: 'Stars redemption',
      quantity: 1,
      unitAmount: amount,
      totalAmount: -amount,
      currency: cinemaQuote.currency,
      sourceSnapshot: {
        benefitType: 'stars',
        points: input.starsToRedeem,
        minorPerPoint: benefits.starsMinorPerPoint,
        appliedAmount: amount.toString(),
      },
    })
  }

  const totalAmount = lines.reduce((total, line) => total + line.totalAmount, 0n)
  if (!Number.isSafeInteger(Number(totalAmount))) {
    throw new HttpError(409, 'PRICE_INVALID', 'The checkout total is outside the supported range.')
  }
  if (lines.some((line) => line.currency !== cinemaQuote.currency)) {
    throw new HttpError(409, 'CURRENCY_MISMATCH', 'Selected items use different currencies.')
  }
  return {
    lines,
    totalAmount,
    currency: cinemaQuote.currency,
    expiresAt: concessionExpiry,
  }
}

export async function createCheckoutQuote(
  pool: Pool,
  ownerId: string,
  idempotencyKey: string,
  fingerprint: string,
  input: CheckoutQuoteInput,
  cinemaQuote: CinemaPriceQuote,
  built: ReturnType<typeof buildCheckoutLines>,
): Promise<{ quote: PersistedQuote; replay: boolean }> {
  return inTransaction(pool, async (client) => {
    await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
      'checkout-quote:' + ownerId + ':' + idempotencyKey,
    ])
    const existing = await client.query<
      QuoteRow & { request_fingerprint: string; is_expired: boolean }
    >(
      'select *, expires_at <= clock_timestamp() as is_expired from booking.checkout_quotes ' +
        'where owner_id = $1 and idempotency_key = $2',
      [ownerId, idempotencyKey],
    )
    if (existing.rows[0]) {
      if (existing.rows[0].request_fingerprint !== fingerprint) {
        throw new HttpError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This idempotency key was used for a different checkout quote.',
        )
      }
      if (existing.rows[0].is_expired) {
        throw new HttpError(409, 'QUOTE_EXPIRED', 'Request a new checkout quote.')
      }
      return { quote: await quoteResponse(client, existing.rows[0].id, ownerId), replay: true }
    }

    const hold = await lockActiveHold(client, input.holdId, ownerId)
    if (!hold) throw new HttpError(404, 'HOLD_NOT_FOUND', 'The requested seat hold was not found.')
    assertHoldCanCheckout(hold, cinemaQuote.sessionId)
    const databaseClock = await client.query<{ now: Date }>('select clock_timestamp() as now')
    const now = databaseClock.rows[0]!.now.getTime()
    if (new Date(cinemaQuote.expiresAt).getTime() <= now) {
      throw new HttpError(409, 'QUOTE_EXPIRED', 'Request a new checkout quote.')
    }
    if (input.tickets.reduce((sum, ticket) => sum + ticket.quantity, 0) !== hold.seat_ids.length) {
      throw new HttpError(
        409,
        'TICKET_COUNT_MISMATCH',
        'Ticket quantities must match the seats in the active hold.',
      )
    }
    const expiresAt = new Date(
      Math.min(
        new Date(cinemaQuote.expiresAt).getTime(),
        hold.expires_at.getTime(),
        built.expiresAt ?? Number.POSITIVE_INFINITY,
      ),
    )
    if (expiresAt.getTime() <= now) {
      throw new HttpError(
        409,
        'CONCESSION_PRICE_EXPIRED',
        'A selected price expired before checkout.',
      )
    }
    const inserted = await client.query<QuoteRow>(
      'insert into booking.checkout_quotes ' +
        '(owner_id, hold_id, session_id, layout_version, session_version, cinema_quote_id, ' +
        'idempotency_key, request_fingerprint, expires_at, total_amount, currency) ' +
        'values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) returning *',
      [
        ownerId,
        hold.id,
        hold.session_id,
        hold.layout_version,
        cinemaQuote.sessionVersion,
        cinemaQuote.id,
        idempotencyKey,
        fingerprint,
        expiresAt,
        built.totalAmount.toString(),
        built.currency,
      ],
    )
    const quote = inserted.rows[0]!
    await insertSnapshotLines(client, 'checkout_quote_lines', 'quote_id', quote.id, built.lines)
    return { quote: await quoteResponse(client, quote.id, ownerId), replay: false }
  })
}

export async function readOwnedCheckoutQuote(
  pool: Pool,
  quoteId: string,
  ownerId: string,
): Promise<PersistedQuote | null> {
  const client = await pool.connect()
  try {
    const result = await client.query<QuoteRow>(
      'select * from booking.checkout_quotes where id = $1 and owner_id = $2',
      [quoteId, ownerId],
    )
    if (!result.rows[0]) return null
    return quoteResponse(client, quoteId, ownerId)
  } finally {
    client.release()
  }
}

export async function checkoutQuoteExpired(
  pool: Pool,
  quoteId: string,
  ownerId: string,
): Promise<boolean> {
  const result = await pool.query<{ is_expired: boolean }>(
    'select expires_at <= clock_timestamp() as is_expired from booking.checkout_quotes ' +
      'where id = $1 and owner_id = $2',
    [quoteId, ownerId],
  )
  return result.rows[0]?.is_expired ?? true
}

export async function readCheckoutQuoteForOrder(
  pool: Pool,
  quoteId: string,
  ownerId: string,
): Promise<(PersistedQuote & { cinemaQuoteId: string; isExpired: boolean }) | null> {
  const result = await pool.query<QuoteRow & { is_expired: boolean }>(
    'select *, expires_at <= clock_timestamp() as is_expired from booking.checkout_quotes ' +
      'where id = $1 and owner_id = $2',
    [quoteId, ownerId],
  )
  const quote = result.rows[0]
  if (!quote) return null
  const response = await readOwnedCheckoutQuote(pool, quoteId, ownerId)
  return response
    ? { ...response, cinemaQuoteId: quote.cinema_quote_id, isExpired: quote.is_expired }
    : null
}

export async function readOwnedOrder(
  pool: Pool,
  orderId: string,
  ownerId: string,
): Promise<PersistedOrder | null> {
  const result = await pool.query<{
    status: OrderRow['status']
    expires_at: Date
    is_expired: boolean
  }>(
    'select order_row.status, hold.expires_at, hold.expires_at <= clock_timestamp() as is_expired ' +
      'from booking.orders order_row ' +
      'join booking.seat_holds hold on hold.id = order_row.hold_id ' +
      'where order_row.id = $1 and order_row.owner_id = $2',
    [orderId, ownerId],
  )
  const row = result.rows[0]
  if (!row) return null
  if (row.status === 'awaiting_payment' && row.is_expired) {
    return cancelOwnedOrder(pool, orderId, ownerId)
  }
  const client = await pool.connect()
  try {
    return orderResponse(client, orderId, ownerId)
  } finally {
    client.release()
  }
}

export interface OwnedOrderSummary {
  id: string
  sessionId: string
  status: OrderRow['status']
  totalAmount: number
  currency: string
  createdAt: string
  expiresAt: string
  seatIds: string[]
  lines: PersistedQuote['lines']
}

/** A customer's tickets, newest first. Abandoned, cancelled and expired orders hold no seats. */
export async function listOwnedOrders(
  pool: Pool,
  ownerId: string,
  query: { cursor?: string; limit: number },
): Promise<OwnedOrderSummary[]> {
  const result = await pool.query<OrderRow & { created_at: Date; expires_at: Date }>(
    'select order_row.*, hold.expires_at from booking.orders order_row ' +
      'join booking.seat_holds hold on hold.id = order_row.hold_id ' +
      'where order_row.owner_id = $1 ' +
      "and (order_row.status in ('paid', 'confirmed', 'reconciliation') " +
      "or (order_row.status = 'awaiting_payment' and hold.expires_at > clock_timestamp())) " +
      'and ($2::uuid is null or (order_row.created_at, order_row.id) < ' +
      '(select created_at, id from booking.orders where id = $2 and owner_id = $1)) ' +
      'order by order_row.created_at desc, order_row.id desc limit $3',
    [ownerId, query.cursor ?? null, query.limit],
  )
  if (!result.rows.length) return []
  const [seats, lines] = await Promise.all([
    pool.query<{ hold_id: string; seat_id: string }>(
      'select hold_id, seat_id from booking.hold_seats where hold_id = any($1::uuid[]) order by seat_id',
      [result.rows.map((order) => order.hold_id)],
    ),
    pool.query<StoredLine & { order_id: string }>(
      'select order_id, kind, item_code, label, quantity, unit_amount::text, total_amount::text, ' +
        'currency::text from booking.order_lines where order_id = any($1::uuid[]) order by id',
      [result.rows.map((order) => order.id)],
    ),
  ])
  return result.rows.map((order) => ({
    id: order.id,
    sessionId: order.session_id,
    status: order.status,
    totalAmount: safeAmount(order.total_amount),
    currency: order.currency.trim(),
    createdAt: order.created_at.toISOString(),
    expiresAt: order.expires_at.toISOString(),
    seatIds: seats.rows.filter((row) => row.hold_id === order.hold_id).map((row) => row.seat_id),
    lines: lines.rows.filter((row) => row.order_id === order.id).map(toPublicLine),
  }))
}

export async function createBookingOrder(
  pool: Pool,
  ownerId: string,
  idempotencyKey: string,
  quoteId: string,
  cinemaQuote: CinemaPriceQuote,
): Promise<{ order: PersistedOrder; replay: boolean }> {
  const fingerprint = orderRequestFingerprint(quoteId)
  const result = await inTransaction(pool, async (client) => {
    await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
      'booking-order:' + ownerId + ':' + idempotencyKey,
    ])
    const prior = await client.query<OrderRow & { request_fingerprint: string }>(
      'select * from booking.orders where owner_id = $1 and idempotency_key = $2',
      [ownerId, idempotencyKey],
    )
    if (prior.rows[0]) {
      if (prior.rows[0].request_fingerprint !== fingerprint) {
        throw new HttpError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This idempotency key was used for a different order.',
        )
      }
      return { order: await orderResponse(client, prior.rows[0].id, ownerId), replay: true }
    }

    const quoteSummary = await client.query<QuoteRow & { is_expired: boolean }>(
      'select *, expires_at <= clock_timestamp() as is_expired from booking.checkout_quotes ' +
        'where id = $1 and owner_id = $2',
      [quoteId, ownerId],
    )
    const summary = quoteSummary.rows[0]
    if (!summary) throw new HttpError(404, 'QUOTE_NOT_FOUND', 'The checkout quote was not found.')

    const holdResult = await client.query<HoldSnapshot>(
      'select id, owner_id, session_id, layout_version, status, expires_at, ' +
        'expires_at <= clock_timestamp() as is_expired, array[]::text[] as seat_ids ' +
        'from booking.seat_holds where id = $1 and owner_id = $2 for update',
      [summary.hold_id, ownerId],
    )
    const hold = holdResult.rows[0]
    if (!hold) throw new HttpError(404, 'HOLD_NOT_FOUND', 'The requested seat hold was not found.')
    hold.is_expired = await databaseHoldExpired(client, hold.id)
    if (hold.status === 'active' && hold.is_expired) {
      await expireHoldInTransaction(client, hold.id)
      return { failure: 'HOLD_EXPIRED' as const }
    }
    if (hold.status !== 'active') {
      return { failure: 'HOLD_UNAVAILABLE' as const }
    }

    const quoteResult = await client.query<QuoteRow & { is_expired: boolean }>(
      'select *, expires_at <= clock_timestamp() as is_expired from booking.checkout_quotes ' +
        'where id = $1 and owner_id = $2 for update',
      [quoteId, ownerId],
    )
    const quote = quoteResult.rows[0]
    if (!quote || quote.hold_id !== hold.id) {
      throw new HttpError(404, 'QUOTE_NOT_FOUND', 'The checkout quote was not found.')
    }
    if (quote.status !== 'active') {
      return { failure: 'QUOTE_ALREADY_USED' as const }
    }
    quote.is_expired = await databaseQuoteExpired(client, quote.id)
    if (quote.is_expired) {
      return { failure: 'QUOTE_EXPIRED' as const }
    }
    if (
      quote.cinema_quote_id !== cinemaQuote.id ||
      quote.session_id !== cinemaQuote.sessionId ||
      quote.session_version !== cinemaQuote.sessionVersion ||
      quote.expires_at.getTime() > new Date(cinemaQuote.expiresAt).getTime()
    ) {
      return { failure: 'QUOTE_INVALID' as const }
    }

    const existingForHold = await client.query<{ id: string }>(
      'select id from booking.orders where hold_id = $1 for update',
      [hold.id],
    )
    if (existingForHold.rows[0]) {
      throw new HttpError(409, 'HOLD_ALREADY_ORDERED', 'This seat hold already has an order.')
    }

    const heldSeats = await client.query<{ seat_id: string }>(
      'select link.seat_id from booking.hold_seats link ' +
        'join booking.seat_inventory inventory on inventory.session_id = link.session_id ' +
        'and inventory.layout_version = link.layout_version and inventory.seat_id = link.seat_id ' +
        "where link.hold_id = $1 and inventory.state = 'held' and inventory.current_hold_id = $1 " +
        'order by link.seat_id for update of inventory',
      [hold.id],
    )
    if (!heldSeats.rowCount) return { failure: 'HOLD_UNAVAILABLE' as const }

    const linesResult = await client.query<
      StoredLine & { source_snapshot: Record<string, unknown> }
    >(
      'select kind, item_code, label, quantity, unit_amount::text, total_amount::text, currency::text, ' +
        'source_snapshot from booking.checkout_quote_lines where quote_id = $1 order by id',
      [quote.id],
    )
    const lines = linesResult.rows
    const total = lines.reduce((sum, line) => sum + BigInt(line.total_amount), 0n)
    const ticketCount = lines
      .filter((line) => line.kind === 'ticket')
      .reduce((sum, line) => sum + line.quantity, 0)
    const cinemaTicketTotal = lines
      .filter((line) => line.kind === 'ticket' || line.kind === 'fee')
      .reduce((sum, line) => sum + BigInt(line.total_amount), 0n)
    if (
      total.toString() !== quote.total_amount ||
      BigInt(quote.total_amount) !== total ||
      lines.some((line) => line.currency.trim() !== quote.currency.trim()) ||
      ticketCount !== heldSeats.rowCount ||
      cinemaTicketTotal !== BigInt(cinemaQuote.totalAmount)
    ) {
      throw new HttpError(
        409,
        'QUOTE_INVALID',
        'The checkout quote no longer matches the active hold.',
      )
    }

    const inserted = await client.query<OrderRow>(
      'insert into booking.orders ' +
        '(owner_id, hold_id, quote_id, idempotency_key, request_fingerprint, session_id, ' +
        'layout_version, session_version, total_amount, currency) ' +
        'values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) ' +
        'returning id',
      [
        ownerId,
        hold.id,
        quote.id,
        idempotencyKey,
        fingerprint,
        hold.session_id,
        hold.layout_version,
        quote.session_version,
        total.toString(),
        quote.currency,
      ],
    )
    const orderId = inserted.rows[0]!.id
    await client.query(
      'insert into booking.order_lines ' +
        '(order_id, kind, item_code, label, quantity, unit_amount, total_amount, currency, source_snapshot) ' +
        'select $1, kind, item_code, label, quantity, unit_amount, total_amount, currency, source_snapshot ' +
        'from booking.checkout_quote_lines where quote_id = $2',
      [orderId, quote.id],
    )
    const promotionLine = lines.find(
      (line) => line.kind === 'discount' && line.source_snapshot.benefitType === 'promotion',
    )
    if (promotionLine) {
      const campaignId = promotionLine.source_snapshot.campaignId
      const version = promotionLine.source_snapshot.version
      if (typeof campaignId !== 'string' || typeof version !== 'number') {
        throw new HttpError(409, 'PROMOTION_UNAVAILABLE', 'This promotion is no longer available.')
      }
      await reservePromotionClaim(client, {
        campaignId,
        version,
        orderId,
        ownerId,
        amount: -BigInt(promotionLine.total_amount),
        currency: promotionLine.currency.trim(),
      })
    }

    const starsLine = lines.find(
      (line) => line.kind === 'discount' && line.source_snapshot.benefitType === 'stars',
    )
    if (starsLine) {
      const points = starsLine.source_snapshot.points
      if (typeof points !== 'number' || !Number.isInteger(points) || points < 1) {
        throw new HttpError(409, 'STARS_REDEMPTION_INVALID', 'The Stars selection is unavailable.')
      }
      await client.query(
        'insert into booking.order_star_operations (order_id, owner_id, points) ' +
          'values ($1, $2, $3)',
        [orderId, ownerId, points],
      )
      await client.query(
        'insert into booking.hold_events_outbox (aggregate_id, event_type, payload) ' +
          "values ($1, 'stars.reserve', jsonb_build_object('orderId', $2, 'userId', $3, 'points', $4))",
        [hold.id, orderId, ownerId, points],
      )
    }
    await client.query(
      "update booking.checkout_quotes set status = 'used', updated_at = now() where id = $1",
      [quote.id],
    )
    await insertOrderOutboxEvent(client, orderId, 'order.created')
    return { order: await orderResponse(client, orderId, ownerId), replay: false }
  })

  if ('failure' in result) {
    const details =
      result.failure === 'HOLD_EXPIRED'
        ? ['HOLD_EXPIRED', 'The seat hold expired before checkout completed.']
        : result.failure === 'HOLD_UNAVAILABLE'
          ? ['HOLD_UNAVAILABLE', 'The seat hold is no longer available.']
          : result.failure === 'QUOTE_ALREADY_USED'
            ? ['QUOTE_ALREADY_USED', 'This checkout quote has already been used.']
            : result.failure === 'QUOTE_EXPIRED'
              ? ['QUOTE_EXPIRED', 'Request a new checkout quote.']
              : ['QUOTE_INVALID', 'The checkout quote no longer matches the active hold.']
    const [code, message] = details
    throw new HttpError(409, code, message)
  }
  return result
}

export async function cancelOwnedOrder(
  pool: Pool,
  orderId: string,
  ownerId: string,
): Promise<PersistedOrder | null> {
  const visible = await pool.query<{ hold_id: string }>(
    'select hold_id from booking.orders where id = $1 and owner_id = $2',
    [orderId, ownerId],
  )
  if (!visible.rows[0]) return null

  return inTransaction(pool, async (client) => {
    const holdResult = await client.query<HoldSnapshot>(
      'select id, owner_id, session_id, layout_version, status, expires_at, ' +
        'expires_at <= clock_timestamp() as is_expired, array[]::text[] as seat_ids ' +
        'from booking.seat_holds where id = $1 and owner_id = $2 for update',
      [visible.rows[0]!.hold_id, ownerId],
    )
    const hold = holdResult.rows[0]
    if (!hold) return null
    hold.is_expired = await databaseHoldExpired(client, hold.id)
    if (hold.status === 'active' && hold.is_expired) {
      await expireHoldInTransaction(client, hold.id)
    }
    const orderResult = await client.query<OrderRow>(
      'select * from booking.orders where id = $1 and owner_id = $2 for update',
      [orderId, ownerId],
    )
    const order = orderResult.rows[0]
    if (!order) return null
    if (order.status === 'awaiting_payment' && hold.status === 'active') {
      const updated = await client.query<{ id: string; hold_id: string }>(
        "update booking.orders set status = 'cancelled', updated_at = now() " +
          "where id = $1 and status = 'awaiting_payment' returning id, hold_id",
        [orderId],
      )
      if (updated.rows[0]) {
        await client.query(
          "update booking.seat_holds set status = 'released', updated_at = now() " +
            "where id = $1 and status = 'active'",
          [hold.id],
        )
        await releaseInventory(client, hold.id)
        await releasePromotionClaim(client, orderId)
        await releaseOrderStars(client, orderId)
        await insertHoldOutboxEvent(client, hold.id, 'seat_hold.released')
        await insertOrderOutboxEvent(client, orderId, 'order.cancelled')
      }
    } else if (order.status === 'awaiting_payment' && hold.status === 'released') {
      await client.query(
        "update booking.orders set status = 'cancelled', updated_at = now() where id = $1",
        [orderId],
      )
      await releasePromotionClaim(client, orderId)
      await releaseOrderStars(client, orderId)
      await insertOrderOutboxEvent(client, orderId, 'order.cancelled')
    } else if (order.status === 'awaiting_payment' && hold.status === 'expired') {
      await client.query(
        "update booking.orders set status = 'expired', updated_at = now() where id = $1",
        [orderId],
      )
      await releasePromotionClaim(client, orderId)
      await releaseOrderStars(client, orderId)
      await insertOrderOutboxEvent(client, orderId, 'order.expired')
    } else if (!['cancelled', 'expired'].includes(order.status)) {
      throw new HttpError(409, 'ORDER_CANNOT_CANCEL', 'This order can no longer be cancelled.')
    }
    return orderResponse(client, orderId, ownerId)
  })
}

export interface PaymentConfirmation {
  amount: number
  currency: string
}

/**
 * Applies a provider-verified successful payment to an order (called only by the Payments
 * service). While the seat hold is still active the hold is confirmed, its seats become sold,
 * reserved promotion/Stars benefits are captured and the order is confirmed. If the hold has
 * already expired or the order was closed, the seats can no longer be guaranteed: the order is
 * moved to reconciliation so staff can refund or rebook it. Idempotent for repeated callbacks.
 */
export async function confirmPaidOrder(
  pool: Pool,
  orderId: string,
  ownerId: string,
  payment: PaymentConfirmation,
  earning: StarsEarningTerms,
): Promise<{ outcome: 'confirmed' | 'reconciliation'; order: PersistedOrder } | null> {
  const visible = await pool.query<{ hold_id: string }>(
    'select hold_id from booking.orders where id = $1 and owner_id = $2',
    [orderId, ownerId],
  )
  if (!visible.rows[0]) return null

  return inTransaction(pool, async (client) => {
    // Same lock order as cancellation: hold first, then order.
    const holdResult = await client.query<{ id: string; status: HoldSnapshot['status'] }>(
      'select id, status from booking.seat_holds where id = $1 and owner_id = $2 for update',
      [visible.rows[0]!.hold_id, ownerId],
    )
    const hold = holdResult.rows[0]
    if (!hold) return null
    const orderResult = await client.query<OrderRow>(
      'select * from booking.orders where id = $1 and owner_id = $2 for update',
      [orderId, ownerId],
    )
    const order = orderResult.rows[0]
    if (!order) return null
    if (
      BigInt(order.total_amount) !== BigInt(payment.amount) ||
      order.currency.trim() !== payment.currency
    ) {
      throw new HttpError(409, 'PAYMENT_AMOUNT_MISMATCH', 'The payment does not match the order.')
    }

    if (order.status === 'confirmed' || order.status === 'paid') {
      return { outcome: 'confirmed' as const, order: await orderResponse(client, orderId, ownerId) }
    }
    if (order.status === 'reconciliation') {
      return {
        outcome: 'reconciliation' as const,
        order: await orderResponse(client, orderId, ownerId),
      }
    }

    if (order.status === 'awaiting_payment' && hold.status === 'active') {
      if (!(await databaseHoldExpired(client, hold.id))) {
        await client.query(
          "update booking.seat_holds set status = 'confirmed', updated_at = now() " +
            "where id = $1 and status = 'active'",
          [hold.id],
        )
        await client.query(
          "update booking.orders set status = 'paid', updated_at = now() where id = $1",
          [orderId],
        )
        const sold = await client.query(
          "update booking.seat_inventory set state = 'sold', sold_order_id = $2, " +
            'current_hold_id = null, hold_expires_at = null, updated_at = now() ' +
            "where current_hold_id = $1 and state = 'held'",
          [hold.id, orderId],
        )
        const linked = await client.query<{ count: number }>(
          'select count(*)::integer as count from booking.hold_seats where hold_id = $1',
          [hold.id],
        )
        if (!sold.rowCount || sold.rowCount !== linked.rows[0]!.count) {
          throw new Error('Confirmed hold does not own every linked seat')
        }
        await queueOrderBenefitsCapture(client, orderId)
        const stars = earnedStars(earning, BigInt(order.total_amount), order.currency.trim())
        await queueOrderStarsEarning(client, orderId, stars)
        await client.query(
          "update booking.orders set status = 'confirmed', updated_at = now() where id = $1",
          [orderId],
        )
        await insertOrderOutboxEvent(client, orderId, 'order.confirmed')
        await queueTicketEmail(client, orderId, stars)
        return {
          outcome: 'confirmed' as const,
          order: await orderResponse(client, orderId, ownerId),
        }
      }
      // The payment arrived after the hold deadline: expire it (releases seats and benefits).
      await expireHoldInTransaction(client, hold.id)
    }

    const current = await client.query<{ status: OrderRow['status'] }>(
      'select status from booking.orders where id = $1',
      [orderId],
    )
    if (current.rows[0]!.status === 'awaiting_payment') {
      await releasePromotionClaim(client, orderId)
      await releaseOrderStars(client, orderId)
    }
    await client.query(
      "update booking.orders set status = 'reconciliation', updated_at = now() where id = $1",
      [orderId],
    )
    await insertOrderOutboxEvent(client, orderId, 'order.reconciliation')
    return {
      outcome: 'reconciliation' as const,
      order: await orderResponse(client, orderId, ownerId),
    }
  })
}

async function lockActiveHold(
  client: PoolClient,
  holdId: string,
  ownerId: string,
): Promise<HoldSnapshot | null> {
  const result = await client.query<Omit<HoldSnapshot, 'seat_ids'>>(
    'select id, owner_id, session_id, layout_version, status, expires_at, expires_at <= clock_timestamp() as is_expired ' +
      'from booking.seat_holds where id = $1 and owner_id = $2 for update',
    [holdId, ownerId],
  )
  const hold = result.rows[0]
  if (!hold) return null
  hold.is_expired = await databaseHoldExpired(client, hold.id)
  if (hold.status !== 'active' || hold.is_expired) {
    throw new HttpError(409, 'HOLD_UNAVAILABLE', 'The seat hold is no longer available.')
  }
  const seatRows = await client.query<{ seat_id: string }>(
    'select link.seat_id from booking.hold_seats link ' +
      'join booking.seat_inventory inventory on inventory.session_id = link.session_id ' +
      'and inventory.layout_version = link.layout_version and inventory.seat_id = link.seat_id ' +
      "where link.hold_id = $1 and inventory.state = 'held' and inventory.current_hold_id = $1 " +
      'order by link.seat_id for update of inventory',
    [holdId],
  )
  if (!seatRows.rowCount) {
    throw new HttpError(409, 'HOLD_UNAVAILABLE', 'The seat hold is no longer available.')
  }
  return { ...hold, seat_ids: seatRows.rows.map((row) => row.seat_id) }
}

function assertHoldCanCheckout(hold: HoldSnapshot, sessionId: string): void {
  if (hold.status !== 'active' || hold.is_expired || hold.session_id !== sessionId) {
    throw new HttpError(409, 'HOLD_UNAVAILABLE', 'The seat hold is no longer available.')
  }
}

async function quoteResponse(
  client: PoolClient,
  quoteId: string,
  ownerId: string,
): Promise<PersistedQuote> {
  const result = await client.query<QuoteRow>(
    'select * from booking.checkout_quotes where id = $1 and owner_id = $2',
    [quoteId, ownerId],
  )
  const quote = result.rows[0]
  if (!quote) throw new Error('Checkout quote disappeared inside its transaction')
  const lines = await client.query<StoredLine>(
    'select kind, item_code, label, quantity, unit_amount::text, total_amount::text, currency::text ' +
      'from booking.checkout_quote_lines where quote_id = $1 order by id',
    [quoteId],
  )
  return {
    id: quote.id,
    holdId: quote.hold_id,
    sessionId: quote.session_id,
    layoutVersion: quote.layout_version,
    sessionVersion: quote.session_version,
    status: quote.status,
    expiresAt: quote.expires_at.toISOString(),
    totalAmount: safeAmount(quote.total_amount),
    currency: quote.currency.trim(),
    lines: lines.rows.map(toPublicLine),
  }
}

async function orderResponse(
  client: PoolClient,
  orderId: string,
  ownerId: string,
): Promise<PersistedOrder> {
  const result = await client.query<OrderRow>(
    'select order_row.*, hold.expires_at from booking.orders order_row ' +
      'join booking.seat_holds hold on hold.id = order_row.hold_id ' +
      'where order_row.id = $1 and order_row.owner_id = $2',
    [orderId, ownerId],
  )
  const order = result.rows[0]
  if (!order) throw new Error('Order disappeared inside its transaction')
  const [seats, lines, stars] = await Promise.all([
    client.query<{ seat_id: string }>(
      'select seat_id from booking.hold_seats where hold_id = $1 order by seat_id',
      [order.hold_id],
    ),
    client.query<StoredLine>(
      'select kind, item_code, label, quantity, unit_amount::text, total_amount::text, currency::text ' +
        'from booking.order_lines where order_id = $1 order by id',
      [orderId],
    ),
    client.query<{ status: string }>(
      'select status from booking.order_star_operations where order_id = $1',
      [orderId],
    ),
  ])
  return {
    id: order.id,
    holdId: order.hold_id,
    quoteId: order.quote_id,
    sessionId: order.session_id,
    layoutVersion: order.layout_version,
    sessionVersion: order.session_version,
    status: order.status,
    expiresAt: order.expires_at!.toISOString(),
    totalAmount: safeAmount(order.total_amount),
    currency: order.currency.trim(),
    seatIds: seats.rows.map((row) => row.seat_id),
    lines: lines.rows.map(toPublicLine),
    benefitsStatus: stars.rows[0]?.status ?? 'none',
  }
}

function toPublicLine(line: StoredLine): PersistedQuote['lines'][number] {
  return {
    kind: line.kind,
    itemCode: line.item_code,
    label: line.label,
    quantity: line.quantity,
    unitAmount: safeAmount(line.unit_amount),
    totalAmount: safeAmount(line.total_amount),
    currency: line.currency.trim(),
  }
}

async function insertSnapshotLines(
  client: PoolClient,
  table: 'checkout_quote_lines' | 'order_lines',
  foreignKey: 'quote_id' | 'order_id',
  parentId: string,
  lines: SnapshotLine[],
): Promise<void> {
  const snapshots = lines.map((line) => ({
    kind: line.kind,
    itemCode: line.itemCode,
    label: line.label,
    quantity: line.quantity,
    unitAmount: line.unitAmount.toString(),
    totalAmount: line.totalAmount.toString(),
    currency: line.currency,
    sourceSnapshot: line.sourceSnapshot,
  }))
  await client.query(
    'insert into booking.' +
      table +
      ' (' +
      foreignKey +
      ', kind, item_code, label, quantity, unit_amount, total_amount, currency, source_snapshot) ' +
      'select $1, line.kind, line.item_code, line.label, line.quantity, line.unit_amount, ' +
      'line.total_amount, line.currency, line.source_snapshot from jsonb_to_recordset($2::jsonb) as line(' +
      'kind text, item_code text, label text, quantity smallint, unit_amount bigint, ' +
      'total_amount bigint, currency char(3), source_snapshot jsonb)',
    [
      parentId,
      JSON.stringify(
        snapshots.map((line) => ({
          kind: line.kind,
          item_code: line.itemCode,
          label: line.label,
          quantity: line.quantity,
          unit_amount: line.unitAmount,
          total_amount: line.totalAmount,
          currency: line.currency,
          source_snapshot: line.sourceSnapshot,
        })),
      ),
    ],
  )
}

async function databaseHoldExpired(client: PoolClient, holdId: string): Promise<boolean> {
  const result = await client.query<{ is_expired: boolean }>(
    'select expires_at <= clock_timestamp() as is_expired from booking.seat_holds where id = $1',
    [holdId],
  )
  return result.rows[0]?.is_expired ?? true
}

async function databaseQuoteExpired(client: PoolClient, quoteId: string): Promise<boolean> {
  const result = await client.query<{ is_expired: boolean }>(
    'select expires_at <= clock_timestamp() as is_expired from booking.checkout_quotes where id = $1',
    [quoteId],
  )
  return result.rows[0]?.is_expired ?? true
}

async function expireHoldInTransaction(client: PoolClient, holdId: string): Promise<void> {
  const result = await client.query<{ id: string }>(
    "update booking.seat_holds set status = 'expired', updated_at = now() " +
      "where id = $1 and status = 'active' and expires_at <= clock_timestamp() returning id",
    [holdId],
  )
  if (!result.rowCount) return
  await releaseInventory(client, holdId)
  const expiredOrders = await client.query<{ id: string; hold_id: string }>(
    "update booking.orders set status = 'expired', updated_at = now() " +
      "where hold_id = $1 and status = 'awaiting_payment' returning id, hold_id",
    [holdId],
  )
  for (const order of expiredOrders.rows) {
    await releasePromotionClaim(client, order.id)
    await releaseOrderStars(client, order.id)
    await insertOrderOutboxEvent(client, order.id, 'order.expired')
  }
  await insertHoldOutboxEvent(client, holdId, 'seat_hold.expired')
}

async function releaseInventory(client: PoolClient, holdId: string): Promise<void> {
  await client.query(
    "update booking.seat_inventory set state = 'available', current_hold_id = null, " +
      'hold_expires_at = null, updated_at = now() ' +
      "where current_hold_id = $1 and state = 'held'",
    [holdId],
  )
}

async function insertHoldOutboxEvent(
  client: PoolClient,
  holdId: string,
  eventType: 'seat_hold.released' | 'seat_hold.expired',
): Promise<void> {
  await client.query(
    'insert into booking.hold_events_outbox (aggregate_id, event_type, payload) ' +
      "select hold.id, $2, jsonb_build_object('holdId', hold.id, 'sessionId', hold.session_id, " +
      "'seatIds', coalesce((select jsonb_agg(link.seat_id order by link.seat_id) " +
      "from booking.hold_seats link where link.hold_id = hold.id), '[]'::jsonb)) " +
      'from booking.seat_holds hold where hold.id = $1',
    [holdId, eventType],
  )
}

async function insertOrderOutboxEvent(
  client: PoolClient,
  orderId: string,
  eventType:
    | 'order.created'
    | 'order.cancelled'
    | 'order.expired'
    | 'order.confirmed'
    | 'order.reconciliation',
): Promise<void> {
  await client.query(
    'insert into booking.hold_events_outbox (aggregate_id, event_type, payload) ' +
      "select order_row.hold_id, $2, jsonb_build_object('orderId', order_row.id, " +
      "'holdId', order_row.hold_id, 'totalAmount', order_row.total_amount, " +
      "'currency', order_row.currency) from booking.orders order_row where order_row.id = $1",
    [orderId, eventType],
  )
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

function safeAmount(value: string): number {
  const amount = Number(value)
  if (!Number.isSafeInteger(amount)) {
    throw new HttpError(
      500,
      'PRICE_INVALID',
      'A stored checkout amount is outside the supported range.',
    )
  }
  return amount
}
