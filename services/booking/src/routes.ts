import type { Pool } from '@cineverse/database'
import {
  adminBookingOfferQuerySchema,
  bookingOrderListQuerySchema,
  checkoutQuoteRequestSchema,
  createOrderRequestSchema,
  seatHoldRequestSchema,
} from '@cineverse/contracts'
import { HttpError } from '@cineverse/http'
import type { Express, Request } from 'express'
import { requireBookingServiceToken, requireBookingStaff } from './auth.js'
import {
  createCinemaPriceQuote,
  getCinemaPriceQuote,
  getCinemaSessionLayout,
  getCinemaSessionSummaries,
} from './cinema-client.js'
import type { BookingConfig } from './config.js'
import { publishedPromotionByCode } from './benefits.js'
import { getAvailableStars } from './identity-client.js'
import {
  buildCheckoutLines,
  cancelOwnedOrder,
  checkoutQuoteExpired,
  confirmPaidOrder,
  checkoutQuoteFingerprint,
  createBookingOrder,
  createCheckoutQuote,
  existingCheckoutQuote,
  existingOrder,
  listAvailableConcessions,
  listOwnedOrders,
  orderRequestFingerprint,
  publishedConcessionPrices,
  readCheckoutQuoteForOrder,
  readHoldForCheckout,
  readOwnedCheckoutQuote,
  readOwnedOrder,
} from './checkout-repository.js'
import {
  createSeatHold,
  existingHoldFingerprint,
  holdFingerprint,
  readOwnedHold,
  readSessionSeats,
  releaseOwnedHold,
} from './repository.js'
import { listStaffConcessions, listStaffPromotions } from './staff-repository.js'
import { registerBookingStaffRoutes } from './staff-routes.js'

export function registerBookingRoutes(app: Express, pool: Pool, config: BookingConfig): void {
  app.use('/internal/v1/booking', requireBookingServiceToken(config.serviceToken))
  registerBookingStaffRoutes(app, pool, config)

  app.get('/internal/v1/booking/staff/concessions', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseStaffOfferQuery(request)
    await requireBookingStaff(request, response, config, 'booking.offers.read')
    const rows = await listStaffConcessions(pool, query)
    const hasMore = rows.length > query.limit
    const data = rows.slice(0, query.limit)
    response.json({
      data,
      page: { limit: query.limit, nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null },
    })
  })

  app.get('/internal/v1/booking/staff/promotions', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseStaffOfferQuery(request)
    await requireBookingStaff(request, response, config, 'booking.offers.read')
    const rows = await listStaffPromotions(pool, query)
    const hasMore = rows.length > query.limit
    const data = rows.slice(0, query.limit)
    response.json({
      data,
      page: { limit: query.limit, nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null },
    })
  })

  app.get('/internal/v1/booking/concessions', async (request, response) => {
    const locale =
      typeof request.query.locale === 'string' &&
      /^[a-z]{2}(-[A-Z]{2})?$/.test(request.query.locale)
        ? request.query.locale
        : 'vi'
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: await listAvailableConcessions(pool, locale) })
  })

  app.get('/internal/v1/booking/sessions/:id/seats', async (request, response) => {
    const sessionId = parseUuid(request.params.id, 'session')
    const session = await getCinemaSessionLayout(config, sessionId)
    const seats = await readSessionSeats(pool, session)
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: seats })
  })

  app.post('/internal/v1/booking/checkout/quotes', async (request, response) => {
    const parsed = checkoutQuoteRequestSchema.safeParse(request.body)
    if (!parsed.success) {
      throw new HttpError(
        400,
        'CHECKOUT_QUOTE_INVALID',
        'Check the active hold, ticket selection and concessions.',
      )
    }
    const ownerId = actorId(request)
    const key = idempotencyKey(request.header('idempotency-key'))
    const input = parsed.data
    if (input.promotionCode && input.starsToRedeem !== undefined) {
      throw new HttpError(
        409,
        'BENEFIT_COMBINATION_UNAVAILABLE',
        'Choose one benefit for this checkout.',
      )
    }
    const fingerprint = checkoutQuoteFingerprint(input)
    const existing = await existingCheckoutQuote(pool, ownerId, key)
    if (existing) {
      if (existing.fingerprint !== fingerprint) {
        throw new HttpError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This idempotency key was used for a different checkout quote.',
        )
      }
      const quote = await readOwnedCheckoutQuote(pool, existing.id, ownerId)
      if (!quote) throw new HttpError(404, 'QUOTE_NOT_FOUND', 'The checkout quote was not found.')
      if (existing.isExpired) {
        throw new HttpError(409, 'QUOTE_EXPIRED', 'Request a new checkout quote.')
      }
      response.setHeader('Cache-Control', 'no-store')
      response.setHeader('Idempotent-Replay', 'true')
      response.json({ data: quote })
      return
    }

    const hold = await readHoldForCheckout(pool, input.holdId, ownerId)
    if (!hold) throw new HttpError(404, 'HOLD_NOT_FOUND', 'The requested seat hold was not found.')
    if (hold.status !== 'active' || hold.is_expired) {
      throw new HttpError(409, 'HOLD_UNAVAILABLE', 'The seat hold is no longer available.')
    }
    if (input.tickets.reduce((sum, item) => sum + item.quantity, 0) !== hold.seat_ids.length) {
      throw new HttpError(
        409,
        'TICKET_COUNT_MISMATCH',
        'Ticket quantities must match the seats in the active hold.',
      )
    }

    const cinemaQuote = await createCinemaPriceQuote(config, ownerId, key, {
      sessionId: hold.session_id,
      locale: input.locale,
      tickets: input.tickets,
    })
    const prices = await publishedConcessionPrices(
      pool,
      input.concessions.map((item) => item.code),
      input.locale,
    )
    const promotion = input.promotionCode
      ? await publishedPromotionByCode(
          pool,
          input.promotionCode,
          input.locale,
          cinemaQuote.currency,
          ownerId,
        )
      : undefined
    let availableStars: bigint | undefined
    if (input.starsToRedeem !== undefined) {
      if (
        config.starsMinorPerPoint === undefined ||
        config.starsCurrency !== cinemaQuote.currency
      ) {
        throw new HttpError(409, 'STARS_UNAVAILABLE', 'Stars are not available for this checkout.')
      }
      availableStars = await getAvailableStars(config, ownerId)
      if (BigInt(input.starsToRedeem) > availableStars) {
        throw new HttpError(
          409,
          'STARS_INSUFFICIENT',
          'The account has insufficient available Stars.',
        )
      }
    }
    const lines = buildCheckoutLines(input, cinemaQuote, prices, {
      ...(promotion ? { promotion } : {}),
      ...(availableStars === undefined ? {} : { availableStars }),
      ...(config.starsMinorPerPoint === undefined
        ? {}
        : { starsMinorPerPoint: config.starsMinorPerPoint }),
      ...(config.starsCurrency === undefined ? {} : { starsCurrency: config.starsCurrency }),
    })
    const result = await createCheckoutQuote(
      pool,
      ownerId,
      key,
      fingerprint,
      input,
      cinemaQuote,
      lines,
    )
    response.setHeader('Cache-Control', 'no-store')
    if (result.replay) {
      response.setHeader('Idempotent-Replay', 'true')
      response.json({ data: result.quote })
      return
    }
    response.status(201).json({ data: result.quote })
  })

  app.get('/internal/v1/booking/checkout/quotes/:id', async (request, response) => {
    const quoteId = parseUuid(request.params.id, 'quote')
    const quote = await readOwnedCheckoutQuote(pool, quoteId, actorId(request))
    if (!quote) throw new HttpError(404, 'QUOTE_NOT_FOUND', 'The checkout quote was not found.')
    if (await checkoutQuoteExpired(pool, quoteId, actorId(request))) {
      throw new HttpError(410, 'QUOTE_EXPIRED', 'This checkout quote has expired.')
    }
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: quote })
  })

  app.post('/internal/v1/booking/orders', async (request, response) => {
    const parsed = createOrderRequestSchema.safeParse(request.body)
    if (!parsed.success) {
      throw new HttpError(400, 'ORDER_REQUEST_INVALID', 'A valid checkout quote ID is required.')
    }
    const ownerId = actorId(request)
    const key = idempotencyKey(request.header('idempotency-key'))
    const fingerprint = orderRequestFingerprint(parsed.data.quoteId)
    const existing = await existingOrder(pool, ownerId, key)
    if (existing) {
      if (existing.fingerprint !== fingerprint) {
        throw new HttpError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'This idempotency key was used for a different order.',
        )
      }
      const order = await readOwnedOrder(pool, existing.id, ownerId)
      if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'The requested order was not found.')
      response.setHeader('Cache-Control', 'no-store')
      response.setHeader('Idempotent-Replay', 'true')
      response.json({ data: order })
      return
    }

    const quote = await readCheckoutQuoteForOrder(pool, parsed.data.quoteId, ownerId)
    if (!quote) throw new HttpError(404, 'QUOTE_NOT_FOUND', 'The checkout quote was not found.')
    if (quote.status !== 'active') {
      throw new HttpError(409, 'QUOTE_ALREADY_USED', 'This checkout quote has already been used.')
    }
    if (quote.isExpired) {
      throw new HttpError(409, 'QUOTE_EXPIRED', 'Request a new checkout quote.')
    }
    const cinemaQuote = await getCinemaPriceQuote(config, quote.cinemaQuoteId, quote.sessionId)
    const result = await createBookingOrder(pool, ownerId, key, parsed.data.quoteId, cinemaQuote)
    response.setHeader('Cache-Control', 'no-store')
    if (result.replay) {
      response.setHeader('Idempotent-Replay', 'true')
      response.json({ data: result.order })
      return
    }
    response.status(201).json({ data: result.order })
  })

  app.get('/internal/v1/booking/orders', async (request, response) => {
    const ownerId = actorId(request)
    const url = new URL(request.originalUrl, 'http://booking.local')
    const parsed = bookingOrderListQuerySchema.safeParse(Object.fromEntries(url.searchParams))
    if (!parsed.success) {
      throw new HttpError(400, 'QUERY_INVALID', 'Check the query parameters and try again.')
    }
    const { cursor, limit } = parsed.data
    const rows = await listOwnedOrders(pool, ownerId, { cursor, limit: limit + 1 })
    const orders = rows.slice(0, limit)
    const sessions = await getCinemaSessionSummaries(
      config,
      orders.map((order) => order.sessionId),
    )
    response.setHeader('Cache-Control', 'no-store')
    response.json({
      data: orders.map((order) => ({ ...order, session: sessions.get(order.sessionId) ?? null })),
      page: { limit, nextCursor: rows.length > limit ? (orders.at(-1)?.id ?? null) : null },
    })
  })

  app.get('/internal/v1/booking/orders/:id', async (request, response) => {
    const orderId = parseUuid(request.params.id, 'order')
    const order = await readOwnedOrder(pool, orderId, actorId(request))
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'The requested order was not found.')
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: order })
  })

  app.post('/internal/v1/booking/orders/:id/cancel', async (request, response) => {
    if (
      request.body !== undefined &&
      (!request.body || typeof request.body !== 'object' || Object.keys(request.body).length > 0)
    ) {
      throw new HttpError(
        400,
        'CANCEL_REQUEST_INVALID',
        'Order cancellation takes no request fields.',
      )
    }
    const orderId = parseUuid(request.params.id, 'order')
    const order = await cancelOwnedOrder(pool, orderId, actorId(request))
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'The requested order was not found.')
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: order })
  })

  // Called only by the Payments service after it has verified a provider's signed success
  // result. The actor is the order owner recorded on the payment attempt.
  app.post('/internal/v1/booking/orders/:id/payment-confirmation', async (request, response) => {
    const orderId = parseUuid(request.params.id, 'order')
    const body = request.body as { amount?: unknown; currency?: unknown } | undefined
    if (
      !body ||
      typeof body !== 'object' ||
      Object.keys(body).some((key) => key !== 'amount' && key !== 'currency') ||
      !Number.isSafeInteger(body.amount) ||
      (body.amount as number) <= 0 ||
      typeof body.currency !== 'string' ||
      !/^[A-Z]{3}$/.test(body.currency)
    ) {
      throw new HttpError(400, 'PAYMENT_CONFIRMATION_INVALID', 'A payment amount is required.')
    }
    const result = await confirmPaidOrder(
      pool,
      orderId,
      actorId(request),
      { amount: body.amount as number, currency: body.currency },
      config,
    )
    if (!result) throw new HttpError(404, 'ORDER_NOT_FOUND', 'The requested order was not found.')
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: result.order, outcome: result.outcome })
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

function parseStaffOfferQuery(request: Request) {
  const url = new URL(request.originalUrl, 'http://booking.local')
  const query = Object.fromEntries(url.searchParams.entries())
  const parsed = adminBookingOfferQuerySchema.safeParse(query)
  if (!parsed.success) {
    throw new HttpError(400, 'QUERY_INVALID', 'Check the query parameters and try again.')
  }
  return parsed.data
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
