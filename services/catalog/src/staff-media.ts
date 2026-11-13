import { createHash } from 'node:crypto'
import type { Pool } from '@cineverse/database'
import {
  adminSourceMediaCreateSchema,
  adminSourceMediaDeleteSchema,
  adminSourceMediaThumbnailsQuerySchema,
  adminSourceMediaUpdateSchema,
  adminSourceMediaUploadMaxBytes,
  adminSourceMediaUploadQuerySchema,
  adminSourceMediaUploadTypes,
} from '@cineverse/contracts'
import { HttpError, writeLog } from '@cineverse/http'
import { CloudinaryMediaStore } from '@cineverse/media'
import express, { type Express, type Request } from 'express'
import { z } from 'zod'
import { requireCatalogStaff } from './auth.js'
import type { CatalogConfig } from './config.js'
import { readImageDimensions } from './routes.js'
import {
  createSourceMedia,
  deleteSourceMedia,
  listPosterThumbnails,
  listSourceMedia,
  listSourceMediaAudit,
  readSourceMediaRecord,
  updateSourceMedia,
  type SourceMediaEntity,
} from './staff-media-repository.js'

const base = '/internal/v1/catalog/staff'
const owners = [
  { segment: 'movies', entityType: 'movie', label: 'movie' },
  { segment: 'content', entityType: 'content_entry', label: 'content' },
] as const

/**
 * Staff management of public source media (posters, banners, covers, trailers, stills).
 * Registered after `registerCatalogRoutes`, so the internal service-token guard applies.
 */
export function registerCatalogSourceMediaRoutes(
  app: Express,
  pool: Pool,
  config: CatalogConfig,
): void {
  const uploadsEnabled = config.mediaStore instanceof CloudinaryMediaStore

  app.get(`${base}/source-media/thumbnails`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = adminSourceMediaThumbnailsQuerySchema.safeParse(request.query)
    if (!query.success) throw new HttpError(400, 'QUERY_INVALID', 'Danh sách phim không hợp lệ.')
    const movieIds = [...new Set(query.data.movieIds.split(','))]
    if (!movieIds.every((id) => z.string().uuid().safeParse(id).success)) {
      throw new HttpError(400, 'QUERY_INVALID', 'Danh sách phim không hợp lệ.')
    }
    await requireCatalogStaff(request, response, config, 'catalog.content.read')
    response.json({ data: await listPosterThumbnails(pool, movieIds) })
  })

  for (const owner of owners) {
    const path = `${base}/${owner.segment}/:id/source-media`

    app.get(path, async (request, response) => {
      response.setHeader('Cache-Control', 'no-store')
      const id = parseUuid((request.params as Record<string, string>).id, owner.label)
      await requireCatalogStaff(request, response, config, 'catalog.content.read')
      const record = await requireRecord(pool, owner.entityType, id)
      response.json({
        data: { record, items: await listSourceMedia(pool, owner.entityType, id), uploadsEnabled },
      })
    })

    app.get(`${path}/audit`, async (request, response) => {
      response.setHeader('Cache-Control', 'no-store')
      const id = parseUuid((request.params as Record<string, string>).id, owner.label)
      await requireCatalogStaff(request, response, config, 'catalog.content.read')
      response.json({ data: await listSourceMediaAudit(pool, owner.entityType, id) })
    })

    app.post(path, async (request, response) => {
      response.setHeader('Cache-Control', 'no-store')
      const id = parseUuid((request.params as Record<string, string>).id, owner.label)
      const command = parseBody(adminSourceMediaCreateSchema, request)
      const actorId = await requireCatalogStaff(request, response, config, 'catalog.media.upload')
      const result = await createSourceMedia(pool, {
        actorId,
        requestId: requestId(request),
        idempotencyKey: idempotencyKey(request),
        entityType: owner.entityType,
        entityId: id,
        command,
      })
      if (result.replay) response.setHeader('Idempotent-Replay', 'true')
      response.status(result.replay ? 200 : 201).json({ data: result.data })
    })

    app.post(
      `${path}/upload`,
      express.raw({
        type: [...adminSourceMediaUploadTypes],
        limit: adminSourceMediaUploadMaxBytes,
      }),
      async (request, response) => {
        response.setHeader('Cache-Control', 'no-store')
        const id = parseUuid((request.params as Record<string, string>).id, owner.label)
        const query = adminSourceMediaUploadQuerySchema.safeParse(request.query)
        if (!query.success) {
          throw new HttpError(
            400,
            'REQUEST_INVALID',
            'Kiểm tra loại ảnh, chủ sở hữu và quyền sử dụng.',
          )
        }
        const mediaType = z
          .enum(adminSourceMediaUploadTypes)
          .safeParse(request.header('content-type'))
        if (!mediaType.success || !Buffer.isBuffer(request.body) || request.body.byteLength < 1) {
          throw new HttpError(
            415,
            'MEDIA_UPLOAD_INVALID',
            'Hãy chọn tệp JPEG, PNG, WebP hoặc AVIF.',
          )
        }
        const bytes = request.body
        readImageDimensions(bytes, mediaType.data)
        const actorId = await requireCatalogStaff(request, response, config, 'catalog.media.upload')
        const reqId = requestId(request)
        const key = idempotencyKey(request)
        if (!(config.mediaStore instanceof CloudinaryMediaStore)) {
          throw new HttpError(
            503,
            'SOURCE_MEDIA_UPLOAD_UNAVAILABLE',
            'Tải tệp lên cần cấu hình Cloudinary (CATALOG_MEDIA_PROVIDER=cloudinary). Hãy dùng URL ảnh.',
          )
        }
        await requireRecord(pool, owner.entityType, id)

        const fileHash = createHash('sha256').update(bytes).digest('hex')
        const extension = mediaType.data === 'image/jpeg' ? 'jpg' : mediaType.data.slice(6)
        // Content-addressed path: retries and duplicate uploads reuse the same Cloudinary asset.
        const objectPath = `source-media/${owner.entityType}/${id}/${fileHash}.${extension}`
        try {
          await config.mediaStore.writeIfAbsent('catalog-private', objectPath, bytes)
        } catch (error) {
          writeLog({
            level: 'warn',
            event: 'catalog.source_media_upload_failed',
            errorType: error instanceof Error ? error.name : 'UnknownError',
          })
          throw new HttpError(503, 'MEDIA_STORAGE_UNAVAILABLE', 'Không thể lưu ảnh. Hãy thử lại.')
        }
        const cloudinaryUrl = config.mediaStore.createSignedUrl('catalog-private', objectPath)
        const upload = query.data
        const result = upload.replaceId
          ? await updateSourceMedia(pool, {
              actorId,
              requestId: reqId,
              idempotencyKey: key,
              mediaId: upload.replaceId,
              command: {
                expectedUpdatedAt: upload.expectedUpdatedAt!,
                url: cloudinaryUrl,
                cloudinaryUrl,
                sourcePageUrl: null,
                sourceOwner: upload.sourceOwner,
                rightsStatus: upload.rightsStatus,
                ...(upload.reasonCode ? { reasonCode: upload.reasonCode } : {}),
              },
              fingerprintExtra: { fileHash },
              expectedOwner: { entityType: owner.entityType, entityId: id },
            })
          : await createSourceMedia(pool, {
              actorId,
              requestId: reqId,
              idempotencyKey: key,
              entityType: owner.entityType,
              entityId: id,
              command: {
                kind: upload.kind,
                url: cloudinaryUrl,
                cloudinaryUrl,
                sourcePageUrl: null,
                sourceOwner: upload.sourceOwner,
                rightsStatus: upload.rightsStatus,
                ...(upload.position === undefined ? {} : { position: upload.position }),
                ...(upload.reasonCode ? { reasonCode: upload.reasonCode } : {}),
              },
              fingerprintExtra: { fileHash },
            })
        if (result.replay) response.setHeader('Idempotent-Replay', 'true')
        response.status(result.replay || upload.replaceId ? 200 : 201).json({ data: result.data })
      },
    )
  }

  app.patch(`${base}/source-media/:mediaId`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const mediaId = parseUuid(request.params.mediaId, 'media')
    const command = parseBody(adminSourceMediaUpdateSchema, request)
    const actorId = await requireCatalogStaff(request, response, config, 'catalog.media.upload')
    const result = await updateSourceMedia(pool, {
      actorId,
      requestId: requestId(request),
      idempotencyKey: idempotencyKey(request),
      mediaId,
      command,
    })
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.json({ data: result.data })
  })

  app.delete(`${base}/source-media/:mediaId`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const mediaId = parseUuid(request.params.mediaId, 'media')
    const command = parseBody(adminSourceMediaDeleteSchema, request)
    const actorId = await requireCatalogStaff(request, response, config, 'catalog.media.upload')
    const result = await deleteSourceMedia(pool, {
      actorId,
      requestId: requestId(request),
      idempotencyKey: idempotencyKey(request),
      mediaId,
      command,
    })
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.json({ data: result.data })
  })
}

async function requireRecord(pool: Pool, entityType: SourceMediaEntity, id: string) {
  const record = await readSourceMediaRecord(pool, entityType, id)
  if (!record)
    throw new HttpError(404, 'CATALOG_RECORD_NOT_FOUND', 'Không tìm thấy hồ sơ danh mục.')
  return record
}

function parseBody<T extends z.ZodType>(schema: T, request: Request): z.infer<T> {
  const parsed = schema.safeParse(request.body)
  if (!parsed.success) {
    throw new HttpError(400, 'REQUEST_INVALID', 'Kiểm tra lại các trường đã nhập.')
  }
  return parsed.data
}

function parseUuid(value: string | string[] | undefined, label: string): string {
  const parsed = z.string().uuid().safeParse(value)
  if (!parsed.success) throw new HttpError(400, 'INVALID_ID', `A valid ${label} ID is required.`)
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
