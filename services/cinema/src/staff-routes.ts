import type { Pool } from '@cineverse/database'
import {
  adminCinemaAuditQuerySchema,
  adminCinemaAuditoriumInputSchema,
  adminCinemaAuditoriumUpdateSchema,
  adminCinemaCityInputSchema,
  adminCinemaCityQuerySchema,
  adminCinemaCityUpdateSchema,
  adminCinemaDeleteCommandSchema,
  adminCinemaGalleryOrderSchema,
  adminCinemaGalleryUploadMetadataSchema,
  adminCinemaMediaUpdateSchema,
  adminCinemaLayoutCreateSchema,
  adminCinemaLayoutUpdateSchema,
  adminCinemaPriceRuleInputSchema,
  adminCinemaPriceRuleQuerySchema,
  adminCinemaPriceRuleRevisionSchema,
  adminCinemaPriceRuleUpdateSchema,
  adminCinemaSessionCommandSchema,
  adminCinemaSessionInputSchema,
  adminCinemaSessionQuerySchema,
  adminCinemaSessionUpdateSchema,
  adminCinemaTicketClassInputSchema,
  adminCinemaTicketClassQuerySchema,
  adminCinemaTicketClassUpdateSchema,
  adminCinemaVenueInputSchema,
  adminCinemaVenueUpdateSchema,
  adminCinemaWorkflowCommandSchema,
  type AdminCinemaEntity,
} from '@cineverse/contracts'
import { HttpError, writeLog } from '@cineverse/http'
import express, { type Express, type Request, type Response } from 'express'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { requireCinemaStaff, type CinemaStaffPermission } from './auth.js'
import type { CinemaConfig } from './config.js'
import { runCinemaStaffCommand } from './staff-command.js'
import * as mutations from './staff-mutations.js'
import type { MutationContext } from './staff-mutations.js'
import {
  getStaffAuditorium,
  getStaffCity,
  getStaffLayout,
  getStaffOverview,
  getStaffPriceRule,
  getStaffSession,
  getStaffTicketClass,
  getStaffVenueManage,
  listStaffAudit,
  listStaffCities,
  listStaffFacilities,
  listStaffPriceRules,
  listStaffSessions,
  listStaffTicketClasses,
} from './staff-repository.js'

const base = '/internal/v1/cinema/staff'

type Result = { entityType: AdminCinemaEntity; entityId: string }

const readPermission: Record<AdminCinemaEntity, CinemaStaffPermission> = {
  cities: 'cinema.venues.read',
  venues: 'cinema.venues.read',
  auditoriums: 'cinema.venues.read',
  auditorium_layouts: 'cinema.venues.read',
  sessions: 'cinema.sessions.read',
  ticket_classes: 'cinema.pricing.read',
  pricing_rules: 'cinema.pricing.read',
}

/** Registers the Cinema staff management API (reads, draft writes and lifecycle commands). */
export function registerCinemaStaffRoutes(app: Express, pool: Pool, config: CinemaConfig): void {
  const signMedia = (objectPath: string): string | null => {
    try {
      return config.mediaStore.createSignedUrl('cinema-private', objectPath)
    } catch {
      return null
    }
  }
  const readers: Record<AdminCinemaEntity, (pool: Pool, id: string) => Promise<unknown>> = {
    cities: getStaffCity,
    venues: (db, id) => getStaffVenueManage(db, id, signMedia),
    auditoriums: getStaffAuditorium,
    auditorium_layouts: getStaffLayout,
    sessions: getStaffSession,
    ticket_classes: getStaffTicketClass,
    pricing_rules: getStaffPriceRule,
  }

  /* ------------------------------------------------------------- reads */

  app.get(`${base}/overview`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    await requireCinemaStaff(request, response, config, 'cinema.venues.read')
    response.json({ data: await getStaffOverview(pool) })
  })

  app.get(`${base}/cities`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminCinemaCityQuerySchema, request)
    await requireCinemaStaff(request, response, config, 'cinema.venues.read')
    sendPage(response, await listStaffCities(pool, query), query.limit, (row) => row.id)
  })

  app.get(`${base}/facilities`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    await requireCinemaStaff(request, response, config, 'cinema.venues.read')
    response.json({ data: await listStaffFacilities(pool) })
  })

  detailRoute(`${base}/cities/:id`, 'cities')
  detailRoute(`${base}/venues/:id/manage`, 'venues')
  detailRoute(`${base}/auditoriums/:id`, 'auditoriums')
  detailRoute(`${base}/layouts/:id`, 'auditorium_layouts')
  detailRoute(`${base}/sessions/:id`, 'sessions')
  detailRoute(`${base}/ticket-classes/:id`, 'ticket_classes')
  detailRoute(`${base}/price-rules/:id`, 'pricing_rules')

  app.get(`${base}/sessions`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminCinemaSessionQuerySchema, request)
    await requireCinemaStaff(request, response, config, 'cinema.sessions.read')
    const after = decodeSessionCursor(query.cursor)
    const rows = await listStaffSessions(pool, query, after)
    const hasMore = rows.length > query.limit
    const data = rows.slice(0, query.limit)
    const last = data.at(-1)
    response.json({
      data,
      page: {
        limit: query.limit,
        nextCursor:
          hasMore && last
            ? Buffer.from(JSON.stringify([last.startsAt, last.id])).toString('base64url')
            : null,
      },
    })
  })

  app.get(`${base}/ticket-classes`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminCinemaTicketClassQuerySchema, request)
    await requireCinemaStaff(request, response, config, 'cinema.pricing.read')
    sendPage(response, await listStaffTicketClasses(pool, query), query.limit, (row) => row.id)
  })

  app.get(`${base}/price-rules`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminCinemaPriceRuleQuerySchema, request)
    await requireCinemaStaff(request, response, config, 'cinema.pricing.read')
    sendPage(response, await listStaffPriceRules(pool, query), query.limit, (row) => row.id)
  })

  app.get(`${base}/audit`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminCinemaAuditQuerySchema, request)
    await requireCinemaStaff(request, response, config, readPermission[query.entityType])
    response.json({ data: await listStaffAudit(pool, query.entityType, query.entityId) })
  })

  /* ------------------------------------------------------------ writes */

  // Cities
  mutation('post', `${base}/cities`, {
    schema: adminCinemaCityInputSchema,
    permission: () => 'cinema.venues.manage',
    operation: 'cities.create',
    created: true,
    run: (context, _id, body) => mutations.createCity(context, body),
  })
  mutation('patch', `${base}/cities/:id`, {
    schema: adminCinemaCityUpdateSchema,
    permission: () => 'cinema.venues.manage',
    operation: 'cities.update',
    run: (context, id, body) => mutations.updateCity(context, id!, body),
  })
  mutation('post', `${base}/cities/:id/commands`, {
    schema: adminCinemaWorkflowCommandSchema,
    permission: () => 'cinema.venues.manage',
    operation: 'cities.command',
    run: (context, id, body) => mutations.commandCity(context, id!, body),
  })
  deletion(`${base}/cities/:id`, 'cinema.venues.manage', 'cities', mutations.deleteCity)

  // Venues
  mutation('post', `${base}/venues`, {
    schema: adminCinemaVenueInputSchema,
    permission: () => 'cinema.venues.manage',
    operation: 'venues.create',
    created: true,
    run: (context, _id, body) => mutations.createVenue(context, body),
  })
  mutation('patch', `${base}/venues/:id`, {
    schema: adminCinemaVenueUpdateSchema,
    permission: () => 'cinema.venues.manage',
    operation: 'venues.update',
    run: (context, id, body) => mutations.updateVenue(context, id!, body),
  })
  mutation('post', `${base}/venues/:id/commands`, {
    schema: adminCinemaWorkflowCommandSchema,
    permission: () => 'cinema.venues.manage',
    operation: 'venues.command',
    run: (context, id, body) => mutations.commandVenue(context, id!, body),
  })
  deletion(`${base}/venues/:id`, 'cinema.venues.manage', 'venues', mutations.deleteVenue)

  // Venue gallery
  app.post(
    `${base}/venues/:id/gallery`,
    express.raw({ type: [...galleryMediaTypes], limit: '10mb' }),
    async (request: Request, response: Response) => {
      response.setHeader('Cache-Control', 'no-store')
      const venueId = parseId(request.params.id)
      const upload = parseGalleryUpload(request)
      const permission: CinemaStaffPermission = 'cinema.venues.manage'
      const actorId = await requireCinemaStaff(request, response, config, permission)
      const requestId = resolveRequestId(request, response)
      const hash = createHash('sha256').update(upload.bytes).digest('hex')
      const extension = upload.mediaType === 'image/jpeg' ? 'jpg' : upload.mediaType.slice(6)
      const objectPath = `venues/${venueId}/${hash}.${extension}`
      try {
        await config.mediaStore.writeIfAbsent('cinema-private', objectPath, upload.bytes)
      } catch (error) {
        writeLog({
          level: 'warn',
          event: 'cinema.media_upload_failed',
          errorType: error instanceof Error ? error.name : 'UnknownError',
        })
        throw new HttpError(503, 'MEDIA_STORAGE_UNAVAILABLE', 'Không lưu được ảnh. Hãy thử lại.')
      }
      const result = await runCinemaStaffCommand(
        pool,
        {
          actorId,
          requestId,
          permission,
          idempotencyKey: idempotencyKey(request),
          operation: 'venues.gallery_add',
          fingerprint: { venueId, hash, metadata: upload.metadata },
        },
        (client) =>
          mutations.addGalleryImage({ client, sourceReference: `staff-request:${requestId}` }, venueId, {
            objectPath,
            mediaType: upload.mediaType,
            altText: upload.metadata.altText,
            rightsOwner: upload.metadata.rightsOwner ?? null,
            licenseReference: upload.metadata.licenseReference ?? null,
          }),
      )
      const data = await readers.venues(pool, result.entityId)
      if (result.replay) response.setHeader('Idempotent-Replay', 'true')
      response.status(result.replay ? 200 : 201).json({ data })
    },
  )
  mutation('patch', `${base}/media/:id`, {
    schema: adminCinemaMediaUpdateSchema,
    permission: () => 'cinema.venues.manage',
    operation: 'venues.gallery_media_update',
    run: (context, id, body) => mutations.updateGalleryMedia(context, id!, body),
  })
  mutation('post', `${base}/venues/:id/gallery/order`, {
    schema: adminCinemaGalleryOrderSchema,
    permission: () => 'cinema.venues.manage',
    operation: 'venues.gallery_order',
    run: (context, id, body) => mutations.reorderGallery(context, id!, body.assetIds),
  })

  // Auditoriums
  mutation('post', `${base}/venues/:id/auditoriums`, {
    schema: adminCinemaAuditoriumInputSchema,
    permission: () => 'cinema.layouts.manage',
    operation: 'auditoriums.create',
    created: true,
    run: (context, id, body) => mutations.createAuditorium(context, id!, body),
  })
  mutation('patch', `${base}/auditoriums/:id`, {
    schema: adminCinemaAuditoriumUpdateSchema,
    permission: () => 'cinema.layouts.manage',
    operation: 'auditoriums.update',
    run: (context, id, body) => mutations.updateAuditorium(context, id!, body),
  })
  mutation('post', `${base}/auditoriums/:id/commands`, {
    schema: adminCinemaWorkflowCommandSchema,
    permission: () => 'cinema.layouts.manage',
    operation: 'auditoriums.command',
    run: (context, id, body) => mutations.commandAuditorium(context, id!, body),
  })
  deletion(`${base}/auditoriums/:id`, 'cinema.layouts.manage', 'auditoriums', mutations.deleteAuditorium)

  // Layouts
  mutation('post', `${base}/auditoriums/:id/layouts`, {
    schema: adminCinemaLayoutCreateSchema,
    permission: () => 'cinema.layouts.manage',
    operation: 'layouts.create',
    created: true,
    run: (context, id, body) => mutations.createLayout(context, id!, body.spec),
  })
  mutation('patch', `${base}/layouts/:id`, {
    schema: adminCinemaLayoutUpdateSchema,
    permission: () => 'cinema.layouts.manage',
    operation: 'layouts.update',
    run: (context, id, body) => mutations.updateLayout(context, id!, body.spec, body.expectedUpdatedAt),
  })
  mutation('post', `${base}/layouts/:id/commands`, {
    schema: adminCinemaWorkflowCommandSchema,
    permission: () => 'cinema.layouts.manage',
    operation: 'layouts.command',
    run: (context, id, body) => mutations.commandLayout(context, id!, body),
  })
  deletion(`${base}/layouts/:id`, 'cinema.layouts.manage', 'auditorium_layouts', mutations.deleteLayout)

  // Sessions
  mutation('post', `${base}/sessions`, {
    schema: adminCinemaSessionInputSchema,
    permission: () => 'cinema.sessions.manage',
    operation: 'sessions.create',
    created: true,
    run: (context, _id, body) => mutations.createSession(context, body),
  })
  mutation('patch', `${base}/sessions/:id`, {
    schema: adminCinemaSessionUpdateSchema,
    permission: () => 'cinema.sessions.manage',
    operation: 'sessions.update',
    run: (context, id, body) =>
      mutations.updateSession(context, id!, body.session, body.expectedUpdatedAt),
  })
  mutation('post', `${base}/sessions/:id/commands`, {
    schema: adminCinemaSessionCommandSchema,
    permission: () => 'cinema.sessions.manage',
    operation: 'sessions.command',
    reasonCode: (body) => body.reasonCode,
    run: (context, id, body) => mutations.commandSession(context, id!, body),
  })
  deletion(`${base}/sessions/:id`, 'cinema.sessions.manage', 'sessions', mutations.deleteSession)

  // Ticket classes
  mutation('post', `${base}/ticket-classes`, {
    schema: adminCinemaTicketClassInputSchema,
    permission: () => 'cinema.pricing.manage',
    operation: 'ticket_classes.create',
    created: true,
    run: (context, _id, body) => mutations.createTicketClass(context, body),
  })
  mutation('patch', `${base}/ticket-classes/:id`, {
    schema: adminCinemaTicketClassUpdateSchema,
    permission: () => 'cinema.pricing.manage',
    operation: 'ticket_classes.update',
    run: (context, id, body) => mutations.updateTicketClass(context, id!, body),
  })
  mutation('post', `${base}/ticket-classes/:id/commands`, {
    schema: adminCinemaWorkflowCommandSchema,
    permission: (body) => (body.action === 'publish' ? 'cinema.pricing.publish' : 'cinema.pricing.manage'),
    operation: 'ticket_classes.command',
    run: (context, id, body) => mutations.commandTicketClass(context, id!, body),
  })
  deletion(`${base}/ticket-classes/:id`, 'cinema.pricing.manage', 'ticket_classes', mutations.deleteTicketClass)

  // Price rules
  mutation('post', `${base}/price-rules`, {
    schema: adminCinemaPriceRuleInputSchema,
    permission: () => 'cinema.pricing.manage',
    operation: 'pricing_rules.create',
    created: true,
    run: (context, _id, body) => mutations.createPriceRule(context, body),
  })
  mutation('patch', `${base}/price-rules/:id`, {
    schema: adminCinemaPriceRuleUpdateSchema,
    permission: () => 'cinema.pricing.manage',
    operation: 'pricing_rules.update',
    run: (context, id, body) =>
      mutations.updatePriceRule(context, id!, body.rule, body.expectedUpdatedAt),
  })
  mutation('post', `${base}/price-rules/:id/commands`, {
    schema: adminCinemaWorkflowCommandSchema,
    permission: (body) => (body.action === 'publish' ? 'cinema.pricing.publish' : 'cinema.pricing.manage'),
    operation: 'pricing_rules.command',
    run: (context, id, body) => mutations.commandPriceRule(context, id!, body),
  })
  mutation('post', `${base}/price-rules/:id/revisions`, {
    schema: adminCinemaPriceRuleRevisionSchema,
    permission: () => 'cinema.pricing.manage',
    operation: 'pricing_rules.revise',
    created: true,
    run: (context, id, body) => mutations.revisePriceRule(context, id!, body.expectedUpdatedAt),
  })
  deletion(`${base}/price-rules/:id`, 'cinema.pricing.manage', 'pricing_rules', mutations.deletePriceRule)

  /* ----------------------------------------------------------- helpers */

  function detailRoute(path: string, entity: AdminCinemaEntity): void {
    app.get(path, async (request, response) => {
      response.setHeader('Cache-Control', 'no-store')
      const id = parseId(request.params.id)
      await requireCinemaStaff(request, response, config, readPermission[entity])
      const data = await readers[entity](pool, id)
      if (!data) throw new HttpError(404, 'CINEMA_RECORD_NOT_FOUND', 'Không tìm thấy bản ghi.')
      response.json({ data })
    })
  }

  function mutation<S extends z.ZodType>(
    method: 'post' | 'patch',
    path: string,
    options: {
      schema: S
      permission: (body: z.infer<S>) => CinemaStaffPermission
      operation: string
      created?: boolean
      reasonCode?: (body: z.infer<S>) => string | undefined
      run: (context: MutationContext, id: string | undefined, body: z.infer<S>) => Promise<Result>
    },
  ): void {
    app[method](path, async (request: Request, response: Response) => {
      response.setHeader('Cache-Control', 'no-store')
      const id = path.includes(':id') ? parseId(request.params.id) : undefined
      const body = parseBody(options.schema, request)
      const permission = options.permission(body)
      const actorId = await requireCinemaStaff(request, response, config, permission)
      const requestId = resolveRequestId(request, response)
      const reasonCode = options.reasonCode?.(body)
      const result = await runCinemaStaffCommand(
        pool,
        {
          actorId,
          requestId,
          permission,
          idempotencyKey: idempotencyKey(request),
          operation: options.operation,
          fingerprint: { id: id ?? null, body },
          ...(reasonCode ? { reasonCode } : {}),
        },
        (client) => options.run({ client, sourceReference: `staff-request:${requestId}` }, id, body),
      )
      const data = await readers[result.entityType](pool, result.entityId)
      if (!data) throw new HttpError(404, 'CINEMA_RECORD_NOT_FOUND', 'Không tìm thấy bản ghi.')
      if (result.replay) response.setHeader('Idempotent-Replay', 'true')
      response.status(options.created && !result.replay ? 201 : 200).json({ data })
    })
  }

  function deletion(
    path: string,
    permission: CinemaStaffPermission,
    entity: AdminCinemaEntity,
    run: (context: MutationContext, id: string, expected: string) => Promise<Result>,
  ): void {
    app.delete(path, async (request, response) => {
      response.setHeader('Cache-Control', 'no-store')
      const id = parseId(request.params.id)
      const body = parseBody(adminCinemaDeleteCommandSchema, request)
      const actorId = await requireCinemaStaff(request, response, config, permission)
      const requestId = resolveRequestId(request, response)
      const result = await runCinemaStaffCommand(
        pool,
        {
          actorId,
          requestId,
          permission,
          idempotencyKey: idempotencyKey(request),
          operation: `${entity}.delete`,
          fingerprint: { id, body },
        },
        (client) => run({ client, sourceReference: `staff-request:${requestId}` }, id, body.expectedUpdatedAt),
      )
      if (result.replay) response.setHeader('Idempotent-Replay', 'true')
      response.json({ data: { id: result.entityId, deleted: true } })
    })
  }
}

function sendPage<T>(response: Response, rows: T[], limit: number, key: (row: T) => string): void {
  const hasMore = rows.length > limit
  const data = rows.slice(0, limit)
  const last = data.at(-1)
  response.json({ data, page: { limit, nextCursor: hasMore && last ? key(last) : null } })
}

function parseId(value: unknown): string {
  const parsed = z.string().uuid().safeParse(value)
  if (!parsed.success) throw new HttpError(400, 'INVALID_ID', 'Mã bản ghi không hợp lệ.')
  return parsed.data
}

function parseBody<S extends z.ZodType>(schema: S, request: Request): z.infer<S> {
  const parsed = schema.safeParse(request.body ?? {})
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const field = issue?.path.join('.') || 'request'
    throw new HttpError(400, 'VALIDATION_ERROR', `Kiểm tra lại dữ liệu (${field}).`)
  }
  return parsed.data
}

function parseQuery<S extends z.ZodType>(schema: S, request: Request): z.infer<S> {
  const url = new URL(request.originalUrl, 'http://cinema.local')
  const parsed = schema.safeParse(Object.fromEntries(url.searchParams.entries()))
  if (!parsed.success) throw new HttpError(400, 'QUERY_INVALID', 'Tham số truy vấn không hợp lệ.')
  return parsed.data
}

function idempotencyKey(request: Request): string {
  const key = request.header('idempotency-key')
  if (!key || key.length < 16 || key.length > 128 || !/^[-A-Za-z0-9_.:]+$/.test(key)) {
    throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
  }
  return key
}

function resolveRequestId(request: Request, response: Response): string {
  const header = z.string().uuid().safeParse(request.header('x-request-id'))
  if (header.success) return header.data
  const local = z.string().uuid().safeParse(response.locals.requestId)
  if (local.success) return local.data
  throw new HttpError(400, 'REQUEST_ID_INVALID', 'The request could not be correlated safely.')
}

function decodeSessionCursor(value?: string): { startsAt: string; id: string } | undefined {
  if (!value) return undefined
  try {
    const decoded: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'))
    const parsed = z.tuple([z.string().datetime(), z.string().uuid()]).safeParse(decoded)
    if (parsed.success) return { startsAt: parsed.data[0], id: parsed.data[1] }
  } catch {
    // fall through
  }
  throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
}

const galleryMediaTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const
type GalleryMediaType = (typeof galleryMediaTypes)[number]

function parseGalleryUpload(request: Request): {
  bytes: Buffer
  mediaType: GalleryMediaType
  metadata: z.infer<typeof adminCinemaGalleryUploadMetadataSchema>
} {
  const mediaType = z.enum(galleryMediaTypes).safeParse(request.header('content-type'))
  const bytes = request.body
  if (!mediaType.success || !Buffer.isBuffer(bytes) || bytes.byteLength < 16) {
    throw new HttpError(415, 'MEDIA_UPLOAD_INVALID', 'Hãy chọn tệp ảnh JPEG, PNG, WebP hoặc AVIF.')
  }
  const signatureOk =
    (mediaType.data === 'image/png' &&
      bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (mediaType.data === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
    (mediaType.data === 'image/webp' &&
      bytes.toString('ascii', 0, 4) === 'RIFF' &&
      bytes.toString('ascii', 8, 12) === 'WEBP') ||
    (mediaType.data === 'image/avif' &&
      bytes.toString('ascii', 4, 8) === 'ftyp' &&
      ['avif', 'avis'].includes(bytes.toString('ascii', 8, 12)))
  if (!signatureOk) {
    throw new HttpError(415, 'MEDIA_UPLOAD_INVALID', 'Nội dung tệp không khớp định dạng ảnh đã chọn.')
  }
  let raw: unknown
  try {
    raw = JSON.parse(decodeURIComponent(request.header('x-cinema-media-metadata') ?? ''))
  } catch {
    throw new HttpError(400, 'MEDIA_METADATA_INVALID', 'Thiếu mô tả ảnh (alt text).')
  }
  const metadata = adminCinemaGalleryUploadMetadataSchema.safeParse(raw)
  if (!metadata.success) {
    throw new HttpError(400, 'MEDIA_METADATA_INVALID', 'Thiếu mô tả ảnh (alt text).')
  }
  return { bytes, mediaType: mediaType.data, metadata: metadata.data }
}
