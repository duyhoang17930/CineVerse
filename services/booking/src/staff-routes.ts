import type { Pool } from '@cineverse/database'
import {
  adminBookingConcessionCreateSchema,
  adminBookingConcessionUpdateSchema,
  adminBookingOfferAuditQuerySchema,
  adminBookingOfferCommandSchema,
  adminBookingOfferDeleteSchema,
  adminBookingOfferListQuerySchema,
  adminBookingOrderQuerySchema,
  adminBookingPromotionCreateSchema,
  adminBookingPromotionUpdateSchema,
} from '@cineverse/contracts'
import { HttpError } from '@cineverse/http'
import type { Express, Request, Response } from 'express'
import { z } from 'zod'
import { requireBookingStaff } from './auth.js'
import type { BookingConfig } from './config.js'
import {
  commandConcession,
  commandPromotion,
  createConcessionDraft,
  createPromotionDraft,
  deleteConcessionDraft,
  deletePromotionDraft,
  listConcessionRecords,
  listOfferAudit,
  listPromotionRecords,
  listStaffOrders,
  offerCommandPermission,
  readBookingOverview,
  readConcessionRecord,
  readPromotionRecord,
  updateConcessionDraft,
  updatePromotionDraft,
  type StaffOfferContext,
} from './staff-offers-repository.js'

/**
 * Staff offer management, order monitoring and overview endpoints. All are reached only via the
 * Gateway (service token checked by the /internal/v1/booking middleware) and re-authorize the
 * staff session against Identity for the specific permission.
 */
export function registerBookingStaffRoutes(app: Express, pool: Pool, config: BookingConfig): void {
  const base = '/internal/v1/booking/staff'

  app.get(`${base}/overview`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    await requireBookingStaff(request, response, config, 'booking.offers.read')
    response.json({ data: await readBookingOverview(pool) })
  })

  app.get(`${base}/orders`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminBookingOrderQuerySchema, request)
    await requireBookingStaff(request, response, config, 'booking.offers.read')
    const rows = await listStaffOrders(pool, query)
    response.json(page(rows, query.limit))
  })

  app.get(`${base}/offers/audit`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminBookingOfferAuditQuerySchema, request)
    await requireBookingStaff(request, response, config, 'booking.offers.read')
    response.json({ data: await listOfferAudit(pool, query) })
  })

  /* ---------------------------------------------------------- concessions */

  app.get(`${base}/offers/concessions`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminBookingOfferListQuerySchema, request)
    await requireBookingStaff(request, response, config, 'booking.offers.read')
    response.json(page(await listConcessionRecords(pool, query), query.limit))
  })

  app.get(`${base}/offers/concessions/:id`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = parseId(request.params.id)
    await requireBookingStaff(request, response, config, 'booking.offers.read')
    const record = await readConcessionRecord(pool, id)
    if (!record) throw new HttpError(404, 'OFFER_NOT_FOUND', 'Không tìm thấy ưu đãi.')
    response.json({ data: record })
  })

  app.post(`${base}/offers/concessions`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const input = parseBody(adminBookingConcessionCreateSchema, request)
    const context = await staffContext(request, response, config, 'booking.offers.manage')
    const result = await createConcessionDraft(pool, context, input)
    send(response, result, true)
  })

  app.patch(`${base}/offers/concessions/:id`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = parseId(request.params.id)
    const input = parseBody(adminBookingConcessionUpdateSchema, request)
    const context = await staffContext(request, response, config, 'booking.offers.manage')
    send(response, await updateConcessionDraft(pool, context, id, input), false)
  })

  app.delete(`${base}/offers/concessions/:id`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = parseId(request.params.id)
    const input = parseBody(adminBookingOfferDeleteSchema, request)
    const context = await staffContext(request, response, config, 'booking.offers.manage')
    send(response, await deleteConcessionDraft(pool, context, id, input.expectedUpdatedAt), false)
  })

  app.post(`${base}/offers/concessions/:id/commands`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = parseId(request.params.id)
    const command = parseBody(adminBookingOfferCommandSchema, request)
    const context = await staffContext(
      request,
      response,
      config,
      offerCommandPermission(command.action),
    )
    const result = await commandConcession(pool, context, id, command)
    send(response, result, result.created)
  })

  /* ----------------------------------------------------------- promotions */

  app.get(`${base}/offers/promotions`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminBookingOfferListQuerySchema, request)
    await requireBookingStaff(request, response, config, 'booking.offers.read')
    response.json(page(await listPromotionRecords(pool, query), query.limit))
  })

  app.get(`${base}/offers/promotions/:id`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = parseId(request.params.id)
    await requireBookingStaff(request, response, config, 'booking.offers.read')
    const record = await readPromotionRecord(pool, id)
    if (!record) throw new HttpError(404, 'OFFER_NOT_FOUND', 'Không tìm thấy ưu đãi.')
    response.json({ data: record })
  })

  app.post(`${base}/offers/promotions`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const input = parseBody(adminBookingPromotionCreateSchema, request)
    const context = await staffContext(request, response, config, 'booking.offers.manage')
    send(response, await createPromotionDraft(pool, context, input), true)
  })

  app.patch(`${base}/offers/promotions/:id`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = parseId(request.params.id)
    const input = parseBody(adminBookingPromotionUpdateSchema, request)
    const context = await staffContext(request, response, config, 'booking.offers.manage')
    send(response, await updatePromotionDraft(pool, context, id, input), false)
  })

  app.delete(`${base}/offers/promotions/:id`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = parseId(request.params.id)
    const input = parseBody(adminBookingOfferDeleteSchema, request)
    const context = await staffContext(request, response, config, 'booking.offers.manage')
    send(response, await deletePromotionDraft(pool, context, id, input.expectedUpdatedAt), false)
  })

  app.post(`${base}/offers/promotions/:id/commands`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = parseId(request.params.id)
    const command = parseBody(adminBookingOfferCommandSchema, request)
    const context = await staffContext(
      request,
      response,
      config,
      offerCommandPermission(command.action),
    )
    const result = await commandPromotion(pool, context, id, command)
    send(response, result, result.created)
  })
}

function page<T extends { id: string }>(rows: T[], limit: number) {
  const hasMore = rows.length > limit
  const data = rows.slice(0, limit)
  return { data, page: { limit, nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null } }
}

function send(response: Response, result: { data: unknown; replay: boolean }, created: boolean) {
  if (result.replay) response.setHeader('Idempotent-Replay', 'true')
  response.status(created && !result.replay ? 201 : 200).json({ data: result.data })
}

async function staffContext(
  request: Request,
  response: Response,
  config: BookingConfig,
  permission: 'booking.offers.manage' | 'booking.offers.publish',
): Promise<StaffOfferContext> {
  const key = request.header('idempotency-key')
  if (!key || key.length < 16 || key.length > 128 || !/^[-A-Za-z0-9_.:]+$/.test(key)) {
    throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
  }
  const actorId = await requireBookingStaff(request, response, config, permission)
  const forwarded = z.string().uuid().safeParse(request.header('x-request-id'))
  const local = z.string().uuid().safeParse(response.locals.requestId)
  const requestId = forwarded.success ? forwarded.data : local.success ? local.data : null
  if (!requestId) {
    throw new HttpError(400, 'REQUEST_ID_INVALID', 'The request could not be correlated safely.')
  }
  return { actorId, requestId, idempotencyKey: key }
}

function parseId(value: unknown): string {
  const parsed = z.string().uuid().safeParse(value)
  if (!parsed.success) throw new HttpError(400, 'ID_INVALID', 'Mã định danh ưu đãi không hợp lệ.')
  return parsed.data.toLowerCase()
}

function parseBody<T extends z.ZodType>(schema: T, request: Request): z.infer<T> {
  const parsed = schema.safeParse(request.body ?? {})
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join('.') || 'request'
    throw new HttpError(400, 'REQUEST_INVALID', `Kiểm tra lại trường đã gửi (${field}).`)
  }
  return parsed.data
}

function parseQuery<T extends z.ZodType>(schema: T, request: Request): z.infer<T> {
  const url = new URL(request.originalUrl, 'http://booking.local')
  const parsed = schema.safeParse(Object.fromEntries(url.searchParams.entries()))
  if (!parsed.success) {
    throw new HttpError(400, 'QUERY_INVALID', 'Check the query parameters and try again.')
  }
  return parsed.data
}
