import type { Express, Request, Response } from 'express'
import {
  adminBookingConcessionCreateSchema,
  adminBookingConcessionListResponseSchema,
  adminBookingConcessionResponseSchema,
  adminBookingConcessionUpdateSchema,
  adminBookingOfferAuditQuerySchema,
  adminBookingOfferAuditResponseSchema,
  adminBookingOfferCommandSchema,
  adminBookingOfferDeleteResponseSchema,
  adminBookingOfferDeleteSchema,
  adminBookingOfferListQuerySchema,
  adminBookingOrderListResponseSchema,
  adminBookingOrderQuerySchema,
  adminBookingOverviewResponseSchema,
  adminBookingPromotionCreateSchema,
  adminBookingPromotionListResponseSchema,
  adminBookingPromotionResponseSchema,
  adminBookingPromotionUpdateSchema,
} from '@cineverse/contracts'
import { HttpError } from '@cineverse/http'
import type { z } from 'zod'
import type { GatewayConfig } from './config.js'
import {
  encodeAdminQuery,
  parseAdminBody,
  parseAdminId,
  parseAdminQuery,
  proxyOwnerStaffRequest,
} from './admin-proxy.js'

const base = '/api/v1/admin/booking/offers'
const owner = '/internal/v1/booking/staff'

/**
 * Registers the booking admin Gateway routes. Owned by the booking admin workstream.
 *
 * New paths live under /api/v1/admin/booking/offers/... because the legacy read-only
 * GET /api/v1/admin/booking/concessions and /promotions routes are registered earlier.
 */
export function registerBookingAdminRoutes(app: Express, config: GatewayConfig): void {
  const read = (path: string, target: (request: Request) => string, schema: z.ZodType) => {
    app.get(path, async (request, response) => {
      const ownerPath = guard(response, () => target(request))
      if (ownerPath === undefined) return
      await proxyOwnerStaffRequest(request, response, config, {
        service: 'booking',
        path: ownerPath,
        schema,
      })
    })
  }

  const write = (
    method: 'POST' | 'PATCH' | 'DELETE',
    path: string,
    target: (request: Request) => { path: string; body: unknown },
    schema: z.ZodType,
  ) => {
    const handler = async (request: Request, response: Response) => {
      const resolved = guard(response, () => target(request))
      if (resolved === undefined) return
      await proxyOwnerStaffRequest(request, response, config, {
        service: 'booking',
        method,
        path: resolved.path,
        body: resolved.body,
        idempotency: true,
        schema,
      })
    }
    if (method === 'POST') app.post(path, handler)
    else if (method === 'PATCH') app.patch(path, handler)
    else app.delete(path, handler)
  }

  read(`${base}/overview`, () => `${owner}/overview`, adminBookingOverviewResponseSchema)
  read(
    `${base}/orders`,
    (request) =>
      `${owner}/orders` + encodeAdminQuery(parseAdminQuery(adminBookingOrderQuerySchema, request)),
    adminBookingOrderListResponseSchema,
  )
  read(
    `${base}/audit`,
    (request) =>
      `${owner}/offers/audit` +
      encodeAdminQuery(parseAdminQuery(adminBookingOfferAuditQuerySchema, request)),
    adminBookingOfferAuditResponseSchema,
  )

  for (const kind of ['concessions', 'promotions'] as const) {
    const schemas =
      kind === 'concessions'
        ? {
            list: adminBookingConcessionListResponseSchema,
            one: adminBookingConcessionResponseSchema,
            create: adminBookingConcessionCreateSchema,
            update: adminBookingConcessionUpdateSchema,
          }
        : {
            list: adminBookingPromotionListResponseSchema,
            one: adminBookingPromotionResponseSchema,
            create: adminBookingPromotionCreateSchema,
            update: adminBookingPromotionUpdateSchema,
          }
    const label = kind === 'concessions' ? 'concession price' : 'promotion'

    read(
      `${base}/${kind}`,
      (request) =>
        `${owner}/offers/${kind}` +
        encodeAdminQuery(parseAdminQuery(adminBookingOfferListQuerySchema, request)),
      schemas.list,
    )
    read(
      `${base}/${kind}/:id`,
      (request) => `${owner}/offers/${kind}/${parseAdminId(request.params.id, label)}`,
      schemas.one,
    )
    write(
      'POST',
      `${base}/${kind}`,
      (request) => ({
        path: `${owner}/offers/${kind}`,
        // Validated here for a fast 400; the owner service re-validates and applies defaults.
        body: (parseAdminBody(schemas.create, request), request.body),
      }),
      schemas.one,
    )
    write(
      'PATCH',
      `${base}/${kind}/:id`,
      (request) => ({
        path: `${owner}/offers/${kind}/${parseAdminId(request.params.id, label)}`,
        body: (parseAdminBody(schemas.update, request), request.body),
      }),
      schemas.one,
    )
    write(
      'DELETE',
      `${base}/${kind}/:id`,
      (request) => ({
        path: `${owner}/offers/${kind}/${parseAdminId(request.params.id, label)}`,
        body: parseAdminBody(adminBookingOfferDeleteSchema, request),
      }),
      adminBookingOfferDeleteResponseSchema,
    )
    write(
      'POST',
      `${base}/${kind}/:id/commands`,
      (request) => ({
        path: `${owner}/offers/${kind}/${parseAdminId(request.params.id, label)}/commands`,
        body: parseAdminBody(adminBookingOfferCommandSchema, request),
      }),
      schemas.one,
    )
  }
}

/** Turns parse/validation HttpErrors into the standard Gateway error envelope. */
function guard<T>(response: Response, compute: () => T): T | undefined {
  try {
    return compute()
  } catch (error) {
    if (!(error instanceof HttpError)) throw error
    response.setHeader('Cache-Control', 'no-store')
    response.status(error.status).json({
      error: { code: error.code, message: error.message, requestId: response.locals.requestId },
    })
    return undefined
  }
}
