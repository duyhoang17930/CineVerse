import { timingSafeEqual } from 'node:crypto'
import { parse as parseCookie } from 'cookie'
import { rateLimit } from 'express-rate-limit'
import express from 'express'
import {
  adminCatalogAuditResponseSchema,
  adminCatalogContentDraftCreateSchema,
  adminCatalogContentDraftUpdateSchema,
  adminCatalogVersionCommandSchema,
  adminCatalogWorkflowCommandSchema,
  adminCatalogMediaRightsCommandSchema,
  adminCatalogMediaUnlinkCommandSchema,
  adminCatalogMediaUploadMetadataSchema,
  adminCatalogMediaUploadResponseSchema,
  adminCatalogContentDetailSchema,
  adminCatalogContentQuerySchema,
  adminCatalogContentSummarySchema,
  adminCinemaVenueDetailSchema,
  adminCinemaVenueSummarySchema,
  adminCinemaVenuesQuerySchema,
  adminCinemaScheduleQuerySchema,
  adminCinemaScheduleSummarySchema,
  adminCinemaPricingQuerySchema,
  adminCinemaPricingSummarySchema,
  adminBookingOfferQuerySchema,
  adminBookingConcessionSchema,
  adminBookingPromotionSchema,
  adminRetailProductsQuerySchema,
  adminRetailProductSchema,
  adminRetailProductSlugSchema,
  adminPaymentAttemptsQuerySchema,
  adminPaymentAttemptSchema,
  adminCatalogMovieDraftCreateSchema,
  adminCatalogMovieDraftUpdateSchema,
  adminCatalogMovieDetailSchema,
  adminCatalogMovieSummarySchema,
  adminCatalogMoviesQuerySchema,
  adminPermissionSchema,
  bookingOrderListQuerySchema,
  retailOrderListQuerySchema,
  catalogContentListQuerySchema,
  catalogListQuerySchema,
  catalogSearchQuerySchema,
  catalogSlugParamsSchema,
  cinemaQuoteRequestSchema,
  cinemaScheduleQuerySchema,
  cinemaScheduleAvailabilityQuerySchema,
  cinemaVenueListQuerySchema,
  createOrderRequestSchema,
  seatHoldRequestSchema,
  checkoutQuoteRequestSchema,
} from '@cineverse/contracts'
import { HttpError, writeLog } from '@cineverse/http'
import type { Express, Request, Response } from 'express'
import { z } from 'zod'
import type { GatewayConfig } from './config.js'
import { registerCinemaAdminRoutes } from './admin-cinema-routes.js'
import { registerBookingAdminRoutes } from './admin-booking-routes.js'
import { registerRetailAdminRoutes } from './admin-retail-routes.js'
import { registerOverviewAdminRoutes } from './admin-overview-routes.js'
import { registerCatalogMediaAdminRoutes } from './admin-catalog-media-routes.js'

type ServiceName = keyof GatewayConfig['services']

const supportStatusSchema = z.enum(['new', 'in_progress', 'resolved', 'spam'])
const supportCaseSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string().max(100),
    email: z.string().email().max(254),
    phone: z.string().nullable(),
    message: z.string().max(3000),
    status: supportStatusSchema,
    consentVersion: z.string().max(80),
    consentedAt: z.string(),
    retentionUntil: z.string(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .strict()
const supportDetailSchema = supportCaseSchema.extend({
  notes: z.array(
    z
      .object({ staffId: z.string().uuid(), note: z.string().max(2000), createdAt: z.string() })
      .strict(),
  ),
  audit: z.array(
    z
      .object({
        actorType: z.enum(['submitter', 'staff', 'system']),
        actorId: z.string().uuid().nullable(),
        action: z.string().max(80),
        previousStatus: supportStatusSchema.nullable(),
        nextStatus: supportStatusSchema.nullable(),
        createdAt: z.string(),
      })
      .strict(),
  ),
})
const adminCatalogMovieListResponseSchema = z
  .object({
    data: z.array(adminCatalogMovieSummarySchema),
    page: z
      .object({ limit: z.number().int().min(1).max(50), nextCursor: z.string().uuid().nullable() })
      .strict(),
  })
  .strict()
const adminCatalogContentListResponseSchema = z
  .object({
    data: z.array(adminCatalogContentSummarySchema),
    page: z
      .object({ limit: z.number().int().min(1).max(50), nextCursor: z.string().uuid().nullable() })
      .strict(),
  })
  .strict()
const adminCinemaVenueListResponseSchema = z
  .object({
    data: z.array(adminCinemaVenueSummarySchema),
    page: z
      .object({ limit: z.number().int().min(1).max(50), nextCursor: z.string().uuid().nullable() })
      .strict(),
  })
  .strict()
const adminCinemaScheduleListResponseSchema = z
  .object({
    data: z.array(adminCinemaScheduleSummarySchema),
    page: z
      .object({
        limit: z.number().int().min(1).max(50),
        nextCursor: z.string().max(512).nullable(),
      })
      .strict(),
  })
  .strict()
const adminCinemaPricingListResponseSchema = z
  .object({
    data: z.array(adminCinemaPricingSummarySchema),
    page: z
      .object({ limit: z.number().int().min(1).max(50), nextCursor: z.string().uuid().nullable() })
      .strict(),
  })
  .strict()
const adminBookingConcessionListResponseSchema = z
  .object({
    data: z.array(adminBookingConcessionSchema),
    page: z
      .object({ limit: z.number().int().min(1).max(50), nextCursor: z.string().uuid().nullable() })
      .strict(),
  })
  .strict()
const adminBookingPromotionListResponseSchema = z
  .object({
    data: z.array(adminBookingPromotionSchema),
    page: z
      .object({ limit: z.number().int().min(1).max(50), nextCursor: z.string().uuid().nullable() })
      .strict(),
  })
  .strict()
const adminRetailProductListResponseSchema = z
  .object({
    data: z.array(adminRetailProductSchema),
    page: z
      .object({
        limit: z.number().int().min(1).max(50),
        nextCursor: z.string().max(500).nullable(),
      })
      .strict(),
  })
  .strict()
const adminPaymentAttemptListResponseSchema = z
  .object({
    data: z.array(adminPaymentAttemptSchema),
    page: z
      .object({
        limit: z.number().int().min(1).max(50),
        nextCursor: z
          .string()
          .regex(/^[A-Za-z0-9_-]{1,200}$/)
          .nullable(),
      })
      .strict(),
  })
  .strict()

export function registerBffRoutes(app: Express, config: GatewayConfig): void {
  const apiLimit = rateLimit({
    windowMs: 60_000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_request, response) => rateLimited(response),
  })
  const supportLimit = rateLimit({
    windowMs: 10 * 60_000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_request, response) => rateLimited(response),
  })
  app.use('/api/v1', apiLimit)
  app.use(
    '/api/media',
    rateLimit({
      windowMs: 60_000,
      limit: 300,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_request, response) => rateLimited(response),
    }),
  )
  app.get('/api/media/catalog', (request, response) =>
    proxySignedMedia(request, response, config, 'catalog'),
  )
  app.get('/api/media/cinema', (request, response) =>
    proxySignedMedia(request, response, config, 'cinema'),
  )
  app.get('/api/media/retail', (request, response) =>
    proxySignedMedia(request, response, config, 'retail'),
  )
  app.use('/api/v1/support/cases', supportLimit)
  app.use(
    '/api/v1/admin',
    rateLimit({
      windowMs: 60_000,
      limit: 240,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_request, response) => rateLimited(response),
    }),
  )
  app.use('/api/v1/admin', (_request, response, next) => {
    response.setHeader('Cache-Control', 'no-store')
    next()
  })

  app.get('/api/v1/admin/session', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const cookies = parseCookie(request.headers.cookie ?? '')
    if (!cookies[config.sessionCookieName]) {
      throw new HttpError(401, 'SESSION_REQUIRED', 'Sign in with an authorized staff account.')
    }

    let upstream: globalThis.Response
    try {
      upstream = await fetch(
        config.identityServiceUrl + '/internal/v1/identity/staff/permissions',
        {
          headers: {
            Accept: 'application/json',
            'X-CineVerse-Service-Token': config.identityStaffServiceToken,
            Cookie: request.headers.cookie ?? '',
            'X-Request-Id': String(response.locals.requestId ?? ''),
          },
          cache: 'no-store',
          redirect: 'manual',
          signal: AbortSignal.timeout(3_000),
        },
      )
    } catch {
      throw new HttpError(
        503,
        'STAFF_AUTHORIZATION_UNAVAILABLE',
        'Staff access could not be checked. Try again shortly.',
      )
    }

    for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
    const text = await upstream.text()
    let payload: unknown
    try {
      payload = text ? JSON.parse(text) : {}
    } catch {
      throw new HttpError(
        502,
        'STAFF_AUTHORIZATION_INVALID',
        'Staff access could not be checked. Try again shortly.',
      )
    }
    if (!upstream.ok) {
      response.status(upstream.status).json(payload)
      return
    }
    const staffSession = z
      .object({
        staff: z.object({ displayName: z.string().nullable() }).strict(),
        permissions: z.array(adminPermissionSchema),
      })
      .strict()
      .safeParse(payload)
    if (!staffSession.success) {
      throw new HttpError(
        502,
        'STAFF_AUTHORIZATION_INVALID',
        'Staff access could not be checked. Try again shortly.',
      )
    }
    response.json(staffSession.data)
  })

  app.get('/api/v1/admin/catalog/movies', async (request, response) => {
    const query = parseQuery(adminCatalogMoviesQuerySchema, request)
    await proxyCatalogStaffRequest(request, response, config, {
      path: '/internal/v1/catalog/staff/movies' + encodeQuery(query),
      responseKind: 'movie-list',
    })
  })

  app.get('/api/v1/admin/catalog/movies/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'catalog movie')
    await proxyCatalogStaffRequest(request, response, config, {
      path: `/internal/v1/catalog/staff/movies/${id}`,
      responseKind: 'movie-detail',
    })
  })

  app.get('/api/v1/admin/catalog/movies/:id/audit', async (request, response) => {
    const id = parseUuid(request.params.id, 'catalog movie')
    await proxyCatalogStaffRequest(request, response, config, {
      path: `/internal/v1/catalog/staff/movies/${id}/audit`,
      responseKind: 'audit',
    })
  })

  app.post('/api/v1/admin/catalog/movies', async (request, response) => {
    const body = parseBody(adminCatalogMovieDraftCreateSchema, request)
    await proxyCatalogStaffRequest(request, response, config, {
      method: 'POST',
      path: '/internal/v1/catalog/staff/movies',
      body,
      idempotency: true,
      responseKind: 'movie-detail',
    })
  })

  app.patch('/api/v1/admin/catalog/movies/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'catalog movie')
    const body = parseBody(adminCatalogMovieDraftUpdateSchema, request)
    await proxyCatalogStaffRequest(request, response, config, {
      method: 'PATCH',
      path: `/internal/v1/catalog/staff/movies/${id}`,
      body,
      idempotency: true,
      responseKind: 'movie-detail',
    })
  })

  app.post('/api/v1/admin/catalog/movies/:id/commands', async (request, response) => {
    const id = parseUuid(request.params.id, 'catalog movie')
    const body = parseBody(adminCatalogWorkflowCommandSchema, request)
    await proxyCatalogStaffRequest(request, response, config, {
      method: 'POST',
      path: `/internal/v1/catalog/staff/movies/${id}/commands`,
      body,
      idempotency: true,
      responseKind: 'movie-detail',
    })
  })

  app.post('/api/v1/admin/catalog/movies/:id/versions', async (request, response) => {
    const id = parseUuid(request.params.id, 'catalog movie')
    const body = parseBody(adminCatalogVersionCommandSchema, request)
    await proxyCatalogStaffRequest(request, response, config, {
      method: 'POST',
      path: `/internal/v1/catalog/staff/movies/${id}/versions`,
      body,
      idempotency: true,
      responseKind: 'movie-detail',
    })
  })

  app.post(
    '/api/v1/admin/catalog/movies/:id/artwork',
    express.raw({ type: [...mediaContentTypes], limit: '15mb' }),
    async (request, response) => {
      const id = parseUuid(request.params.id, 'catalog movie')
      const metadata = parseMediaMetadataHeader(request)
      await proxyCatalogStaffRequest(request, response, config, {
        method: 'POST',
        path: `/internal/v1/catalog/staff/movies/${id}/artwork`,
        rawBody: true,
        mediaMetadata: metadata,
        idempotency: true,
        responseKind: 'media',
      })
    },
  )

  app.get('/api/v1/admin/catalog/content', async (request, response) => {
    const query = parseQuery(adminCatalogContentQuerySchema, request)
    await proxyCatalogStaffRequest(request, response, config, {
      path: '/internal/v1/catalog/staff/content' + encodeQuery(query),
      responseKind: 'content-list',
    })
  })

  app.get('/api/v1/admin/catalog/content/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'catalog content')
    await proxyCatalogStaffRequest(request, response, config, {
      path: `/internal/v1/catalog/staff/content/${id}`,
      responseKind: 'content-detail',
    })
  })

  app.get('/api/v1/admin/catalog/content/:id/audit', async (request, response) => {
    const id = parseUuid(request.params.id, 'catalog content')
    await proxyCatalogStaffRequest(request, response, config, {
      path: `/internal/v1/catalog/staff/content/${id}/audit`,
      responseKind: 'audit',
    })
  })

  app.post('/api/v1/admin/catalog/content', async (request, response) => {
    const body = parseBody(adminCatalogContentDraftCreateSchema, request)
    await proxyCatalogStaffRequest(request, response, config, {
      method: 'POST',
      path: '/internal/v1/catalog/staff/content',
      body,
      idempotency: true,
      responseKind: 'content-detail',
    })
  })

  app.patch('/api/v1/admin/catalog/content/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'catalog content')
    const body = parseBody(adminCatalogContentDraftUpdateSchema, request)
    await proxyCatalogStaffRequest(request, response, config, {
      method: 'PATCH',
      path: `/internal/v1/catalog/staff/content/${id}`,
      body,
      idempotency: true,
      responseKind: 'content-detail',
    })
  })

  app.post('/api/v1/admin/catalog/content/:id/commands', async (request, response) => {
    const id = parseUuid(request.params.id, 'catalog content')
    const body = parseBody(adminCatalogWorkflowCommandSchema, request)
    await proxyCatalogStaffRequest(request, response, config, {
      method: 'POST',
      path: `/internal/v1/catalog/staff/content/${id}/commands`,
      body,
      idempotency: true,
      responseKind: 'content-detail',
    })
  })

  app.post('/api/v1/admin/catalog/content/:id/versions', async (request, response) => {
    const id = parseUuid(request.params.id, 'catalog content')
    const body = parseBody(adminCatalogVersionCommandSchema, request)
    await proxyCatalogStaffRequest(request, response, config, {
      method: 'POST',
      path: `/internal/v1/catalog/staff/content/${id}/versions`,
      body,
      idempotency: true,
      responseKind: 'content-detail',
    })
  })

  app.post(
    '/api/v1/admin/catalog/content/:id/artwork',
    express.raw({ type: [...mediaContentTypes], limit: '15mb' }),
    async (request, response) => {
      const id = parseUuid(request.params.id, 'catalog content')
      const metadata = parseMediaMetadataHeader(request)
      await proxyCatalogStaffRequest(request, response, config, {
        method: 'POST',
        path: `/internal/v1/catalog/staff/content/${id}/artwork`,
        rawBody: true,
        mediaMetadata: metadata,
        idempotency: true,
        responseKind: 'media',
      })
    },
  )

  app.post('/api/v1/admin/catalog/media/:assetId/rights', async (request, response) => {
    const assetId = parseUuid(request.params.assetId, 'catalog media asset')
    const body = parseBody(adminCatalogMediaRightsCommandSchema, request)
    await proxyCatalogStaffRequest(request, response, config, {
      method: 'POST',
      path: `/internal/v1/catalog/staff/media/${assetId}/rights`,
      body,
      idempotency: true,
      responseKind: 'media',
    })
  })

  app.post(
    '/api/v1/admin/catalog/movies/:id/artwork/:assetId/unlink',
    async (request, response) => {
      const id = parseUuid(request.params.id, 'catalog movie')
      const assetId = parseUuid(request.params.assetId, 'catalog media asset')
      const body = parseBody(adminCatalogMediaUnlinkCommandSchema, request)
      await proxyCatalogStaffRequest(request, response, config, {
        method: 'POST',
        path: `/internal/v1/catalog/staff/movies/${id}/artwork/${assetId}/unlink`,
        body,
        idempotency: true,
        responseKind: 'unlink',
      })
    },
  )

  app.post(
    '/api/v1/admin/catalog/content/:id/artwork/:assetId/unlink',
    async (request, response) => {
      const id = parseUuid(request.params.id, 'catalog content')
      const assetId = parseUuid(request.params.assetId, 'catalog media asset')
      const body = parseBody(adminCatalogMediaUnlinkCommandSchema, request)
      await proxyCatalogStaffRequest(request, response, config, {
        method: 'POST',
        path: `/internal/v1/catalog/staff/content/${id}/artwork/${assetId}/unlink`,
        body,
        idempotency: true,
        responseKind: 'unlink',
      })
    },
  )

  app.get('/api/v1/admin/cinema/venues', async (request, response) => {
    const query = parseQuery(adminCinemaVenuesQuerySchema, request)
    await proxyCinemaStaffRequest(request, response, config, {
      path: '/internal/v1/cinema/staff/venues' + encodeQuery(query),
      responseKind: 'list',
    })
  })

  app.get('/api/v1/admin/cinema/venues/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'cinema venue')
    await proxyCinemaStaffRequest(request, response, config, {
      path: `/internal/v1/cinema/staff/venues/${id}`,
      responseKind: 'detail',
    })
  })

  app.get('/api/v1/admin/cinema/schedules', async (request, response) => {
    const query = parseQuery(adminCinemaScheduleQuerySchema, request)
    await proxyCinemaStaffRequest(request, response, config, {
      path: '/internal/v1/cinema/staff/schedules' + encodeQuery(query),
      responseKind: 'schedules',
    })
  })

  app.get('/api/v1/admin/cinema/schedules/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'cinema session')
    await proxyCinemaStaffRequest(request, response, config, {
      path: `/internal/v1/cinema/staff/schedules/${id}`,
      responseKind: 'schedule',
    })
  })

  app.get('/api/v1/admin/cinema/pricing-rules', async (request, response) => {
    const query = parseQuery(adminCinemaPricingQuerySchema, request)
    await proxyCinemaStaffRequest(request, response, config, {
      path: '/internal/v1/cinema/staff/pricing-rules' + encodeQuery(query),
      responseKind: 'pricing',
    })
  })

  app.get('/api/v1/admin/booking/concessions', async (request, response) => {
    const query = parseQuery(adminBookingOfferQuerySchema, request)
    await proxyBookingOfferRequest(request, response, config, {
      path: '/internal/v1/booking/staff/concessions' + encodeQuery(query),
      responseKind: 'concessions',
    })
  })

  app.get('/api/v1/admin/booking/promotions', async (request, response) => {
    const query = parseQuery(adminBookingOfferQuerySchema, request)
    await proxyBookingOfferRequest(request, response, config, {
      path: '/internal/v1/booking/staff/promotions' + encodeQuery(query),
      responseKind: 'promotions',
    })
  })

  app.get('/api/v1/admin/retail/products', async (request, response) => {
    const query = parseQuery(adminRetailProductsQuerySchema, request)
    await proxyRetailStaffRequest(request, response, config, {
      path: '/internal/v1/retail/staff/products' + encodeQuery(query),
      responseKind: 'list',
    })
  })

  app.get('/api/v1/admin/retail/products/:slug', async (request, response) => {
    const slug = parseValue(
      adminRetailProductSlugSchema,
      request.params.slug,
      'INVALID_SLUG',
      'A valid product slug is required.',
    )
    await proxyRetailStaffRequest(request, response, config, {
      path: `/internal/v1/retail/staff/products/${encodeURIComponent(slug)}`,
      responseKind: 'detail',
    })
  })

  app.get('/api/v1/admin/payments/attempts', async (request, response) => {
    const query = parseQuery(adminPaymentAttemptsQuerySchema, request)
    await proxyPaymentStaffRequest(request, response, config, {
      path: '/internal/v1/payments/staff/attempts' + encodeQuery(query),
      responseKind: 'list',
    })
  })

  app.get('/api/v1/admin/payments/attempts/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'payment attempt')
    await proxyPaymentStaffRequest(request, response, config, {
      path: `/internal/v1/payments/staff/attempts/${id}`,
      responseKind: 'detail',
    })
  })

  app.get('/api/v1/admin/support/cases', async (request, response) => {
    const query = parseQuery(
      z
        .object({
          status: supportStatusSchema.optional(),
          cursor: z.string().uuid().optional(),
          reference: z.string().uuid().optional(),
          limit: z.coerce.number().int().min(1).max(50).default(20),
        })
        .strict(),
      request,
    )
    await proxySupportStaffRequest(request, response, config, {
      method: 'GET',
      path: '/internal/v1/support/staff/cases' + encodeQuery(query),
      responseKind: 'list',
    })
  })

  app.get('/api/v1/admin/support/cases/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'support case')
    await proxySupportStaffRequest(request, response, config, {
      method: 'GET',
      path: `/internal/v1/support/staff/cases/${id}`,
      responseKind: 'detail',
    })
  })

  app.patch('/api/v1/admin/support/cases/:id/status', async (request, response) => {
    const id = parseUuid(request.params.id, 'support case')
    const body = parseBody(z.object({ status: supportStatusSchema }).strict(), request)
    await proxySupportStaffRequest(request, response, config, {
      method: 'PATCH',
      path: `/internal/v1/support/staff/cases/${id}/status`,
      body,
      responseKind: 'case',
    })
  })

  app.post('/api/v1/admin/support/cases/:id/notes', async (request, response) => {
    const id = parseUuid(request.params.id, 'support case')
    const body = parseBody(z.object({ note: z.string().trim().min(1).max(2000) }).strict(), request)
    await proxySupportStaffRequest(request, response, config, {
      method: 'POST',
      path: `/internal/v1/support/staff/cases/${id}/notes`,
      body,
      idempotency: true,
      responseKind: 'note',
    })
  })

  registerCinemaAdminRoutes(app, config)
  registerBookingAdminRoutes(app, config)
  registerRetailAdminRoutes(app, config)
  registerOverviewAdminRoutes(app, config)
  registerCatalogMediaAdminRoutes(app, config)

  app.get('/api/v1/catalog/movies', async (request, response) => {
    const query = parseQuery(catalogListQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'catalog',
      '/internal/v1/catalog/movies' + encodeQuery(query),
    )
  })
  app.get('/api/v1/catalog/search', async (request, response) => {
    const query = parseQuery(catalogSearchQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'catalog',
      '/internal/v1/catalog/search' + encodeQuery(query),
    )
  })
  app.get('/api/v1/catalog/movies/:slug', async (request, response) => {
    const slug = parseSlug(request.params.slug)
    const query = parseQuery(catalogListQuerySchema.pick({ locale: true }), request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'catalog',
      `/internal/v1/catalog/movies/${encodeURIComponent(slug)}${encodeQuery(query)}`,
    )
  })
  app.get('/api/v1/catalog/shelves/:slug', async (request, response) => {
    const slug = parseSlug(request.params.slug)
    const query = parseQuery(
      catalogListQuerySchema.pick({ locale: true, limit: true, cursor: true }),
      request,
    )
    await proxyDomainRequest(
      request,
      response,
      config,
      'catalog',
      `/internal/v1/catalog/shelves/${encodeURIComponent(slug)}${encodeQuery(query)}`,
    )
  })
  app.get('/api/v1/catalog/content', async (request, response) => {
    const query = parseQuery(catalogContentListQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'catalog',
      '/internal/v1/catalog/content' + encodeQuery(query),
    )
  })
  app.get('/api/v1/catalog/content/:kind/:slug', async (request, response) => {
    const kind = parseValue(z.enum(['article', 'policy', 'faq', 'service']), request.params.kind)
    const slug = parseSlug(request.params.slug)
    const query = parseQuery(catalogContentListQuerySchema.pick({ locale: true }), request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'catalog',
      `/internal/v1/catalog/content/${kind}/${encodeURIComponent(slug)}${encodeQuery(query)}`,
    )
  })

  app.get('/api/v1/cinema/cities', async (request, response) => {
    const query = parseQuery(
      cinemaVenueListQuerySchema.pick({ limit: true, cursor: true }),
      request,
    )
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      '/internal/v1/cinema/cities' + encodeQuery(query),
    )
  })
  app.get('/api/v1/cinema/venues', async (request, response) => {
    const query = parseQuery(cinemaVenueListQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      '/internal/v1/cinema/venues' + encodeQuery(query),
    )
  })
  app.get('/api/v1/cinema/venues/:slug', async (request, response) => {
    const slug = parseSlug(request.params.slug)
    const query = parseQuery(catalogListQuerySchema.pick({ locale: true }), request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      `/internal/v1/cinema/venues/${encodeURIComponent(slug)}${encodeQuery(query)}`,
    )
  })
  app.get('/api/v1/cinema/schedule-availability', async (request, response) => {
    const query = parseQuery(cinemaScheduleAvailabilityQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      '/internal/v1/cinema/schedule-availability' + encodeQuery(query),
    )
  })
  app.get('/api/v1/cinema/schedules', async (request, response) => {
    const query = parseQuery(cinemaScheduleQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      '/internal/v1/cinema/schedules' + encodeQuery(query),
    )
  })
  app.get('/api/v1/cinema/sessions/:id', async (request, response) => {
    const sessionId = parseUuid(request.params.id, 'session')
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      `/internal/v1/cinema/sessions/${sessionId}`,
    )
  })
  app.get('/api/v1/cinema/sessions/:id/layout', async (request, response) => {
    const sessionId = parseUuid(request.params.id, 'session')
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      `/internal/v1/cinema/sessions/${sessionId}/layout`,
    )
  })
  app.post('/api/v1/cinema/quotes', async (request, response) => {
    const body = parseBody(cinemaQuoteRequestSchema, request)
    await proxyDomainRequest(request, response, config, 'cinema', '/internal/v1/cinema/quotes', {
      method: 'POST',
      body,
      idempotency: true,
    })
  })
  app.get('/api/v1/cinema/quotes/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'quote')
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      `/internal/v1/cinema/quotes/${id}`,
    )
  })

  app.get('/api/v1/booking/concessions', async (request, response) => {
    const locale =
      typeof request.query.locale === 'string' &&
      /^[a-z]{2}(-[A-Z]{2})?$/.test(request.query.locale)
        ? request.query.locale
        : 'vi'
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      '/internal/v1/booking/concessions?locale=' + encodeURIComponent(locale),
    )
  })

  app.get('/api/v1/booking/sessions/:id/seats', async (request, response) => {
    const id = parseUuid(request.params.id, 'session')
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      `/internal/v1/booking/sessions/${id}/seats`,
      {
        actorRequired: true,
      },
    )
  })
  app.post('/api/v1/booking/holds', async (request, response) => {
    const body = parseBody(seatHoldRequestSchema, request)
    await proxyDomainRequest(request, response, config, 'booking', '/internal/v1/booking/holds', {
      method: 'POST',
      body,
      actorRequired: true,
      idempotency: true,
    })
  })
  app.get('/api/v1/booking/holds/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'hold')
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      `/internal/v1/booking/holds/${id}`,
      {
        actorRequired: true,
      },
    )
  })
  app.delete('/api/v1/booking/holds/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'hold')
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      `/internal/v1/booking/holds/${id}`,
      {
        method: 'DELETE',
        actorRequired: true,
      },
    )
  })
  app.post('/api/v1/booking/checkout/quotes', async (request, response) => {
    const body = parseBody(checkoutQuoteRequestSchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      '/internal/v1/booking/checkout/quotes',
      { method: 'POST', body, actorRequired: true, idempotency: true },
    )
  })
  app.get('/api/v1/booking/checkout/quotes/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'quote')
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      `/internal/v1/booking/checkout/quotes/${id}`,
      { actorRequired: true },
    )
  })
  app.post('/api/v1/booking/orders', async (request, response) => {
    const body = parseBody(createOrderRequestSchema, request)
    await proxyDomainRequest(request, response, config, 'booking', '/internal/v1/booking/orders', {
      method: 'POST',
      body,
      actorRequired: true,
      idempotency: true,
    })
  })
  app.get('/api/v1/booking/orders', async (request, response) => {
    const query = parseQuery(bookingOrderListQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      '/internal/v1/booking/orders' + encodeQuery(query),
      { actorRequired: true },
    )
  })
  app.get('/api/v1/booking/orders/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'order')
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      `/internal/v1/booking/orders/${id}`,
      {
        actorRequired: true,
      },
    )
  })
  app.post('/api/v1/booking/orders/:id/cancel', async (request, response) => {
    const id = parseUuid(request.params.id, 'order')
    assertEmptyBody(request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      `/internal/v1/booking/orders/${id}/cancel`,
      { method: 'POST', body: {}, actorRequired: true },
    )
  })

  app.get('/api/v1/retail/products', async (request, response) => {
    const query = z
      .object({
        search: z.string().trim().min(1).max(120).optional(),
        cursor: z
          .string()
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
          .optional(),
        limit: z.coerce.number().int().min(1).max(50).default(20),
      })
      .strict()
    const normalizedQuery = parseValue(
      query,
      readQuery(request),
      'QUERY_INVALID',
      'Check the query parameters.',
    )
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      '/internal/v1/retail/products' + encodeQuery(normalizedQuery),
    )
  })
  app.get('/api/v1/retail/products/:slug', async (request, response) => {
    const slug = parseSlug(request.params.slug)
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      `/internal/v1/retail/products/${encodeURIComponent(slug)}`,
    )
  })
  app.get('/api/v1/retail/cart', async (request, response) => {
    await proxyDomainRequest(request, response, config, 'retail', '/internal/v1/retail/cart', {
      actorRequired: true,
    })
  })
  app.put('/api/v1/retail/cart/items/:variantId', async (request, response) => {
    const id = parseUuid(request.params.variantId, 'variant')
    const body = parseBody(z.object({ quantity: z.number().int().min(1).max(8) }).strict(), request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      `/internal/v1/retail/cart/items/${id}`,
      { method: 'PUT', body, actorRequired: true },
    )
  })
  app.delete('/api/v1/retail/cart/items/:variantId', async (request, response) => {
    const id = parseUuid(request.params.variantId, 'variant')
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      `/internal/v1/retail/cart/items/${id}`,
      { method: 'DELETE', actorRequired: true },
    )
  })
  app.post('/api/v1/retail/orders', async (request, response) => {
    assertEmptyBody(request)
    await proxyDomainRequest(request, response, config, 'retail', '/internal/v1/retail/orders', {
      method: 'POST',
      body: {},
      actorRequired: true,
      idempotency: true,
    })
  })
  app.get('/api/v1/retail/orders', async (request, response) => {
    const query = parseQuery(retailOrderListQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      '/internal/v1/retail/orders' + encodeQuery(query),
      { actorRequired: true },
    )
  })
  app.get('/api/v1/retail/orders/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'order')
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      `/internal/v1/retail/orders/${id}`,
      {
        actorRequired: true,
      },
    )
  })
  app.post('/api/v1/retail/orders/:id/cancel', async (request, response) => {
    const id = parseUuid(request.params.id, 'order')
    assertEmptyBody(request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      `/internal/v1/retail/orders/${id}/cancel`,
      { method: 'POST', body: {}, actorRequired: true },
    )
  })

  app.post('/api/v1/payments/attempts', async (request, response) => {
    const body = parseBody(
      z
        .object({
          orderId: z.string().uuid(),
          orderType: z.enum(['booking', 'retail']).optional(),
        })
        .strict(),
      request,
    )
    await proxyDomainRequest(
      request,
      response,
      config,
      'payments',
      '/internal/v1/payments/attempts',
      { method: 'POST', body, actorRequired: true, idempotency: true, forwardClientIp: true },
    )
  })
  // VNPay IPN: called server-to-server by VNPay (through the public ngrok/https URL), so it has
  // no customer session. Payments verifies the HMAC signature before using any value.
  app.get('/api/v1/payments/vnpay/ipn', async (request, response) => {
    await proxyDomainRequest(
      request,
      response,
      config,
      'payments',
      '/internal/v1/payments/vnpay/ipn' + providerQuery(request),
    )
  })
  // VNPay browser return: the signed result is checked for the signed-in customer.
  app.get('/api/v1/payments/vnpay/return', async (request, response) => {
    await proxyDomainRequest(
      request,
      response,
      config,
      'payments',
      '/internal/v1/payments/vnpay/return' + providerQuery(request),
      { actorRequired: true },
    )
  })
  app.get('/api/v1/payments/attempts/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'payment attempt')
    await proxyDomainRequest(
      request,
      response,
      config,
      'payments',
      `/internal/v1/payments/attempts/${id}`,
      { actorRequired: true, forwardClientIp: true },
    )
  })

  app.post('/api/v1/support/cases', async (request, response) => {
    const body = parseBody(
      z
        .object({
          name: z.string().trim().min(1).max(100),
          email: z.string().trim().email().max(254),
          phone: z
            .string()
            .trim()
            .regex(/^\+?[0-9 ()-]{7,19}$/)
            .optional(),
          message: z.string().trim().min(10).max(3000),
          consentAccepted: z.literal(true),
          website: z.string().max(200).optional(),
        })
        .strict(),
      request,
    )
    await proxyDomainRequest(request, response, config, 'support', '/internal/v1/support/cases', {
      method: 'POST',
      body,
      idempotency: true,
    })
  })
}

interface ProxyOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  actorRequired?: boolean
  idempotency?: boolean
  /** Forward the customer's IP address (required by payment providers). */
  forwardClientIp?: boolean
}

async function proxyDomainRequest(
  request: Request,
  response: Response,
  config: GatewayConfig,
  service: ServiceName,
  path: string,
  options: ProxyOptions = {},
): Promise<void> {
  const method = options.method ?? 'GET'
  const isMutation = method !== 'GET'
  try {
    if (isMutation) assertBrowserMutation(request, config)
    const actor = options.actorRequired ? await resolveActor(request, response, config) : undefined
    const target = config.services[service]
    const headers = new Headers({
      Accept: 'application/json',
      'X-CineVerse-Service-Token': target.token,
      'X-Request-Id': String(response.locals.requestId ?? ''),
    })
    if (actor) headers.set('X-CineVerse-Actor-Id', actor)
    if (options.forwardClientIp && request.ip) {
      headers.set('X-CineVerse-Client-Ip', request.ip.replace(/^::ffff:/, ''))
    }
    if (options.idempotency) {
      const key = request.header('idempotency-key')
      if (!key || key.length < 16 || key.length > 128 || !/^[-A-Za-z0-9_.:]+$/.test(key)) {
        throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
      }
      headers.set('Idempotency-Key', key)
    }
    if (method === 'GET') {
      const etag = request.header('if-none-match')
      if (etag) headers.set('If-None-Match', etag)
    } else {
      headers.set('Content-Type', 'application/json')
    }

    let upstream: globalThis.Response
    try {
      upstream = await fetch(target.url + path, {
        method,
        headers,
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(5000),
      })
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      throw new HttpError(
        timedOut ? 504 : 503,
        timedOut ? 'UPSTREAM_TIMEOUT' : 'SERVICE_UNAVAILABLE',
        timedOut ? 'The service request timed out.' : 'The service is temporarily unavailable.',
      )
    }

    response.setHeader(
      'Cache-Control',
      isMutation || options.actorRequired ? 'no-store' : 'no-cache',
    )
    for (const name of ['etag', 'x-catalog-revision', 'x-cinema-revision', 'vary']) {
      const value = upstream.headers.get(name)
      if (value) response.setHeader(name, value)
    }
    if (!isMutation && !options.actorRequired) {
      const cacheControl = upstream.headers.get('cache-control')
      if (cacheControl) response.setHeader('Cache-Control', cacheControl)
    }
    if (upstream.status === 304) {
      response.status(304).end()
      return
    }
    if (upstream.status === 204) {
      response.status(204).end()
      return
    }
    const text = await upstream.text()
    let payload: unknown
    try {
      payload = text ? JSON.parse(text) : {}
    } catch {
      throw new HttpError(502, 'UPSTREAM_INVALID', 'The service returned an invalid response.')
    }
    response.status(upstream.status).json(payload)
  } catch (error) {
    if (error instanceof HttpError) {
      response.setHeader('Cache-Control', 'no-store')
      response.status(error.status).json({
        error: { code: error.code, message: error.message, requestId: response.locals.requestId },
      })
      return
    }
    writeLog({
      level: 'error',
      event: 'gateway.proxy_failed',
      service,
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    response.status(503).json({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'The service is temporarily unavailable.',
        requestId: response.locals.requestId,
      },
    })
  }
}

async function proxySignedMedia(
  request: Request,
  response: Response,
  config: GatewayConfig,
  service: 'catalog' | 'cinema' | 'retail',
): Promise<void> {
  const target = config.services[service]
  const query = new URL(request.originalUrl, 'http://gateway.local').search
  try {
    const upstream = await fetch(`${target.url}/internal/v1/${service}/media${query}`, {
      headers: {
        Accept: 'image/jpeg,image/png,image/webp,image/avif',
        'X-CineVerse-Service-Token': target.token,
        'X-Request-Id': String(response.locals.requestId ?? ''),
      },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(5_000),
    })
    response.status(upstream.status)
    for (const name of ['content-type', 'cache-control', 'x-content-type-options']) {
      const value = upstream.headers.get(name)
      if (value) response.setHeader(name, value)
    }
    response.setHeader('X-Content-Type-Options', 'nosniff')
    // Signed images are embedded by the storefront/admin, which run on a different origin from the
    // gateway (e.g. :5173 vs :3001, or www vs api subdomain). helmet's default `same-origin` made the
    // browser discard them; `same-site` allows our own site while still blocking third-party embeds.
    if (upstream.ok) response.setHeader('Cross-Origin-Resource-Policy', 'same-site')
    response.send(Buffer.from(await upstream.arrayBuffer()))
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    writeLog({
      level: 'warn',
      event: 'gateway.media_proxy_failed',
      service,
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    response.setHeader('Cache-Control', 'no-store')
    response.status(timedOut ? 504 : 503).json({
      error: {
        code: timedOut ? 'UPSTREAM_TIMEOUT' : 'SERVICE_UNAVAILABLE',
        message: 'The image is temporarily unavailable.',
        requestId: response.locals.requestId,
      },
    })
  }
}

interface SupportStaffProxyOptions {
  method: 'GET' | 'PATCH' | 'POST'
  path: string
  body?: unknown
  idempotency?: boolean
  responseKind: 'list' | 'detail' | 'case' | 'note'
}

async function proxyCatalogStaffRequest(
  request: Request,
  response: Response,
  config: GatewayConfig,
  options: {
    method?: 'GET' | 'POST' | 'PATCH'
    path: string
    body?: unknown
    rawBody?: boolean
    mediaMetadata?: unknown
    idempotency?: boolean
    responseKind:
      | 'movie-list'
      | 'movie-detail'
      | 'content-list'
      | 'content-detail'
      | 'audit'
      | 'media'
      | 'unlink'
  },
): Promise<void> {
  try {
    const method = options.method ?? 'GET'
    if (method !== 'GET') assertBrowserMutation(request, config)
    const actorId = await resolveActor(request, response, config)
    const target = config.services.catalog
    const headers = new Headers({
      Accept: 'application/json',
      'X-CineVerse-Service-Token': target.token,
      'X-CineVerse-Staff-Id': actorId,
      'X-Request-Id': String(response.locals.requestId ?? ''),
      Cookie: request.headers.cookie ?? '',
    })
    if (options.rawBody) {
      if (!Buffer.isBuffer(request.body)) {
        throw new HttpError(415, 'MEDIA_UPLOAD_INVALID', 'Choose a supported image file.')
      }
      const contentType = z.enum(mediaContentTypes).safeParse(request.header('content-type'))
      if (!contentType.success || !options.mediaMetadata) {
        throw new HttpError(415, 'MEDIA_UPLOAD_INVALID', 'Choose a supported image file.')
      }
      headers.set('Content-Type', contentType.data)
      headers.set('X-Catalog-Media-Metadata', JSON.stringify(options.mediaMetadata))
    } else if (options.body !== undefined) {
      headers.set('Content-Type', 'application/json')
    }
    if (options.idempotency) {
      const key = request.header('idempotency-key')
      if (!key || key.length < 16 || key.length > 128 || !/^[-A-Za-z0-9_.:]+$/.test(key)) {
        throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
      }
      headers.set('Idempotency-Key', key)
    }
    let upstream: globalThis.Response
    try {
      upstream = await fetch(target.url + options.path, {
        method,
        headers,
        ...(options.rawBody
          ? { body: Uint8Array.from(request.body as Buffer) }
          : options.body === undefined
            ? {}
            : { body: JSON.stringify(options.body) }),
        cache: 'no-store',
        redirect: 'manual',
        // Artwork storage and signing need the same allowance as source-media uploads.
        signal: AbortSignal.timeout(options.rawBody ? 45_000 : 5_000),
      })
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      throw new HttpError(
        timedOut ? 504 : 503,
        timedOut ? 'CATALOG_TIMEOUT' : 'CATALOG_UNAVAILABLE',
        timedOut ? 'The catalog request timed out.' : 'Catalog is temporarily unavailable.',
      )
    }

    response.setHeader('Cache-Control', 'no-store')
    if (upstream.headers.get('idempotent-replay') === 'true') {
      response.setHeader('Idempotent-Replay', 'true')
    }
    for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
    let payload: unknown
    try {
      const text = await upstream.text()
      payload = text ? JSON.parse(text) : {}
    } catch {
      throw new HttpError(502, 'CATALOG_RESPONSE_INVALID', 'Catalog returned an invalid response.')
    }
    if (!upstream.ok) {
      const error = z
        .object({
          error: z
            .object({
              code: z.string().max(80),
              message: z.string().max(300),
              requestId: z.string().max(100).optional(),
            })
            .passthrough(),
        })
        .passthrough()
        .safeParse(payload)
      if (!error.success) {
        throw new HttpError(
          502,
          'CATALOG_RESPONSE_INVALID',
          'Catalog returned an invalid response.',
        )
      }
      response.status(upstream.status).json({
        error: {
          code: error.data.error.code,
          message: error.data.error.message,
          requestId: error.data.error.requestId ?? response.locals.requestId,
        },
      })
      return
    }

    if (options.responseKind === 'movie-list') {
      const result = adminCatalogMovieListResponseSchema.safeParse(payload)
      if (!result.success) {
        throw new HttpError(
          502,
          'CATALOG_RESPONSE_INVALID',
          'Catalog returned an invalid response.',
        )
      }
      response.status(upstream.status).json(result.data)
      return
    }
    if (options.responseKind === 'content-list') {
      const result = adminCatalogContentListResponseSchema.safeParse(payload)
      if (!result.success) {
        throw new HttpError(
          502,
          'CATALOG_RESPONSE_INVALID',
          'Catalog returned an invalid response.',
        )
      }
      response.status(upstream.status).json(result.data)
      return
    }
    if (options.responseKind === 'audit') {
      const result = adminCatalogAuditResponseSchema.safeParse(payload)
      if (!result.success) {
        throw new HttpError(
          502,
          'CATALOG_RESPONSE_INVALID',
          'Catalog returned an invalid audit response.',
        )
      }
      response.status(upstream.status).json(result.data)
      return
    }
    if (options.responseKind === 'media') {
      const result = adminCatalogMediaUploadResponseSchema.safeParse(payload)
      if (!result.success) {
        throw new HttpError(
          502,
          'CATALOG_RESPONSE_INVALID',
          'Catalog returned an invalid media response.',
        )
      }
      response.status(upstream.status).json(result.data)
      return
    }
    if (options.responseKind === 'unlink') {
      const result = z
        .object({ data: z.object({ unlinked: z.literal(true) }).strict() })
        .strict()
        .safeParse(payload)
      if (!result.success) {
        throw new HttpError(
          502,
          'CATALOG_RESPONSE_INVALID',
          'Catalog returned an invalid media response.',
        )
      }
      response.status(upstream.status).json(result.data)
      return
    }
    const detailSchema =
      options.responseKind === 'movie-detail'
        ? adminCatalogMovieDetailSchema
        : adminCatalogContentDetailSchema
    const result = z.object({ data: detailSchema }).strict().safeParse(payload)
    if (!result.success) {
      throw new HttpError(502, 'CATALOG_RESPONSE_INVALID', 'Catalog returned an invalid response.')
    }
    response.status(upstream.status).json(result.data)
  } catch (error) {
    response.setHeader('Cache-Control', 'no-store')
    if (error instanceof HttpError) {
      response.status(error.status).json({
        error: { code: error.code, message: error.message, requestId: response.locals.requestId },
      })
      return
    }
    writeLog({
      level: 'error',
      event: 'gateway.catalog_admin_proxy_failed',
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    response.status(503).json({
      error: {
        code: 'CATALOG_UNAVAILABLE',
        message: 'Catalog is temporarily unavailable.',
        requestId: response.locals.requestId,
      },
    })
  }
}

async function proxyCinemaStaffRequest(
  request: Request,
  response: Response,
  config: GatewayConfig,
  options: { path: string; responseKind: 'list' | 'detail' | 'schedules' | 'schedule' | 'pricing' },
): Promise<void> {
  try {
    const actorId = await resolveActor(request, response, config)
    const target = config.services.cinema
    let upstream: globalThis.Response
    try {
      upstream = await fetch(target.url + options.path, {
        headers: {
          Accept: 'application/json',
          'X-CineVerse-Service-Token': target.token,
          'X-CineVerse-Staff-Id': actorId,
          'X-Request-Id': String(response.locals.requestId ?? ''),
          Cookie: request.headers.cookie ?? '',
        },
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(5_000),
      })
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      throw new HttpError(
        timedOut ? 504 : 503,
        timedOut ? 'CINEMA_TIMEOUT' : 'CINEMA_UNAVAILABLE',
        timedOut ? 'The cinema request timed out.' : 'Cinema is temporarily unavailable.',
      )
    }

    response.setHeader('Cache-Control', 'no-store')
    for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
    let payload: unknown
    try {
      const text = await upstream.text()
      payload = text ? JSON.parse(text) : {}
    } catch {
      throw new HttpError(502, 'CINEMA_RESPONSE_INVALID', 'Cinema returned an invalid response.')
    }
    if (!upstream.ok) {
      const error = z
        .object({
          error: z
            .object({
              code: z.string().max(80),
              message: z.string().max(300),
              requestId: z.string().max(100).optional(),
            })
            .passthrough(),
        })
        .passthrough()
        .safeParse(payload)
      if (!error.success) {
        throw new HttpError(502, 'CINEMA_RESPONSE_INVALID', 'Cinema returned an invalid response.')
      }
      response.status(upstream.status).json({
        error: {
          code: error.data.error.code,
          message: error.data.error.message,
          requestId: error.data.error.requestId ?? response.locals.requestId,
        },
      })
      return
    }

    const schemas = {
      list: adminCinemaVenueListResponseSchema,
      detail: z.object({ data: adminCinemaVenueDetailSchema }).strict(),
      schedules: adminCinemaScheduleListResponseSchema,
      schedule: z.object({ data: adminCinemaScheduleSummarySchema }).strict(),
      pricing: adminCinemaPricingListResponseSchema,
    }
    const schema = schemas[options.responseKind]
    const result = schema.safeParse(payload)
    if (!result.success) {
      throw new HttpError(502, 'CINEMA_RESPONSE_INVALID', 'Cinema returned an invalid response.')
    }
    response.status(upstream.status).json(result.data)
  } catch (error) {
    response.setHeader('Cache-Control', 'no-store')
    if (error instanceof HttpError) {
      response.status(error.status).json({
        error: { code: error.code, message: error.message, requestId: response.locals.requestId },
      })
      return
    }
    writeLog({
      level: 'error',
      event: 'gateway.cinema_admin_proxy_failed',
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    response.status(503).json({
      error: {
        code: 'CINEMA_UNAVAILABLE',
        message: 'Cinema is temporarily unavailable.',
        requestId: response.locals.requestId,
      },
    })
  }
}

async function proxyBookingOfferRequest(
  request: Request,
  response: Response,
  config: GatewayConfig,
  options: { path: string; responseKind: 'concessions' | 'promotions' },
): Promise<void> {
  try {
    const actorId = await resolveActor(request, response, config)
    const target = config.services.booking
    let upstream: globalThis.Response
    try {
      upstream = await fetch(target.url + options.path, {
        headers: {
          Accept: 'application/json',
          'X-CineVerse-Service-Token': target.token,
          'X-CineVerse-Staff-Id': actorId,
          'X-Request-Id': String(response.locals.requestId ?? ''),
          Cookie: request.headers.cookie ?? '',
        },
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(5_000),
      })
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      throw new HttpError(
        timedOut ? 504 : 503,
        timedOut ? 'BOOKING_TIMEOUT' : 'BOOKING_UNAVAILABLE',
        timedOut ? 'The booking request timed out.' : 'Booking is temporarily unavailable.',
      )
    }

    response.setHeader('Cache-Control', 'no-store')
    for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
    let payload: unknown
    try {
      const text = await upstream.text()
      payload = text ? JSON.parse(text) : {}
    } catch {
      throw new HttpError(502, 'BOOKING_RESPONSE_INVALID', 'Booking returned an invalid response.')
    }
    if (!upstream.ok) {
      const error = z
        .object({
          error: z
            .object({
              code: z.string().max(80),
              message: z.string().max(300),
              requestId: z.string().max(100).optional(),
            })
            .passthrough(),
        })
        .passthrough()
        .safeParse(payload)
      if (!error.success) {
        throw new HttpError(
          502,
          'BOOKING_RESPONSE_INVALID',
          'Booking returned an invalid response.',
        )
      }
      response.status(upstream.status).json({
        error: {
          code: error.data.error.code,
          message: error.data.error.message,
          requestId: error.data.error.requestId ?? response.locals.requestId,
        },
      })
      return
    }

    const schema =
      options.responseKind === 'concessions'
        ? adminBookingConcessionListResponseSchema
        : adminBookingPromotionListResponseSchema
    const result = schema.safeParse(payload)
    if (!result.success) {
      throw new HttpError(502, 'BOOKING_RESPONSE_INVALID', 'Booking returned an invalid response.')
    }
    response.status(upstream.status).json(result.data)
  } catch (error) {
    response.setHeader('Cache-Control', 'no-store')
    if (error instanceof HttpError) {
      response.status(error.status).json({
        error: { code: error.code, message: error.message, requestId: response.locals.requestId },
      })
      return
    }
    writeLog({
      level: 'error',
      event: 'gateway.booking_admin_proxy_failed',
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    response.status(503).json({
      error: {
        code: 'BOOKING_UNAVAILABLE',
        message: 'Booking is temporarily unavailable.',
        requestId: response.locals.requestId,
      },
    })
  }
}

async function proxyRetailStaffRequest(
  request: Request,
  response: Response,
  config: GatewayConfig,
  options: { path: string; responseKind: 'list' | 'detail' },
): Promise<void> {
  try {
    const actorId = await resolveActor(request, response, config)
    const target = config.services.retail
    let upstream: globalThis.Response
    try {
      upstream = await fetch(target.url + options.path, {
        headers: {
          Accept: 'application/json',
          'X-CineVerse-Service-Token': target.token,
          'X-CineVerse-Staff-Id': actorId,
          'X-Request-Id': String(response.locals.requestId ?? ''),
          Cookie: request.headers.cookie ?? '',
        },
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(5_000),
      })
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      throw new HttpError(
        timedOut ? 504 : 503,
        timedOut ? 'RETAIL_TIMEOUT' : 'RETAIL_UNAVAILABLE',
        timedOut ? 'The Retail request timed out.' : 'Retail is temporarily unavailable.',
      )
    }

    response.setHeader('Cache-Control', 'no-store')
    for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
    let payload: unknown
    try {
      const text = await upstream.text()
      payload = text ? JSON.parse(text) : {}
    } catch {
      throw new HttpError(502, 'RETAIL_RESPONSE_INVALID', 'Retail returned an invalid response.')
    }
    if (!upstream.ok) {
      const error = z
        .object({
          error: z
            .object({
              code: z.string().max(80),
              message: z.string().max(300),
              requestId: z.string().max(100).optional(),
            })
            .passthrough(),
        })
        .passthrough()
        .safeParse(payload)
      if (!error.success) {
        throw new HttpError(502, 'RETAIL_RESPONSE_INVALID', 'Retail returned an invalid response.')
      }
      response.status(upstream.status).json({
        error: {
          code: error.data.error.code,
          message: error.data.error.message,
          requestId: error.data.error.requestId ?? response.locals.requestId,
        },
      })
      return
    }

    const schema =
      options.responseKind === 'list'
        ? adminRetailProductListResponseSchema
        : z.object({ data: adminRetailProductSchema }).strict()
    const result = schema.safeParse(payload)
    if (!result.success) {
      throw new HttpError(502, 'RETAIL_RESPONSE_INVALID', 'Retail returned an invalid response.')
    }
    response.status(upstream.status).json(result.data)
  } catch (error) {
    response.setHeader('Cache-Control', 'no-store')
    if (error instanceof HttpError) {
      response.status(error.status).json({
        error: { code: error.code, message: error.message, requestId: response.locals.requestId },
      })
      return
    }
    writeLog({
      level: 'error',
      event: 'gateway.retail_admin_proxy_failed',
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    response.status(503).json({
      error: {
        code: 'RETAIL_UNAVAILABLE',
        message: 'Retail is temporarily unavailable.',
        requestId: response.locals.requestId,
      },
    })
  }
}

async function proxyPaymentStaffRequest(
  request: Request,
  response: Response,
  config: GatewayConfig,
  options: { path: string; responseKind: 'list' | 'detail' },
): Promise<void> {
  try {
    const actorId = await resolveActor(request, response, config)
    const target = config.services.payments
    let upstream: globalThis.Response
    try {
      upstream = await fetch(target.url + options.path, {
        headers: {
          Accept: 'application/json',
          'X-CineVerse-Service-Token': target.token,
          'X-CineVerse-Staff-Id': actorId,
          'X-Request-Id': String(response.locals.requestId ?? ''),
          Cookie: request.headers.cookie ?? '',
        },
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(5_000),
      })
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      throw new HttpError(
        timedOut ? 504 : 503,
        timedOut ? 'PAYMENTS_TIMEOUT' : 'PAYMENTS_UNAVAILABLE',
        timedOut ? 'The Payments request timed out.' : 'Payments is temporarily unavailable.',
      )
    }

    response.setHeader('Cache-Control', 'no-store')
    for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
    let payload: unknown
    try {
      const text = await upstream.text()
      payload = text ? JSON.parse(text) : {}
    } catch {
      throw new HttpError(
        502,
        'PAYMENTS_RESPONSE_INVALID',
        'Payments returned an invalid response.',
      )
    }
    if (!upstream.ok) {
      const error = z
        .object({
          error: z
            .object({
              code: z.string().max(80),
              message: z.string().max(300),
              requestId: z.string().max(100).optional(),
            })
            .passthrough(),
        })
        .passthrough()
        .safeParse(payload)
      if (!error.success) {
        throw new HttpError(
          502,
          'PAYMENTS_RESPONSE_INVALID',
          'Payments returned an invalid response.',
        )
      }
      response.status(upstream.status).json({
        error: {
          code: error.data.error.code,
          message: error.data.error.message,
          requestId: error.data.error.requestId ?? response.locals.requestId,
        },
      })
      return
    }

    const schema =
      options.responseKind === 'list'
        ? adminPaymentAttemptListResponseSchema
        : z.object({ data: adminPaymentAttemptSchema }).strict()
    const result = schema.safeParse(payload)
    if (!result.success) {
      throw new HttpError(
        502,
        'PAYMENTS_RESPONSE_INVALID',
        'Payments returned an invalid response.',
      )
    }
    response.status(upstream.status).json(result.data)
  } catch (error) {
    response.setHeader('Cache-Control', 'no-store')
    if (error instanceof HttpError) {
      response.status(error.status).json({
        error: { code: error.code, message: error.message, requestId: response.locals.requestId },
      })
      return
    }
    writeLog({
      level: 'error',
      event: 'gateway.payments_admin_proxy_failed',
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    response.status(503).json({
      error: {
        code: 'PAYMENTS_UNAVAILABLE',
        message: 'Payments is temporarily unavailable.',
        requestId: response.locals.requestId,
      },
    })
  }
}

async function proxySupportStaffRequest(
  request: Request,
  response: Response,
  config: GatewayConfig,
  options: SupportStaffProxyOptions,
): Promise<void> {
  try {
    const isMutation = options.method !== 'GET'
    if (isMutation) assertBrowserMutation(request, config)
    const actorId = await resolveActor(request, response, config)
    const target = config.services.support
    const headers = new Headers({
      Accept: 'application/json',
      'X-CineVerse-Service-Token': target.token,
      'X-CineVerse-Staff-Token': config.supportStaffServiceToken,
      'X-CineVerse-Staff-Id': actorId,
      'X-Request-Id': String(response.locals.requestId ?? ''),
      Cookie: request.headers.cookie ?? '',
    })
    if (options.body !== undefined) headers.set('Content-Type', 'application/json')
    if (options.idempotency) {
      const key = request.header('idempotency-key')
      if (!key || key.length < 16 || key.length > 128 || !/^[-A-Za-z0-9_.:]+$/.test(key)) {
        throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
      }
      headers.set('Idempotency-Key', key)
    }

    let upstream: globalThis.Response
    try {
      upstream = await fetch(target.url + options.path, {
        method: options.method,
        headers,
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(5_000),
      })
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      throw new HttpError(
        timedOut ? 504 : 503,
        timedOut ? 'SUPPORT_TIMEOUT' : 'SUPPORT_UNAVAILABLE',
        timedOut ? 'The support request timed out.' : 'Support is temporarily unavailable.',
      )
    }

    response.setHeader('Cache-Control', 'no-store')
    for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
    if (upstream.headers.get('idempotent-replay') === 'true') {
      response.setHeader('Idempotent-Replay', 'true')
    }
    let payload: unknown
    try {
      const text = await upstream.text()
      payload = text ? JSON.parse(text) : {}
    } catch {
      throw new HttpError(502, 'SUPPORT_RESPONSE_INVALID', 'Support returned an invalid response.')
    }

    if (!upstream.ok) {
      const error = z
        .object({
          error: z
            .object({
              code: z.string().max(80),
              message: z.string().max(300),
              requestId: z.string().max(100).optional(),
            })
            .passthrough(),
        })
        .passthrough()
        .safeParse(payload)
      if (!error.success) {
        throw new HttpError(
          502,
          'SUPPORT_RESPONSE_INVALID',
          'Support returned an invalid response.',
        )
      }
      response.status(upstream.status).json({
        error: {
          code: error.data.error.code,
          message: error.data.error.message,
          requestId: error.data.error.requestId ?? response.locals.requestId,
        },
      })
      return
    }

    response
      .status(upstream.status)
      .json(sanitizeSupportStaffPayload(payload, options.responseKind))
  } catch (error) {
    response.setHeader('Cache-Control', 'no-store')
    if (error instanceof HttpError) {
      response.status(error.status).json({
        error: { code: error.code, message: error.message, requestId: response.locals.requestId },
      })
      return
    }
    writeLog({
      level: 'error',
      event: 'gateway.support_admin_proxy_failed',
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    response.status(503).json({
      error: {
        code: 'SUPPORT_UNAVAILABLE',
        message: 'Support is temporarily unavailable.',
        requestId: response.locals.requestId,
      },
    })
  }
}

function sanitizeSupportStaffPayload(
  payload: unknown,
  kind: SupportStaffProxyOptions['responseKind'],
): unknown {
  if (kind === 'note') {
    const parsed = z
      .object({ data: z.object({ status: z.literal('added') }).strict() })
      .strict()
      .safeParse(payload)
    if (!parsed.success) {
      throw new HttpError(502, 'SUPPORT_RESPONSE_INVALID', 'Support returned an invalid response.')
    }
    return parsed.data
  }

  if (kind === 'list') {
    const parsed = z
      .object({
        data: z.array(supportCaseSchema),
        page: z
          .object({
            limit: z.number().int().min(1).max(50),
            nextCursor: z.string().uuid().nullable(),
          })
          .strict(),
      })
      .strict()
      .safeParse(payload)
    if (!parsed.success) {
      throw new HttpError(502, 'SUPPORT_RESPONSE_INVALID', 'Support returned an invalid response.')
    }
    return {
      data: parsed.data.data.map((record) => sanitizeSupportCase(record, false)),
      page: parsed.data.page,
    }
  }

  if (kind === 'detail') {
    const parsed = z.object({ data: supportDetailSchema }).strict().safeParse(payload)
    if (!parsed.success) {
      throw new HttpError(502, 'SUPPORT_RESPONSE_INVALID', 'Support returned an invalid response.')
    }
    const record = parsed.data.data
    return {
      data: {
        ...sanitizeSupportCase(record, true),
        notes: record.notes.map((note) => ({
          staffLabel: 'Staff member',
          note: note.note,
          createdAt: note.createdAt,
        })),
        audit: record.audit.map((event) => ({
          actorType: event.actorType,
          action: event.action,
          previousStatus: event.previousStatus,
          nextStatus: event.nextStatus,
          createdAt: event.createdAt,
        })),
      },
    }
  }

  const parsed = z.object({ data: supportCaseSchema }).strict().safeParse(payload)
  if (!parsed.success) {
    throw new HttpError(502, 'SUPPORT_RESPONSE_INVALID', 'Support returned an invalid response.')
  }
  return { data: sanitizeSupportCase(parsed.data.data, true) }
}

function sanitizeSupportCase(
  record: z.infer<typeof supportCaseSchema>,
  includeMessage: boolean,
): Record<string, unknown> {
  return {
    id: record.id,
    name: record.name,
    email: '••••@••••',
    phone: record.phone ? `••••${record.phone.replace(/\D/g, '').slice(-2)}` : null,
    ...(includeMessage ? { message: record.message } : {}),
    status: record.status,
    consentVersion: record.consentVersion,
    consentedAt: record.consentedAt,
    retentionUntil: record.retentionUntil,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  }
}

export async function resolveActor(
  request: Request,
  response: Response,
  config: GatewayConfig,
): Promise<string> {
  const cookies = parseCookie(request.headers.cookie ?? '')
  if (!cookies[config.sessionCookieName]) {
    throw new HttpError(401, 'SESSION_REQUIRED', 'Please sign in to continue.')
  }
  let upstream: globalThis.Response
  try {
    upstream = await fetch(`${config.identityServiceUrl}/internal/identity/session`, {
      headers: {
        Accept: 'application/json',
        'X-CineVerse-Service-Token': config.internalServiceToken,
        Cookie: request.headers.cookie ?? '',
      },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    throw new HttpError(
      503,
      'IDENTITY_UNAVAILABLE',
      'Account verification is temporarily unavailable.',
    )
  }
  for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
  let payload: unknown
  try {
    payload = await upstream.json()
  } catch {
    throw new HttpError(
      503,
      'IDENTITY_RESPONSE_INVALID',
      'Account verification is temporarily unavailable.',
    )
  }
  const user =
    payload && typeof payload === 'object' && 'user' in payload
      ? (payload as { user?: unknown }).user
      : undefined
  const parsed = z.object({ id: z.string().uuid() }).passthrough().safeParse(user)
  if (!upstream.ok || !parsed.success) {
    if (upstream.status >= 500) {
      throw new HttpError(
        503,
        'IDENTITY_UNAVAILABLE',
        'Account verification is temporarily unavailable.',
      )
    }
    throw new HttpError(401, 'SESSION_REQUIRED', 'Please sign in to continue.')
  }
  return parsed.data.id
}

export function assertBrowserMutation(request: Request, config: GatewayConfig): void {
  const origin = request.header('origin')
  if (!origin || !config.runtime.corsOrigins.includes(origin)) {
    throw new HttpError(403, 'ORIGIN_INVALID', 'The request origin is not allowed.')
  }
  const cookies = parseCookie(request.headers.cookie ?? '')
  const expected = Buffer.from(cookies[config.csrfCookieName] ?? '')
  const actual = Buffer.from(request.header('x-csrf-token') ?? '')
  if (!expected.length || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw new HttpError(403, 'CSRF_INVALID', 'Refresh the page and try again.')
  }
}

function parseQuery<T extends z.ZodType>(schema: T, request: Request): z.infer<T> {
  const parsed = schema.safeParse(readQuery(request))
  if (!parsed.success) throw new HttpError(400, 'QUERY_INVALID', 'Check the query parameters.')
  return parsed.data
}

const mediaContentTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const

function parseMediaMetadataHeader(request: Request) {
  let value: unknown
  try {
    value = JSON.parse(request.header('x-catalog-media-metadata') ?? '')
  } catch {
    throw new HttpError(
      400,
      'MEDIA_METADATA_INVALID',
      'Check the image rights and alt-text fields.',
    )
  }
  const parsed = adminCatalogMediaUploadMetadataSchema.safeParse(value)
  if (!parsed.success) {
    throw new HttpError(
      400,
      'MEDIA_METADATA_INVALID',
      'Check the image rights and alt-text fields.',
    )
  }
  return parsed.data
}

function parseBody<T extends z.ZodType>(schema: T, request: Request): z.infer<T> {
  return parseValue(schema, request.body, 'REQUEST_INVALID', 'Check the submitted fields.')
}

function parseSlug(value: string): string {
  return parseValue(
    catalogSlugParamsSchema,
    { slug: value },
    'INVALID_SLUG',
    'A valid slug is required.',
  ).slug
}

function parseValue<T extends z.ZodType>(
  schema: T,
  value: unknown,
  code = 'REQUEST_INVALID',
  message = 'Check the submitted fields.',
): z.infer<T> {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw new HttpError(400, code, message)
  return parsed.data
}

/** Passes only VNPay's `vnp_*` parameters, re-encoded, to the Payments service. */
function providerQuery(request: Request): string {
  const params = new URLSearchParams()
  for (const [key, value] of new URL(request.originalUrl, 'http://gateway.local').searchParams) {
    if (/^vnp_[A-Za-z]{1,40}$/.test(key) && value.length <= 512) params.append(key, value)
  }
  const query = params.toString()
  return query ? '?' + query : ''
}

function readQuery(request: Request): Record<string, string> {
  return Object.fromEntries(
    new URL(request.originalUrl, 'http://gateway.local').searchParams.entries(),
  )
}

function encodeQuery(query: Record<string, unknown>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) params.set(key, String(value))
  }
  const encoded = params.toString()
  return encoded ? '?' + encoded : ''
}

function parseUuid(value: string, label: string): string {
  const parsed = z.string().uuid().safeParse(value)
  if (!parsed.success)
    throw new HttpError(400, 'INVALID_ID', 'A valid ' + label + ' ID is required.')
  return parsed.data
}

function assertEmptyBody(request: Request): void {
  if (
    request.body !== undefined &&
    (!request.body || typeof request.body !== 'object' || Object.keys(request.body).length > 0)
  ) {
    throw new HttpError(400, 'REQUEST_INVALID', 'This request takes no fields.')
  }
}

function rateLimited(response: Response): void {
  response.status(429).json({
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please try again later.',
      requestId: String(response.locals.requestId ?? ''),
    },
  })
}
