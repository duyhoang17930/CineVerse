import { createHash } from 'node:crypto'
import type { Pool } from '@cineverse/database'
import {
  adminCatalogContentDraftCreateSchema,
  adminCatalogContentDraftUpdateSchema,
  adminCatalogVersionCommandSchema,
  adminCatalogWorkflowCommandSchema,
  adminCatalogContentQuerySchema,
  adminCatalogMovieDraftCreateSchema,
  adminCatalogMovieDraftUpdateSchema,
  adminCatalogMoviesQuerySchema,
  catalogContentListQuerySchema,
  catalogListQuerySchema,
  catalogSearchQuerySchema,
  catalogSlugParamsSchema,
} from '@cineverse/contracts'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { HttpError, writeLog } from '@cineverse/http'
import { z } from 'zod'
import type { Express, Request, Response } from 'express'
import { requireCatalogStaff, requireInternalServiceToken } from './auth.js'
import type { CatalogConfig } from './config.js'
import {
  createStaffContentDraft,
  createStaffContentVersion,
  createStaffMovieDraft,
  createStaffMovieVersion,
  getContentBySlug,
  getMovieBySlug,
  getStaffMovieById,
  getStaffContentById,
  getShelfTitle,
  listContent,
  listMovies,
  listShelfMovies,
  listStaffMovies,
  listStaffContent,
  listStaffCatalogAudit,
  updateStaffContentDraft,
  updateStaffMovieDraft,
  transitionStaffCatalogRecord,
  readCatalogRevision,
  toContent,
  toMovieDetail,
  toMovieSummary,
} from './repository.js'

interface Cursor {
  revision: number
  key: string
}

export function registerCatalogRoutes(app: Express, pool: Pool, config: CatalogConfig): void {
  const supabase = createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  app.use('/internal/v1/catalog', requireInternalServiceToken(config.serviceToken))

  app.get('/internal/v1/catalog/movies', async (request, response) => {
    const query = parseQuery(catalogListQuerySchema, request)
    const revision = await readCatalogRevision(pool)
    const after = readCursor(query.cursor, revision)?.key
    const rows = await listMovies(pool, {
      locale: query.locale,
      genre: query.genre,
      ageRating: query.ageRating,
      releaseStatus: query.releaseStatus,
      after,
      limit: query.limit + 1,
    })
    const hasMore = rows.length > query.limit
    const pageRows = rows.slice(0, query.limit)
    const signedUrls = await signArtwork(supabase, pageRows)
    const nextCursor = hasMore
      ? encodeCursor({ revision, key: pageRows[pageRows.length - 1]!.slug })
      : null
    sendCatalogResponse(request, response, revision, {
      data: pageRows.map((movie) => toMovieSummary(movie, signedUrls)),
      page: { limit: query.limit, nextCursor },
    })
  })

  app.get('/internal/v1/catalog/search', async (request, response) => {
    const query = parseQuery(catalogSearchQuerySchema, request)
    const revision = await readCatalogRevision(pool)
    const after = readCursor(query.cursor, revision)?.key
    const rows = await listMovies(pool, {
      locale: query.locale,
      genre: query.genre,
      ageRating: query.ageRating,
      query: query.q,
      after,
      limit: query.limit + 1,
    })
    const hasMore = rows.length > query.limit
    const pageRows = rows.slice(0, query.limit)
    const signedUrls = await signArtwork(supabase, pageRows)
    const nextCursor = hasMore
      ? encodeCursor({ revision, key: pageRows[pageRows.length - 1]!.slug })
      : null
    sendCatalogResponse(request, response, revision, {
      data: pageRows.map((movie) => toMovieSummary(movie, signedUrls)),
      page: { limit: query.limit, nextCursor },
    })
  })

  app.get('/internal/v1/catalog/movies/:slug', async (request, response) => {
    const params = parseSlug(request.params.slug)
    const locale = parseLocale(request.query.locale)
    const revision = await readCatalogRevision(pool)
    const movie = await getMovieBySlug(pool, params.slug, locale)
    if (!movie) throw new HttpError(404, 'MOVIE_NOT_FOUND', 'The requested movie was not found.')
    const signedUrls = await signArtwork(supabase, [movie])
    sendCatalogResponse(request, response, revision, {
      data: toMovieDetail(movie, signedUrls),
    })
  })

  app.get('/internal/v1/catalog/shelves/:slug', async (request, response) => {
    const params = parseSlug(request.params.slug)
    const query = parseQuery(
      catalogListQuerySchema.pick({ locale: true, limit: true, cursor: true }),
      request,
    )
    const revision = await readCatalogRevision(pool)
    const cursor = readCursor(query.cursor, revision)
    const afterPosition = cursor ? parsePosition(cursor.key) : undefined
    const title = await getShelfTitle(pool, params.slug, query.locale)
    if (!title) throw new HttpError(404, 'SHELF_NOT_FOUND', 'The requested shelf was not found.')
    const rows = await listShelfMovies(
      pool,
      params.slug,
      query.locale,
      afterPosition,
      query.limit + 1,
    )
    const hasMore = rows.length > query.limit
    const pageRows = rows.slice(0, query.limit)
    const signedUrls = await signArtwork(
      supabase,
      pageRows.map((entry) => entry.movie),
    )
    const lastPosition = pageRows[pageRows.length - 1]?.position
    const nextCursor =
      hasMore && lastPosition !== undefined
        ? encodeCursor({ revision, key: String(lastPosition) })
        : null
    sendCatalogResponse(request, response, revision, {
      data: {
        slug: params.slug,
        title,
        movies: pageRows.map((entry) => toMovieSummary(entry.movie, signedUrls)),
      },
      page: { limit: query.limit, nextCursor },
    })
  })

  app.get('/internal/v1/catalog/content', async (request, response) => {
    const query = parseQuery(catalogContentListQuerySchema, request)
    const revision = await readCatalogRevision(pool)
    const after = readCursor(query.cursor, revision)?.key
    const rows = await listContent(pool, query.kind, query.locale, after, query.limit + 1)
    const hasMore = rows.length > query.limit
    const pageRows = rows.slice(0, query.limit)
    const nextCursor = hasMore
      ? encodeCursor({ revision, key: pageRows[pageRows.length - 1]!.slug })
      : null
    sendCatalogResponse(request, response, revision, {
      data: pageRows.map((entry) => toContent(entry)),
      page: { limit: query.limit, nextCursor },
    })
  })

  app.get('/internal/v1/catalog/content/:kind/:slug', async (request, response) => {
    const kind = parseContentKind(request.params.kind)
    const { slug } = parseSlug(request.params.slug)
    const locale = parseLocale(request.query.locale)
    const revision = await readCatalogRevision(pool)
    const content = await getContentBySlug(pool, kind, slug, locale)
    if (!content)
      throw new HttpError(404, 'CONTENT_NOT_FOUND', 'The requested content was not found.')
    sendCatalogResponse(request, response, revision, { data: toContent(content, true) })
  })

  app.get('/internal/v1/catalog/staff/movies', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminCatalogMoviesQuerySchema, request)
    await requireCatalogStaff(request, response, config, 'catalog.content.read')
    const rows = await listStaffMovies(pool, query)
    const hasMore = rows.length > query.limit
    const data = rows.slice(0, query.limit)
    response.json({
      data,
      page: { limit: query.limit, nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null },
    })
  })

  app.get('/internal/v1/catalog/staff/movies/:id', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid movie ID is required.')
    await requireCatalogStaff(request, response, config, 'catalog.content.read')
    const movie = await getStaffMovieById(pool, id.data)
    if (!movie) throw new HttpError(404, 'MOVIE_NOT_FOUND', 'The requested movie was not found.')
    response.json({ data: movie })
  })

  app.get('/internal/v1/catalog/staff/movies/:id/audit', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid movie ID is required.')
    await requireCatalogStaff(request, response, config, 'catalog.content.read')
    response.json({
      data: await listStaffCatalogAudit(pool, { entityType: 'movie', entityId: id.data }),
    })
  })

  app.post('/internal/v1/catalog/staff/movies', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const movie = parseBody(adminCatalogMovieDraftCreateSchema, request)
    const actorId = await requireCatalogStaff(request, response, config, 'catalog.content.edit')
    const result = await createStaffMovieDraft(pool, {
      actorId,
      requestId: requestId(request),
      idempotencyKey: idempotencyKey(request),
      movie,
    })
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.status(result.replay ? 200 : 201).json({ data: result.data })
  })

  app.patch('/internal/v1/catalog/staff/movies/:id', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid movie ID is required.')
    const movie = parseBody(adminCatalogMovieDraftUpdateSchema, request)
    const actorId = await requireCatalogStaff(request, response, config, 'catalog.content.edit')
    const result = await updateStaffMovieDraft(pool, {
      actorId,
      requestId: requestId(request),
      idempotencyKey: idempotencyKey(request),
      movieId: id.data,
      movie,
    })
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.json({ data: result.data })
  })

  app.post('/internal/v1/catalog/staff/movies/:id/commands', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid movie ID is required.')
    const command = parseBody(adminCatalogWorkflowCommandSchema, request)
    const actorId = await requireCatalogStaff(
      request,
      response,
      config,
      catalogWorkflowPermission(command.action),
    )
    const result = await transitionStaffCatalogRecord(pool, {
      actorId,
      requestId: requestId(request),
      idempotencyKey: idempotencyKey(request),
      entityType: 'movie',
      entityId: id.data,
      command,
    })
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.json({ data: result.data })
  })

  app.post('/internal/v1/catalog/staff/movies/:id/versions', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid movie ID is required.')
    const command = parseBody(adminCatalogVersionCommandSchema, request)
    const actorId = await requireCatalogStaff(request, response, config, 'catalog.content.edit')
    const result = await createStaffMovieVersion(pool, {
      actorId,
      requestId: requestId(request),
      idempotencyKey: idempotencyKey(request),
      movieId: id.data,
      command,
    })
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.status(result.replay ? 200 : 201).json({ data: result.data })
  })

  app.get('/internal/v1/catalog/staff/content', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminCatalogContentQuerySchema, request)
    await requireCatalogStaff(request, response, config, 'catalog.content.read')
    const rows = await listStaffContent(pool, query)
    const hasMore = rows.length > query.limit
    const data = rows.slice(0, query.limit)
    response.json({
      data,
      page: { limit: query.limit, nextCursor: hasMore ? (data.at(-1)?.id ?? null) : null },
    })
  })

  app.get('/internal/v1/catalog/staff/content/:id', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid content ID is required.')
    await requireCatalogStaff(request, response, config, 'catalog.content.read')
    const content = await getStaffContentById(pool, id.data)
    if (!content)
      throw new HttpError(404, 'CONTENT_NOT_FOUND', 'The requested content was not found.')
    response.json({ data: content })
  })

  app.get('/internal/v1/catalog/staff/content/:id/audit', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid content ID is required.')
    await requireCatalogStaff(request, response, config, 'catalog.content.read')
    response.json({
      data: await listStaffCatalogAudit(pool, { entityType: 'content_entry', entityId: id.data }),
    })
  })

  app.post('/internal/v1/catalog/staff/content', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const content = parseBody(adminCatalogContentDraftCreateSchema, request)
    const actorId = await requireCatalogStaff(request, response, config, 'catalog.content.edit')
    const result = await createStaffContentDraft(pool, {
      actorId,
      requestId: requestId(request),
      idempotencyKey: idempotencyKey(request),
      content,
    })
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.status(result.replay ? 200 : 201).json({ data: result.data })
  })

  app.patch('/internal/v1/catalog/staff/content/:id', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid content ID is required.')
    const content = parseBody(adminCatalogContentDraftUpdateSchema, request)
    const actorId = await requireCatalogStaff(request, response, config, 'catalog.content.edit')
    const result = await updateStaffContentDraft(pool, {
      actorId,
      requestId: requestId(request),
      idempotencyKey: idempotencyKey(request),
      contentId: id.data,
      content,
    })
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.json({ data: result.data })
  })

  app.post('/internal/v1/catalog/staff/content/:id/commands', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid content ID is required.')
    const command = parseBody(adminCatalogWorkflowCommandSchema, request)
    const actorId = await requireCatalogStaff(
      request,
      response,
      config,
      catalogWorkflowPermission(command.action),
    )
    const result = await transitionStaffCatalogRecord(pool, {
      actorId,
      requestId: requestId(request),
      idempotencyKey: idempotencyKey(request),
      entityType: 'content_entry',
      entityId: id.data,
      command,
    })
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.json({ data: result.data })
  })

  app.post('/internal/v1/catalog/staff/content/:id/versions', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid content ID is required.')
    const command = parseBody(adminCatalogVersionCommandSchema, request)
    const actorId = await requireCatalogStaff(request, response, config, 'catalog.content.edit')
    const result = await createStaffContentVersion(pool, {
      actorId,
      requestId: requestId(request),
      idempotencyKey: idempotencyKey(request),
      contentId: id.data,
      command,
    })
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.status(result.replay ? 200 : 201).json({ data: result.data })
  })
}

function catalogWorkflowPermission(
  action: z.infer<typeof adminCatalogWorkflowCommandSchema>['action'],
) {
  switch (action) {
    case 'submit_for_review':
    case 'request_changes':
      return 'catalog.content.review' as const
    case 'return_to_draft':
      return 'catalog.content.edit' as const
    case 'publish':
      return 'catalog.content.publish' as const
    case 'archive':
      return 'catalog.content.archive' as const
    default:
      throw new HttpError(400, 'CATALOG_ACTION_INVALID', 'The Catalog action is invalid.')
  }
}

function parseBody<T extends z.ZodType>(schema: T, request: Request): z.infer<T> {
  const parsed = schema.safeParse(request.body)
  if (!parsed.success) {
    throw new HttpError(400, 'REQUEST_INVALID', 'Check the submitted fields and try again.')
  }
  return parsed.data
}

function requestId(request: Request): string {
  const parsed = z.string().uuid().safeParse(request.header('x-request-id'))
  if (!parsed.success) {
    throw new HttpError(400, 'REQUEST_ID_INVALID', 'The request could not be correlated safely.')
  }
  return parsed.data
}

function idempotencyKey(request: Request): string {
  const key = request.header('idempotency-key')
  if (!key || key.length < 16 || key.length > 128 || !/^[-A-Za-z0-9_.:]+$/.test(key)) {
    throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
  }
  return key
}

function parseQuery<T>(
  schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } },
  request: Request,
): T {
  const url = new URL(request.originalUrl, 'http://catalog.local')
  const query = Object.fromEntries(url.searchParams.entries())
  const result = schema.safeParse(query)
  if (!result.success) {
    throw new HttpError(400, 'QUERY_INVALID', 'Check the query parameters and try again.')
  }
  return result.data
}

function parseSlug(value: string | string[] | undefined): { slug: string } {
  const result = catalogSlugParamsSchema.safeParse({ slug: value })
  if (!result.success) {
    throw new HttpError(400, 'SLUG_INVALID', 'The requested slug is invalid.')
  }
  return result.data
}

function parseLocale(value: unknown): string {
  const result = catalogListQuerySchema.shape.locale.safeParse(value ?? 'vi')
  if (!result.success)
    throw new HttpError(400, 'LOCALE_INVALID', 'The requested locale is invalid.')
  return result.data
}

function parseContentKind(
  value: string | string[] | undefined,
): 'article' | 'policy' | 'faq' | 'service' {
  if (value === 'article' || value === 'policy' || value === 'faq' || value === 'service') {
    return value
  }
  throw new HttpError(400, 'CONTENT_KIND_INVALID', 'The requested content type is invalid.')
}

function readCursor(encoded: string | undefined, revision: number): Cursor | undefined {
  if (!encoded) return undefined
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) {
    throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
  }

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
    throw new HttpError(409, 'CURSOR_STALE', 'The catalog changed. Restart from the first page.')
  }
  return { revision: value.revision, key: value.key }
}

function parsePosition(value: string): number {
  if (!/^\d{1,10}$/.test(value)) {
    throw new HttpError(400, 'CURSOR_INVALID', 'The page cursor is invalid.')
  }
  return Number(value)
}

function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url')
}

function sendCatalogResponse(
  request: Request,
  response: Response,
  revision: number,
  payload: Record<string, unknown>,
): void {
  const body = JSON.stringify(payload)
  const etag = `"${createHash('sha256').update(`${revision}:${body}`).digest('base64url')}"`
  response.setHeader('Cache-Control', 'public, max-age=0, s-maxage=120, stale-while-revalidate=30')
  response.setHeader('ETag', etag)
  response.setHeader('X-Catalog-Revision', String(revision))
  if (request.header('if-none-match') === etag) {
    response.status(304).end()
    return
  }
  response.json(payload)
}

async function signArtwork(
  supabase: SupabaseClient<any>,
  movies: Array<{ artworks: Array<{ bucket_id: string; object_path: string }> }>,
): Promise<Map<string, string>> {
  const paths = [
    ...new Set(
      movies.flatMap((movie) =>
        movie.artworks
          .filter((asset) => asset.bucket_id === 'catalog-private')
          .map((asset) => asset.object_path),
      ),
    ),
  ]
  if (paths.length === 0) return new Map()

  const { data, error } = await supabase.storage
    .from('catalog-private')
    .createSignedUrls(paths, 300)
  if (error || !data) {
    writeLog({
      level: 'warn',
      event: 'catalog.media_signing_failed',
      errorType: error instanceof Error ? error.name : 'StorageError',
    })
    return new Map()
  }

  return new Map(
    data.flatMap((item) =>
      item.path && item.signedUrl && !item.error ? [[item.path, item.signedUrl] as const] : [],
    ),
  )
}
