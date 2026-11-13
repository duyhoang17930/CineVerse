import express, { type Express, type Request, type Response } from 'express'
import { HttpError, writeLog } from '@cineverse/http'
import { z } from 'zod'
import {
  adminCinemaAuditQuerySchema,
  adminCinemaAuditResponseSchema,
  adminCinemaAuditoriumInputSchema,
  adminCinemaAuditoriumResponseSchema,
  adminCinemaAuditoriumUpdateSchema,
  adminCinemaCityInputSchema,
  adminCinemaCityListResponseSchema,
  adminCinemaCityQuerySchema,
  adminCinemaCityResponseSchema,
  adminCinemaCityUpdateSchema,
  adminCinemaDeleteCommandSchema,
  adminCinemaDeleteResponseSchema,
  adminCinemaFacilityListResponseSchema,
  adminCinemaGalleryOrderSchema,
  adminCinemaGalleryUploadMetadataSchema,
  adminCinemaMediaUpdateSchema,
  adminCinemaLayoutCreateSchema,
  adminCinemaLayoutResponseSchema,
  adminCinemaLayoutUpdateSchema,
  adminCinemaOverviewResponseSchema,
  adminCinemaPriceRuleInputSchema,
  adminCinemaPriceRuleListResponseSchema,
  adminCinemaPriceRuleQuerySchema,
  adminCinemaPriceRuleResponseSchema,
  adminCinemaPriceRuleRevisionSchema,
  adminCinemaPriceRuleUpdateSchema,
  adminCinemaSessionCommandSchema,
  adminCinemaSessionInputSchema,
  adminCinemaSessionListResponseSchema,
  adminCinemaSessionQuerySchema,
  adminCinemaSessionResponseSchema,
  adminCinemaSessionUpdateSchema,
  adminCinemaTicketClassInputSchema,
  adminCinemaTicketClassListResponseSchema,
  adminCinemaTicketClassQuerySchema,
  adminCinemaTicketClassResponseSchema,
  adminCinemaTicketClassUpdateSchema,
  adminCinemaVenueInputSchema,
  adminCinemaVenueManageResponseSchema,
  adminCinemaVenueUpdateSchema,
  adminCinemaWorkflowCommandSchema,
} from '@cineverse/contracts'
import type { GatewayConfig } from './config.js'
import { assertBrowserMutation, resolveActor } from './bff-routes.js'
import {
  encodeAdminQuery,
  parseAdminBody,
  parseAdminId,
  parseAdminQuery,
  proxyOwnerStaffRequest,
} from './admin-proxy.js'

const publicBase = '/api/v1/admin/cinema'
const ownerBase = '/internal/v1/cinema/staff'

/** Registers the cinema admin Gateway routes. Owned by the cinema admin workstream. */
export function registerCinemaAdminRoutes(app: Express, config: GatewayConfig): void {
  const proxy = (
    request: Request,
    response: Response,
    options: {
      method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
      path: string
      body?: unknown
      schema: z.ZodType
    },
  ) =>
    proxyOwnerStaffRequest(request, response, config, {
      service: 'cinema',
      ...options,
      idempotency: (options.method ?? 'GET') !== 'GET',
    })

  /** Maps `/x/:id/y` to the owner path with a validated ID. */
  const ownerPath = (template: string, request: Request) =>
    ownerBase +
    template.replace(':id', () => parseAdminId(request.params.id, 'cinema record'))

  function list(path: string, query: z.ZodType, schema: z.ZodType, owner = path) {
    app.get(publicBase + path, async (request, response) => {
      const parsed = parseAdminQuery(query, request) as Record<string, unknown>
      await proxy(request, response, { path: ownerBase + owner + encodeAdminQuery(parsed), schema })
    })
  }

  function read(path: string, schema: z.ZodType, owner = path) {
    app.get(publicBase + path, async (request, response) => {
      await proxy(request, response, { path: ownerPath(owner, request), schema })
    })
  }

  function write(
    method: 'POST' | 'PATCH' | 'DELETE',
    path: string,
    body: z.ZodType,
    schema: z.ZodType,
    owner = path,
  ) {
    const handler = async (request: Request, response: Response) => {
      const target = ownerPath(owner, request)
      const parsed = parseAdminBody(body, request)
      await proxy(request, response, { method, path: target, body: parsed, schema })
    }
    if (method === 'POST') app.post(publicBase + path, handler)
    else if (method === 'PATCH') app.patch(publicBase + path, handler)
    else app.delete(publicBase + path, handler)
  }

  /* ------------------------------------------------------------- reads */
  app.get(`${publicBase}/overview`, async (request, response) => {
    await proxy(request, response, {
      path: `${ownerBase}/overview`,
      schema: adminCinemaOverviewResponseSchema,
    })
  })
  app.get(`${publicBase}/facilities`, async (request, response) => {
    await proxy(request, response, {
      path: `${ownerBase}/facilities`,
      schema: adminCinemaFacilityListResponseSchema,
    })
  })
  list('/cities', adminCinemaCityQuerySchema, adminCinemaCityListResponseSchema)
  read('/cities/:id', adminCinemaCityResponseSchema)
  read('/venues/:id/manage', adminCinemaVenueManageResponseSchema)
  read('/auditoriums/:id', adminCinemaAuditoriumResponseSchema)
  read('/layouts/:id', adminCinemaLayoutResponseSchema)
  list('/sessions', adminCinemaSessionQuerySchema, adminCinemaSessionListResponseSchema)
  read('/sessions/:id', adminCinemaSessionResponseSchema)
  list('/ticket-classes', adminCinemaTicketClassQuerySchema, adminCinemaTicketClassListResponseSchema)
  read('/ticket-classes/:id', adminCinemaTicketClassResponseSchema)
  list('/price-rules', adminCinemaPriceRuleQuerySchema, adminCinemaPriceRuleListResponseSchema)
  read('/price-rules/:id', adminCinemaPriceRuleResponseSchema)
  list('/audit', adminCinemaAuditQuerySchema, adminCinemaAuditResponseSchema)

  /* ------------------------------------------------------------ writes */
  const del = adminCinemaDeleteCommandSchema
  const deleted = adminCinemaDeleteResponseSchema
  const workflow = adminCinemaWorkflowCommandSchema

  write('POST', '/cities', adminCinemaCityInputSchema, adminCinemaCityResponseSchema)
  write('PATCH', '/cities/:id', adminCinemaCityUpdateSchema, adminCinemaCityResponseSchema)
  write('POST', '/cities/:id/commands', workflow, adminCinemaCityResponseSchema)
  write('DELETE', '/cities/:id', del, deleted)

  write('POST', '/venues', adminCinemaVenueInputSchema, adminCinemaVenueManageResponseSchema)
  write('PATCH', '/venues/:id', adminCinemaVenueUpdateSchema, adminCinemaVenueManageResponseSchema)
  write('POST', '/venues/:id/commands', workflow, adminCinemaVenueManageResponseSchema)
  write('DELETE', '/venues/:id', del, deleted)

  app.post(
    `${publicBase}/venues/:id/gallery`,
    express.raw({ type: [...galleryMediaTypes], limit: '10mb' }),
    async (request, response) => {
      await proxyGalleryUpload(request, response, config)
    },
  )
  write('PATCH', '/media/:id', adminCinemaMediaUpdateSchema, adminCinemaVenueManageResponseSchema)
  write(
    'POST',
    '/venues/:id/gallery/order',
    adminCinemaGalleryOrderSchema,
    adminCinemaVenueManageResponseSchema,
  )

  write(
    'POST',
    '/venues/:id/auditoriums',
    adminCinemaAuditoriumInputSchema,
    adminCinemaAuditoriumResponseSchema,
  )
  write(
    'PATCH',
    '/auditoriums/:id',
    adminCinemaAuditoriumUpdateSchema,
    adminCinemaAuditoriumResponseSchema,
  )
  write('POST', '/auditoriums/:id/commands', workflow, adminCinemaAuditoriumResponseSchema)
  write('DELETE', '/auditoriums/:id', del, deleted)

  write(
    'POST',
    '/auditoriums/:id/layouts',
    adminCinemaLayoutCreateSchema,
    adminCinemaLayoutResponseSchema,
  )
  write('PATCH', '/layouts/:id', adminCinemaLayoutUpdateSchema, adminCinemaLayoutResponseSchema)
  write('POST', '/layouts/:id/commands', workflow, adminCinemaLayoutResponseSchema)
  write('DELETE', '/layouts/:id', del, deleted)

  write('POST', '/sessions', adminCinemaSessionInputSchema, adminCinemaSessionResponseSchema)
  write('PATCH', '/sessions/:id', adminCinemaSessionUpdateSchema, adminCinemaSessionResponseSchema)
  write(
    'POST',
    '/sessions/:id/commands',
    adminCinemaSessionCommandSchema,
    adminCinemaSessionResponseSchema,
  )
  write('DELETE', '/sessions/:id', del, deleted)

  write(
    'POST',
    '/ticket-classes',
    adminCinemaTicketClassInputSchema,
    adminCinemaTicketClassResponseSchema,
  )
  write(
    'PATCH',
    '/ticket-classes/:id',
    adminCinemaTicketClassUpdateSchema,
    adminCinemaTicketClassResponseSchema,
  )
  write('POST', '/ticket-classes/:id/commands', workflow, adminCinemaTicketClassResponseSchema)
  write('DELETE', '/ticket-classes/:id', del, deleted)

  write('POST', '/price-rules', adminCinemaPriceRuleInputSchema, adminCinemaPriceRuleResponseSchema)
  write(
    'PATCH',
    '/price-rules/:id',
    adminCinemaPriceRuleUpdateSchema,
    adminCinemaPriceRuleResponseSchema,
  )
  write('POST', '/price-rules/:id/commands', workflow, adminCinemaPriceRuleResponseSchema)
  write(
    'POST',
    '/price-rules/:id/revisions',
    adminCinemaPriceRuleRevisionSchema,
    adminCinemaPriceRuleResponseSchema,
  )
  write('DELETE', '/price-rules/:id', del, deleted)
}

const galleryMediaTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const

/** Streams one validated venue gallery image to the Cinema owner service. */
async function proxyGalleryUpload(
  request: Request,
  response: Response,
  config: GatewayConfig,
): Promise<void> {
  response.setHeader('Cache-Control', 'no-store')
  try {
    assertBrowserMutation(request, config)
    const venueId = parseAdminId(request.params.id, 'cinema venue')
    const mediaType = z.enum(galleryMediaTypes).safeParse(request.header('content-type'))
    if (!mediaType.success || !Buffer.isBuffer(request.body) || request.body.byteLength < 1) {
      throw new HttpError(415, 'MEDIA_UPLOAD_INVALID', 'Hãy chọn tệp ảnh JPEG, PNG, WebP hoặc AVIF.')
    }
    const parsedMetadata = adminCinemaGalleryUploadMetadataSchema.safeParse(
      Object.fromEntries(new URL(request.originalUrl, 'http://gateway.local').searchParams.entries()),
    )
    if (!parsedMetadata.success) {
      throw new HttpError(400, 'MEDIA_METADATA_INVALID', 'Thiếu mô tả ảnh (alt text).')
    }
    const metadata = encodeURIComponent(JSON.stringify(parsedMetadata.data))
    const key = request.header('idempotency-key')
    if (!key || key.length < 16 || key.length > 128 || !/^[-A-Za-z0-9_.:]+$/.test(key)) {
      throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
    }
    const actorId = await resolveActor(request, response, config)
    const target = config.services.cinema
    let upstream: globalThis.Response
    try {
      upstream = await fetch(`${target.url}/internal/v1/cinema/staff/venues/${venueId}/gallery`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': mediaType.data,
          'Idempotency-Key': key,
          'X-Cinema-Media-Metadata': metadata,
          'X-CineVerse-Service-Token': target.token,
          'X-CineVerse-Staff-Id': actorId,
          'X-Request-Id': String(response.locals.requestId ?? ''),
          Cookie: request.headers.cookie ?? '',
        },
        body: new Uint8Array(request.body),
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(20_000),
      })
    } catch {
      throw new HttpError(503, 'CINEMA_UNAVAILABLE', 'Cinema is temporarily unavailable.')
    }
    for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
    if (upstream.headers.get('idempotent-replay') === 'true') {
      response.setHeader('Idempotent-Replay', 'true')
    }
    let payload: unknown
    try {
      const text = await upstream.text()
      payload = text ? JSON.parse(text) : {}
    } catch {
      throw new HttpError(502, 'CINEMA_RESPONSE_INVALID', 'Cinema returned an invalid response.')
    }
    if (!upstream.ok) {
      const error = z
        .object({ error: z.object({ code: z.string().max(80), message: z.string().max(300) }).passthrough() })
        .passthrough()
        .safeParse(payload)
      if (!error.success) {
        throw new HttpError(502, 'CINEMA_RESPONSE_INVALID', 'Cinema returned an invalid response.')
      }
      response.status(upstream.status).json({
        error: { ...error.data.error, requestId: response.locals.requestId },
      })
      return
    }
    const result = adminCinemaVenueManageResponseSchema.safeParse(payload)
    if (!result.success) {
      writeLog({ level: 'error', event: 'gateway.cinema_gallery_response_invalid' })
      throw new HttpError(502, 'CINEMA_RESPONSE_INVALID', 'Cinema returned an invalid response.')
    }
    response.status(upstream.status).json(result.data)
  } catch (error) {
    if (error instanceof HttpError) {
      response.status(error.status).json({
        error: { code: error.code, message: error.message, requestId: response.locals.requestId },
      })
      return
    }
    response.status(503).json({
      error: {
        code: 'CINEMA_UNAVAILABLE',
        message: 'Cinema is temporarily unavailable.',
        requestId: response.locals.requestId,
      },
    })
  }
}
