import { createHash, randomUUID } from 'node:crypto'
import type { Pool } from '@cineverse/database'
import {
  adminCatalogContentDraftCreateSchema,
  adminCatalogContentDraftUpdateSchema,
  adminCatalogDraftDiscardSchema,
  adminCatalogMediaRightsCommandSchema,
  adminCatalogMediaUploadMetadataSchema,
  adminCatalogMediaUnlinkCommandSchema,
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
import { HttpError, writeLog } from '@cineverse/http'
import type { MediaStore } from '@cineverse/media'
import { z } from 'zod'
import express, { type Express, type Request, type Response } from 'express'
import { requireCatalogStaff, requireInternalServiceToken } from './auth.js'
import type { CatalogConfig } from './config.js'
import {
  createStaffContentDraft,
  createStaffContentVersion,
  createStaffMovieDraft,
  createStaffMovieVersion,
  createStaffMediaUploadGrant,
  discardStaffCatalogDraft,
  getContentBySlug,
  getMovieBySlug,
  getStaffMovieById,
  getStaffContentById,
  getStaffMediaPaths,
  authorizeStaffMediaPreview,
  getShelfTitle,
  listContent,
  listMovies,
  listShelfMovies,
  listStaffMovies,
  listStaffContent,
  listStaffCatalogAudit,
  registerStaffUploadedMedia,
  reviewStaffMediaRights,
  unlinkStaffMedia,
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
  app.use('/internal/v1/catalog', requireInternalServiceToken(config.serviceToken))

  app.get('/internal/v1/catalog/media', async (request, response) => {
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

  app.get('/internal/v1/catalog/movies', async (request, response) => {
    const query = parseQuery(catalogListQuerySchema, request)
    const revision = await readCatalogRevision(pool)
    const after = readCursor(query.cursor, revision)?.key
    const rows = await listMovies(pool, {
      locale: query.locale,
      genre: query.genre,
      ageRating: query.ageRating,
      releaseStatus: query.releaseStatus,
      includeCredits: query.includeCredits,
      after,
      limit: query.limit + 1,
    })
    const hasMore = rows.length > query.limit
    const pageRows = rows.slice(0, query.limit)
    const signedUrls = await signArtwork(config.mediaStore, pageRows)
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
    const signedUrls = await signArtwork(config.mediaStore, pageRows)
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
    const signedUrls = await signArtwork(config.mediaStore, [movie])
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
      config.mediaStore,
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
    const signedUrls = await signArtwork(config.mediaStore, pageRows)
    const nextCursor = hasMore
      ? encodeCursor({ revision, key: pageRows[pageRows.length - 1]!.slug })
      : null
    sendCatalogResponse(request, response, revision, {
      data: pageRows.map((entry) => toContent(entry, query.includeBody, signedUrls)),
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
    const signedUrls = await signArtwork(config.mediaStore, [content])
    sendCatalogResponse(request, response, revision, {
      data: toContent(content, true, signedUrls),
    })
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
    await authorizeStaffMediaPreview(
      pool,
      movie.artworks.map((asset) => asset.assetId),
    )
    const paths = await getStaffMediaPaths(
      pool,
      movie.artworks.map((asset) => asset.assetId),
    )
    const previewUrls = await signMediaPaths(config.mediaStore, [...paths.values()])
    response.json({
      data: {
        ...movie,
        artworks: movie.artworks.map((asset) => ({
          ...asset,
          previewUrl: previewUrls.get(paths.get(asset.assetId) ?? '') ?? null,
        })),
      },
    })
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

  app.delete('/internal/v1/catalog/staff/movies/:id', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid movie ID is required.')
    const command = parseBody(adminCatalogDraftDiscardSchema, request)
    const actorId = await requireCatalogStaff(request, response, config, 'catalog.content.edit')
    const result = await discardStaffCatalogDraft(pool, {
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

  app.post(
    '/internal/v1/catalog/staff/movies/:id/artwork',
    express.raw({ type: [...mediaContentTypes], limit: '15mb' }),
    async (request, response) => {
      response.setHeader('Cache-Control', 'no-store')
      const id = parseUuid(request.params.id, 'movie')
      const upload = mediaRequest(request)
      const actorId = await requireCatalogStaff(request, response, config, 'catalog.media.upload')
      const assetId = randomUUID()
      const objectPath = mediaObjectPath('movie', id, assetId, upload.mediaType)
      const grant = await createStaffMediaUploadGrant(pool, {
        actorId,
        requestId: requestId(request),
        idempotencyKey: idempotencyKey(request),
        assetId,
        entityType: 'movie',
        entityId: id,
        objectPath,
        mediaType: upload.mediaType,
        fileHash: createHash('sha256').update(upload.bytes).digest('hex'),
        metadata: upload.metadata,
      })
      if (grant.completed) {
        await authorizeStaffMediaPreview(pool, [grant.assetId])
        const previewUrls = await signMediaPaths(config.mediaStore, [grant.objectPath])
        response.setHeader('Idempotent-Replay', 'true')
        response.json({
          data: { ...grant.completed, previewUrl: previewUrls.get(grant.objectPath) ?? null },
        })
        return
      }
      try {
        await config.mediaStore.writeIfAbsent('catalog-private', grant.objectPath, upload.bytes)
      } catch (error) {
        writeLog({
          level: 'warn',
          event: 'catalog.media_upload_failed',
          errorType: error instanceof Error ? error.name : 'UnknownError',
        })
        throw new HttpError(
          503,
          'MEDIA_STORAGE_UNAVAILABLE',
          'The image could not be stored. Try again.',
        )
      }
      const asset = await registerStaffUploadedMedia(pool, {
        actorId,
        requestId: requestId(request),
        assetId: grant.assetId,
        fileSize: upload.bytes.byteLength,
        mediaType: upload.mediaType,
        width: upload.width,
        height: upload.height,
      })
      await authorizeStaffMediaPreview(pool, [grant.assetId])
      response.setHeader('Cache-Control', 'no-store')
      if (grant.replay) response.setHeader('Idempotent-Replay', 'true')
      const previewUrls = await signMediaPaths(config.mediaStore, [grant.objectPath])
      response.status(201).json({
        data: { ...asset, previewUrl: previewUrls.get(grant.objectPath) ?? null },
      })
    },
  )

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
    await authorizeStaffMediaPreview(
      pool,
      content.artworks.map((asset) => asset.id),
    )
    const paths = await getStaffMediaPaths(
      pool,
      content.artworks.map((asset) => asset.id),
    )
    const previewUrls = await signMediaPaths(config.mediaStore, [...paths.values()])
    response.json({
      data: {
        ...content,
        artworks: content.artworks.map((asset) => ({
          ...asset,
          previewUrl: previewUrls.get(paths.get(asset.id) ?? '') ?? null,
        })),
      },
    })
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

  app.delete('/internal/v1/catalog/staff/content/:id', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = z.string().uuid().safeParse(request.params.id)
    if (!id.success) throw new HttpError(400, 'INVALID_ID', 'A valid content ID is required.')
    const command = parseBody(adminCatalogDraftDiscardSchema, request)
    const actorId = await requireCatalogStaff(request, response, config, 'catalog.content.edit')
    const result = await discardStaffCatalogDraft(pool, {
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

  app.post(
    '/internal/v1/catalog/staff/content/:id/artwork',
    express.raw({ type: [...mediaContentTypes], limit: '15mb' }),
    async (request, response) => {
      response.setHeader('Cache-Control', 'no-store')
      const id = parseUuid(request.params.id, 'content')
      const upload = mediaRequest(request)
      const actorId = await requireCatalogStaff(request, response, config, 'catalog.media.upload')
      const assetId = randomUUID()
      const objectPath = mediaObjectPath('content_entry', id, assetId, upload.mediaType)
      const grant = await createStaffMediaUploadGrant(pool, {
        actorId,
        requestId: requestId(request),
        idempotencyKey: idempotencyKey(request),
        assetId,
        entityType: 'content_entry',
        entityId: id,
        objectPath,
        mediaType: upload.mediaType,
        fileHash: createHash('sha256').update(upload.bytes).digest('hex'),
        metadata: upload.metadata,
      })
      if (grant.completed) {
        await authorizeStaffMediaPreview(pool, [grant.assetId])
        const previewUrls = await signMediaPaths(config.mediaStore, [grant.objectPath])
        response.setHeader('Idempotent-Replay', 'true')
        response.json({
          data: { ...grant.completed, previewUrl: previewUrls.get(grant.objectPath) ?? null },
        })
        return
      }
      try {
        await config.mediaStore.writeIfAbsent('catalog-private', grant.objectPath, upload.bytes)
      } catch (error) {
        writeLog({
          level: 'warn',
          event: 'catalog.media_upload_failed',
          errorType: error instanceof Error ? error.name : 'UnknownError',
        })
        throw new HttpError(
          503,
          'MEDIA_STORAGE_UNAVAILABLE',
          'The image could not be stored. Try again.',
        )
      }
      const asset = await registerStaffUploadedMedia(pool, {
        actorId,
        requestId: requestId(request),
        assetId: grant.assetId,
        fileSize: upload.bytes.byteLength,
        mediaType: upload.mediaType,
        width: upload.width,
        height: upload.height,
      })
      await authorizeStaffMediaPreview(pool, [grant.assetId])
      response.setHeader('Cache-Control', 'no-store')
      if (grant.replay) response.setHeader('Idempotent-Replay', 'true')
      const previewUrls = await signMediaPaths(config.mediaStore, [grant.objectPath])
      response.status(201).json({
        data: { ...asset, previewUrl: previewUrls.get(grant.objectPath) ?? null },
      })
    },
  )

  app.post('/internal/v1/catalog/staff/media/:assetId/rights', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const assetId = z.string().uuid().safeParse(request.params.assetId)
    if (!assetId.success)
      throw new HttpError(400, 'INVALID_ID', 'A valid media asset ID is required.')
    const command = parseBody(adminCatalogMediaRightsCommandSchema, request)
    const actorId = await requireCatalogStaff(request, response, config, 'catalog.media.rights')
    const result = await reviewStaffMediaRights(pool, {
      actorId,
      requestId: requestId(request),
      idempotencyKey: idempotencyKey(request),
      assetId: assetId.data,
      command,
    })
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.json({ data: result.data })
  })

  app.post(
    '/internal/v1/catalog/staff/movies/:id/artwork/:assetId/unlink',
    async (request, response) => {
      response.setHeader('Cache-Control', 'no-store')
      const id = parseUuid(request.params.id, 'movie')
      const assetId = parseUuid(request.params.assetId, 'media asset')
      const command = parseBody(adminCatalogMediaUnlinkCommandSchema, request)
      const actorId = await requireCatalogStaff(request, response, config, 'catalog.content.edit')
      const result = await unlinkStaffMedia(pool, {
        actorId,
        requestId: requestId(request),
        idempotencyKey: idempotencyKey(request),
        entityType: 'movie',
        entityId: id,
        assetId,
        command,
      })
      if (result.replay) response.setHeader('Idempotent-Replay', 'true')
      response.json({ data: { unlinked: true } })
    },
  )

  app.post(
    '/internal/v1/catalog/staff/content/:id/artwork/:assetId/unlink',
    async (request, response) => {
      response.setHeader('Cache-Control', 'no-store')
      const id = parseUuid(request.params.id, 'content')
      const assetId = parseUuid(request.params.assetId, 'media asset')
      const command = parseBody(adminCatalogMediaUnlinkCommandSchema, request)
      const actorId = await requireCatalogStaff(request, response, config, 'catalog.content.edit')
      const result = await unlinkStaffMedia(pool, {
        actorId,
        requestId: requestId(request),
        idempotencyKey: idempotencyKey(request),
        entityType: 'content_entry',
        entityId: id,
        assetId,
        command,
      })
      if (result.replay) response.setHeader('Idempotent-Replay', 'true')
      response.json({ data: { unlinked: true } })
    },
  )
}

const mediaContentTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const
const signedMediaQuery = z
  .object({
    bucket: z.literal('catalog-private'),
    path: z.string().min(1).max(512),
    expires: z.string().regex(/^\d+$/),
    signature: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict()

function mediaRequest(request: Request): {
  bytes: Buffer
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif'
  width: number
  height: number
  metadata: z.infer<typeof adminCatalogMediaUploadMetadataSchema>
} {
  const parsedType = z.enum(mediaContentTypes).safeParse(request.header('content-type'))
  if (!parsedType.success || !Buffer.isBuffer(request.body) || request.body.byteLength < 1) {
    throw new HttpError(415, 'MEDIA_UPLOAD_INVALID', 'Choose a supported image file.')
  }
  const dimensions = readImageDimensions(request.body, parsedType.data)
  let metadata: unknown
  try {
    metadata = JSON.parse(request.header('x-catalog-media-metadata') ?? '')
  } catch {
    throw new HttpError(
      400,
      'MEDIA_METADATA_INVALID',
      'Check the image rights and alt-text fields.',
    )
  }
  const parsedMetadata = adminCatalogMediaUploadMetadataSchema.safeParse(metadata)
  if (!parsedMetadata.success) {
    throw new HttpError(
      400,
      'MEDIA_METADATA_INVALID',
      'Check the image rights and alt-text fields.',
    )
  }
  return {
    bytes: request.body,
    mediaType: parsedType.data,
    ...dimensions,
    metadata: parsedMetadata.data,
  }
}

export function readImageDimensions(
  bytes: Buffer,
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif',
): { width: number; height: number } {
  let dimensions: { width: number; height: number } | null = null
  if (
    mediaType === 'image/png' &&
    bytes.length >= 24 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    dimensions = { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
  } else if (
    mediaType === 'image/jpeg' &&
    bytes.length >= 4 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8
  ) {
    let offset = 2
    const startOfFrame = new Set([
      0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
    ])
    while (offset + 4 <= bytes.length) {
      while (offset < bytes.length && bytes[offset] !== 0xff) offset += 1
      while (offset < bytes.length && bytes[offset] === 0xff) offset += 1
      const marker = bytes[offset++]
      if (marker === undefined || marker === 0xda || marker === 0xd9) break
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
      if (offset + 2 > bytes.length) break
      const segmentLength = bytes.readUInt16BE(offset)
      if (segmentLength < 2 || offset + segmentLength > bytes.length) break
      if (startOfFrame.has(marker) && segmentLength >= 7) {
        const dataOffset = offset + 2
        dimensions = {
          height: bytes.readUInt16BE(dataOffset + 1),
          width: bytes.readUInt16BE(dataOffset + 3),
        }
        break
      }
      offset += segmentLength
    }
  } else if (
    mediaType === 'image/webp' &&
    bytes.length >= 30 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const chunk = bytes.toString('ascii', 12, 16)
    if (chunk === 'VP8X') {
      dimensions = {
        width: 1 + bytes.readUIntLE(24, 3),
        height: 1 + bytes.readUIntLE(27, 3),
      }
    } else if (chunk === 'VP8 ' && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      dimensions = {
        width: bytes.readUInt16LE(26) & 0x3fff,
        height: bytes.readUInt16LE(28) & 0x3fff,
      }
    } else if (chunk === 'VP8L' && bytes[20] === 0x2f) {
      const bits = bytes.readUInt32LE(21)
      dimensions = { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
    }
  } else if (
    mediaType === 'image/avif' &&
    bytes.length >= 16 &&
    bytes.toString('ascii', 4, 8) === 'ftyp' &&
    (bytes.toString('ascii', 8, 12) === 'avif' || bytes.toString('ascii', 8, 12) === 'avis')
  ) {
    for (let offset = 4; offset + 16 <= bytes.length; offset += 1) {
      if (bytes.toString('ascii', offset, offset + 4) === 'ispe') {
        dimensions = {
          width: bytes.readUInt32BE(offset + 8),
          height: bytes.readUInt32BE(offset + 12),
        }
        break
      }
    }
  }
  if (
    !dimensions ||
    dimensions.width < 1 ||
    dimensions.height < 1 ||
    dimensions.width > 20_000 ||
    dimensions.height > 20_000 ||
    dimensions.width * dimensions.height > 100_000_000
  ) {
    throw new HttpError(
      415,
      'MEDIA_UPLOAD_INVALID',
      'The image file is malformed or has unsupported dimensions.',
    )
  }
  return dimensions
}

function mediaObjectPath(
  entityType: 'movie' | 'content_entry',
  entityId: string,
  assetId: string,
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif',
): string {
  const extension = mediaType === 'image/jpeg' ? 'jpg' : mediaType.slice('image/'.length)
  return `drafts/${entityType}/${entityId}/${assetId}.${extension}`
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

function parseUuid(value: string | string[] | undefined, label: string): string {
  const parsed = z.string().uuid().safeParse(value)
  if (!parsed.success) throw new HttpError(400, 'INVALID_ID', `A valid ${label} ID is required.`)
  return parsed.data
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
  mediaStore: MediaStore,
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
  return signMediaPaths(mediaStore, paths)
}

async function signMediaPaths(
  mediaStore: MediaStore,
  requestedPaths: string[],
): Promise<Map<string, string>> {
  const paths = [...new Set(requestedPaths)]
  if (paths.length === 0) return new Map()
  return new Map(
    paths.map((path) => [path, mediaStore.createSignedUrl('catalog-private', path)] as const),
  )
}
