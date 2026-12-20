import { createHash } from 'node:crypto'
import type { Pool } from '@cineverse/database'
import {
  adminCinemaVenuesQuerySchema,
  adminCinemaScheduleQuerySchema,
  adminCinemaPricingQuerySchema,
  cinemaQuoteRequestSchema,
  cinemaScheduleQuerySchema,
  cinemaScheduleAvailabilityQuerySchema,
  cinemaSessionSummariesQuerySchema,
  cinemaVenueListQuerySchema,
  catalogSlugParamsSchema,
  seatLayoutSchema,
} from '@cineverse/contracts'
import { HttpError, writeLog } from '@cineverse/http'
import type { LocalMediaStore } from '@cineverse/media'
import { z } from 'zod'
import type { Express, Request, Response } from 'express'
import { requireCinemaServiceToken, requireCinemaStaff } from './auth.js'
import type { CinemaConfig } from './config.js'
import { registerCinemaStaffRoutes } from './staff-routes.js'
import {
  createTicketQuote,
  getStaffVenueById,
  getStaffScheduleById,
  getQuoteById,
  getSessionById,
  getSessionLayout,
  getVenueBySlug,
  listCities,
  listSchedules,
  listScheduleAvailability,
  listSessionSummaries,
  listStaffVenues,
  listStaffSchedules,
  listStaffPricingRules,
  listVenues,
  readCinemaRevision,
  toSchedule,
  toVenueDetail,
} from './repository.js'

interface Cursor {
  revision: number
  key: string
}

export function registerCinemaRoutes(app: Express, pool: Pool, config: CinemaConfig): void {
  app.use('/internal/v1/cinema', requireCinemaServiceToken(config.serviceToken))
  registerCinemaStaffRoutes(app, pool, config)

  app.get('/internal/v1/cinema/media', async (request, response) => {
    const input = signedMediaQuery.safeParse(request.query)
    if (!input.success)
      throw new HttpError(400, 'MEDIA_REQUEST_INVALID', 'The media link is invalid.')
    const media = await config.mediaStore.readSignedObject(input.data)
    if (!media) throw new HttpError(404, 'MEDIA_NOT_FOUND', 'The requested image was not found.')
    response.setHeader('Content-Type', media.contentType)
    response.setHeader('Cache-Control', 'private, max-age=300')
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.send(media.bytes)
  })

  app.get('/internal/v1/cinema/staff/venues', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminCinemaVenuesQuerySchema, request)
    await requireCinemaStaff(request, response, config, 'cinema.venues.read')
    const rows = await listStaffVenues(pool, query)
    const hasMore = rows.length > query.limit
    const data = rows.slice(0, query.limit)
    response.json({
      data,
      page: { limit: query.limit, nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null },
    })
  })

  app.get('/internal/v1/cinema/staff/venues/:id', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid venue ID is required.')
    await requireCinemaStaff(request, response, config, 'cinema.venues.read')
    const venue = await getStaffVenueById(pool, id.data)
    if (!venue) throw new HttpError(404, 'VENUE_NOT_FOUND', 'The requested venue was not found.')
    response.json({ data: venue })
  })

  app.get('/internal/v1/cinema/staff/schedules', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminCinemaScheduleQuerySchema, request)
    assertCalendarDate(query.date)
    await requireCinemaStaff(request, response, config, 'cinema.sessions.read')
    const after = parseStaffScheduleCursor(query.cursor)
    const rows = await listStaffSchedules(pool, query, after)
    const hasMore = rows.length > query.limit
    const data = rows.slice(0, query.limit)
    response.json({
      data,
      page: {
        limit: query.limit,
        nextCursor: hasMore && data.length ? encodeStaffScheduleCursor(data.at(-1)!) : null,
      },
    })
  })

  app.get('/internal/v1/cinema/staff/schedules/:id', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid session ID is required.')
    await requireCinemaStaff(request, response, config, 'cinema.sessions.read')
    const schedule = await getStaffScheduleById(pool, id.data)
    if (!schedule)
      throw new HttpError(404, 'SESSION_NOT_FOUND', 'The requested session was not found.')
    response.json({ data: schedule })
  })

  app.get('/internal/v1/cinema/staff/pricing-rules', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminCinemaPricingQuerySchema, request)
    await requireCinemaStaff(request, response, config, 'cinema.pricing.read')
    const rows = await listStaffPricingRules(pool, query)
    const hasMore = rows.length > query.limit
    const data = rows.slice(0, query.limit)
    response.json({
      data,
      page: { limit: query.limit, nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null },
    })
  })

  app.get('/internal/v1/cinema/cities', async (request, response) => {
    const query = parseQuery(
      cinemaVenueListQuerySchema.pick({ limit: true, cursor: true }),
      request,
    )
    const revision = await readCinemaRevision(pool)
    const after = readCursor(query.cursor, revision)?.key
    const rows = await listCities(pool, after, query.limit + 1)
    const pageRows = rows.slice(0, query.limit)
    const nextCursor =
      rows.length > query.limit
        ? encodeCursor({ revision, key: pageRows[pageRows.length - 1]!.slug })
        : null
    sendCached(request, response, revision, {
      data: pageRows.map((city) => ({
        slug: city.slug,
        name: city.name,
        countryCode: city.country_code,
      })),
      page: { limit: query.limit, nextCursor },
    })
  })

  app.get('/internal/v1/cinema/venues', async (request, response) => {
    const query = parseQuery(cinemaVenueListQuerySchema, request)
    const revision = await readCinemaRevision(pool)
    const after = readCursor(query.cursor, revision)?.key
    const rows = await listVenues(pool, {
      citySlug: query.citySlug,
      after,
      limit: query.limit + 1,
    })
    const pageRows = rows.slice(0, query.limit)
    const nextCursor =
      rows.length > query.limit
        ? encodeCursor({ revision, key: pageRows[pageRows.length - 1]!.slug })
        : null
    sendCached(request, response, revision, {
      data: pageRows.map((venue) => ({
        slug: venue.slug,
        name: venue.name,
        city: { slug: venue.city_slug, name: venue.city_name },
      })),
      page: { limit: query.limit, nextCursor },
    })
  })

  app.get('/internal/v1/cinema/venues/:slug', async (request, response) => {
    const { slug } = parseSlug(request.params.slug)
    const locale = parseLocale(request.query.locale)
    const revision = await readCinemaRevision(pool)
    const venue = await getVenueBySlug(pool, slug, locale)
    if (!venue) throw new HttpError(404, 'VENUE_NOT_FOUND', 'The requested cinema was not found.')
    const signedUrls = await signGallery(config.mediaStore, venue.gallery)
    sendCached(request, response, revision, { data: toVenueDetail(venue, signedUrls) })
  })

  app.get('/internal/v1/cinema/schedule-availability', async (request, response) => {
    const query = parseQuery(cinemaScheduleAvailabilityQuerySchema, request)
    if (query.date) assertCalendarDate(query.date)
    const revision = await readCinemaRevision(pool)
    const data = await listScheduleAvailability(pool, {
      citySlug: query.citySlug,
      movieSlug: query.movieSlug,
      venueSlug: query.venueSlug,
      date: query.date,
    })
    sendCached(request, response, revision, { data })
  })

  app.get('/internal/v1/cinema/schedules', async (request, response) => {
    const query = parseQuery(cinemaScheduleQuerySchema, request)
    assertCalendarDate(query.date)
    const revision = await readCinemaRevision(pool)
    const after = readCursor(query.cursor, revision)
    const afterPosition = after ? parseScheduleKey(after.key) : undefined
    const rows = await listSchedules(pool, {
      date: query.date,
      citySlug: query.citySlug,
      movieSlug: query.movieSlug,
      venueSlug: query.venueSlug,
      afterStart: afterPosition?.startsAt,
      afterId: afterPosition?.id,
      limit: query.limit + 1,
    })
    const pageRows = rows.slice(0, query.limit)
    const last = pageRows[pageRows.length - 1]
    const nextCursor =
      rows.length > query.limit && last
        ? encodeCursor({ revision, key: JSON.stringify([last.starts_at.toISOString(), last.id]) })
        : null
    sendCached(request, response, revision, {
      data: pageRows.map(toSchedule),
      page: { limit: query.limit, nextCursor },
    })
  })

  // Called only by Booking to describe a customer's existing orders. Not exposed by the gateway.
  app.get('/internal/v1/cinema/session-summaries', async (request, response) => {
    const { ids } = parseQuery(cinemaSessionSummariesQuerySchema, request)
    const rows = await listSessionSummaries(pool, ids)
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: rows.map(toSchedule) })
  })

  app.get('/internal/v1/cinema/sessions/:id', async (request, response) => {
    const id = parseUuid(request.params.id)
    const revision = await readCinemaRevision(pool)
    const session = await getSessionById(pool, id)
    if (!session)
      throw new HttpError(404, 'SESSION_NOT_FOUND', 'The requested session was not found.')
    if (session.sales_state !== 'open' || session.starts_at.getTime() <= Date.now()) {
      throw new HttpError(409, 'SESSION_UNAVAILABLE', 'This session is not available for booking.')
    }
    sendCached(request, response, revision, { data: toSchedule(session) })
  })

  app.get('/internal/v1/cinema/sessions/:id/layout', async (request, response) => {
    const id = parseUuid(request.params.id)
    const layout = await getSessionLayout(pool, id)
    if (!layout)
      throw new HttpError(404, 'SESSION_NOT_FOUND', 'The requested session layout was not found.')
    const parsedLayout = seatLayoutSchema.safeParse(layout.layout)
    const physicalPlaceCount = parsedLayout.success
      ? parsedLayout.data.groups.reduce((total, group) => total + group.places.length, 0)
      : -1
    if (!parsedLayout.success || physicalPlaceCount !== layout.seat_count) {
      writeLog({
        level: 'error',
        event: 'cinema.session_layout_invalid',
        sessionId: layout.session_id,
        layoutVersion: layout.layout_version,
      })
      throw new HttpError(409, 'LAYOUT_INVALID', 'The session seat layout is unavailable.')
    }
    response.setHeader('Cache-Control', 'no-store')
    response.setHeader('X-Cinema-Revision', String(await readCinemaRevision(pool)))
    response.json({
      data: {
        sessionId: layout.session_id,
        sessionVersion: layout.session_version,
        layoutVersion: layout.layout_version,
        layout: parsedLayout.data,
      },
    })
  })

  app.post('/internal/v1/cinema/quotes', async (request, response) => {
    const parsed = cinemaQuoteRequestSchema.safeParse(request.body)
    if (!parsed.success) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Check the submitted ticket selection and try again.',
      )
    }
    const key = idempotencyKey(request.header('idempotency-key'))
    const quote = await createTicketQuote(pool, parsed.data, key)
    response.setHeader('Cache-Control', 'no-store')
    response.status(201).json({ data: quote })
  })

  app.get('/internal/v1/cinema/quotes/:id', async (request, response) => {
    const id = parseUuid(request.params.id)
    const quote = await getQuoteById(pool, id)
    if (!quote)
      throw new HttpError(404, 'QUOTE_NOT_FOUND', 'The requested price quote was not found.')
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: quote })
  })
}

function parseQuery<T>(
  schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } },
  request: Request,
): T {
  const url = new URL(request.originalUrl, 'http://cinema.local')
  const result = schema.safeParse(Object.fromEntries(url.searchParams.entries()))
  if (!result.success)
    throw new HttpError(400, 'QUERY_INVALID', 'Check the query parameters and try again.')
  return result.data
}

function parseSlug(value: string | string[] | undefined): { slug: string } {
  const result = catalogSlugParamsSchema.safeParse({ slug: value })
  if (!result.success) throw new HttpError(400, 'SLUG_INVALID', 'The requested slug is invalid.')
  return result.data
}

function parseLocale(value: unknown): string {
  const result = cinemaVenueListQuerySchema.shape.locale.safeParse(value ?? 'vi')
  if (!result.success)
    throw new HttpError(400, 'LOCALE_INVALID', 'The requested locale is invalid.')
  return result.data
}

function parseUuid(value: string | string[] | undefined): string {
  if (
    typeof value !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  ) {
    throw new HttpError(400, 'ID_INVALID', 'The requested ID is invalid.')
  }
  return value
}

function assertCalendarDate(value: string): void {
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, 'DATE_INVALID', 'The requested date is invalid.')
  }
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

function readCursor(encoded: string | undefined, revision: number): Cursor | undefined {
  if (!encoded) return undefined
  if (!/^[A-Za-z0-9_-]+$/.test(encoded))
    throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
  let value: unknown
  try {
    value = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))
  } catch {
    throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
  }
  if (
    !value ||
    typeof value !== 'object' ||
    !('revision' in value) ||
    !('key' in value) ||
    typeof value.revision !== 'number' ||
    !Number.isSafeInteger(value.revision) ||
    typeof value.key !== 'string' ||
    value.key.length < 1 ||
    value.key.length > 120
  ) {
    throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
  }
  if (value.revision !== revision) {
    throw new HttpError(409, 'CURSOR_STALE', 'Cinema data changed. Restart from the first page.')
  }
  return { revision: value.revision, key: value.key }
}

function parseScheduleKey(value: string): { startsAt: string; id: string } {
  let decoded: unknown
  try {
    decoded = JSON.parse(value)
  } catch {
    throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
  }
  if (
    !Array.isArray(decoded) ||
    decoded.length !== 2 ||
    typeof decoded[0] !== 'string' ||
    typeof decoded[1] !== 'string'
  ) {
    throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
  }
  const startsAt = new Date(decoded[0])
  if (Number.isNaN(startsAt.getTime()) || startsAt.toISOString() !== decoded[0]) {
    throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
  }
  return { startsAt: decoded[0], id: parseUuid(decoded[1]) }
}

function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url')
}

function parseStaffScheduleCursor(value?: string): { startsAt: string; id: string } | undefined {
  if (!value) return undefined
  if (!/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
  }
  let decoded: unknown
  try {
    decoded = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'))
  } catch {
    throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
  }
  if (
    !Array.isArray(decoded) ||
    decoded.length !== 2 ||
    typeof decoded[0] !== 'string' ||
    typeof decoded[1] !== 'string'
  ) {
    throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
  }
  const startsAt = new Date(decoded[0])
  const id = z.string().uuid().safeParse(decoded[1])
  if (Number.isNaN(startsAt.getTime()) || startsAt.toISOString() !== decoded[0] || !id.success) {
    throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
  }
  return { startsAt: startsAt.toISOString(), id: id.data }
}

function encodeStaffScheduleCursor(schedule: { startsAt: string; id: string }): string {
  return Buffer.from(JSON.stringify([schedule.startsAt, schedule.id])).toString('base64url')
}

function sendCached(
  request: Request,
  response: Response,
  revision: number,
  payload: Record<string, unknown>,
): void {
  const body = JSON.stringify(payload)
  const etag = `"${createHash('sha256').update(`${revision}:${body}`).digest('base64url')}"`
  response.setHeader('Cache-Control', 'public, max-age=0, s-maxage=120, stale-while-revalidate=30')
  response.setHeader('ETag', etag)
  response.setHeader('X-Cinema-Revision', String(revision))
  if (request.header('if-none-match') === etag) {
    response.status(304).end()
    return
  }
  response.json(payload)
}

async function signGallery(
  mediaStore: LocalMediaStore,
  assets: Array<{ bucket_id: string; object_path: string; alt_text: string }>,
): Promise<Map<string, string>> {
  const paths = [
    ...new Set(
      assets
        .filter((asset) => asset.bucket_id === 'cinema-private')
        .map((asset) => asset.object_path),
    ),
  ]
  if (paths.length === 0) return new Map()
  return new Map(
    paths.map((path) => [path, mediaStore.createSignedUrl('cinema-private', path)] as const),
  )
}

const signedMediaQuery = z
  .object({
    bucket: z.literal('cinema-private'),
    path: z.string().min(1).max(512),
    expires: z.string().regex(/^\d+$/),
    signature: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict()
