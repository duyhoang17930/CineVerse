import express, { type Express, type Request, type Response } from 'express'
import {
  adminCatalogDraftDiscardResponseSchema,
  adminCatalogDraftDiscardSchema,
  adminSourceMediaAuditResponseSchema,
  adminSourceMediaCreateSchema,
  adminSourceMediaDeleteResponseSchema,
  adminSourceMediaDeleteSchema,
  adminSourceMediaListResponseSchema,
  adminSourceMediaResponseSchema,
  adminSourceMediaThumbnailsQuerySchema,
  adminSourceMediaThumbnailsResponseSchema,
  adminSourceMediaUpdateSchema,
  adminSourceMediaUploadMaxBytes,
  adminSourceMediaUploadQuerySchema,
  adminSourceMediaUploadTypes,
} from '@cineverse/contracts'
import { HttpError, writeLog } from '@cineverse/http'
import { z } from 'zod'
import type { GatewayConfig } from './config.js'
import {
  encodeAdminQuery,
  parseAdminBody,
  parseAdminId,
  parseAdminQuery,
  proxyOwnerStaffRequest,
} from './admin-proxy.js'
import { assertBrowserMutation, resolveActor } from './bff-routes.js'

const base = '/api/v1/admin/catalog'
const owner = '/internal/v1/catalog/staff'
const owners = [
  { segment: 'movies', label: 'catalog movie' },
  { segment: 'content', label: 'catalog content' },
] as const

/** Registers catalog media (images/videos) admin Gateway routes. Owned by the catalog media workstream. */
export function registerCatalogMediaAdminRoutes(app: Express, config: GatewayConfig): void {
  app.get(`${base}/source-media/thumbnails`, async (request, response) => {
    const path = guard(
      response,
      () =>
        `${owner}/source-media/thumbnails` +
        encodeAdminQuery(parseAdminQuery(adminSourceMediaThumbnailsQuerySchema, request)),
    )
    if (path === undefined) return
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'catalog',
      path,
      schema: adminSourceMediaThumbnailsResponseSchema,
    })
  })

  for (const { segment, label } of owners) {
    // Discards a never-published draft (catalog decides eligibility and keeps the audit event).
    app.delete(`${base}/${segment}/:id`, async (request, response) => {
      const resolved = guard(response, () => ({
        path: `${owner}/${segment}/${parseAdminId(param(request, 'id'), label)}`,
        body: parseAdminBody(adminCatalogDraftDiscardSchema, request),
      }))
      if (resolved === undefined) return
      await proxyOwnerStaffRequest(request, response, config, {
        service: 'catalog',
        method: 'DELETE',
        path: resolved.path,
        body: resolved.body,
        idempotency: true,
        schema: adminCatalogDraftDiscardResponseSchema,
      })
    })

    const route = `${base}/${segment}/:id/source-media`
    const ownerPath = (request: Request) =>
      `${owner}/${segment}/${parseAdminId(param(request, 'id'), label)}/source-media`

    app.get(route, async (request, response) => {
      const path = guard(response, () => ownerPath(request))
      if (path === undefined) return
      await proxyOwnerStaffRequest(request, response, config, {
        service: 'catalog',
        path,
        schema: adminSourceMediaListResponseSchema,
      })
    })

    app.get(`${route}/audit`, async (request, response) => {
      const path = guard(response, () => `${ownerPath(request)}/audit`)
      if (path === undefined) return
      await proxyOwnerStaffRequest(request, response, config, {
        service: 'catalog',
        path,
        schema: adminSourceMediaAuditResponseSchema,
      })
    })

    app.post(route, async (request, response) => {
      const resolved = guard(response, () => ({
        path: ownerPath(request),
        body: parseAdminBody(adminSourceMediaCreateSchema, request),
      }))
      if (resolved === undefined) return
      await proxyOwnerStaffRequest(request, response, config, {
        service: 'catalog',
        method: 'POST',
        path: resolved.path,
        body: resolved.body,
        idempotency: true,
        schema: adminSourceMediaResponseSchema,
      })
    })

    app.post(
      `${route}/upload`,
      express.raw({
        type: [...adminSourceMediaUploadTypes],
        limit: adminSourceMediaUploadMaxBytes,
      }),
      async (request, response) => {
        const path = guard(
          response,
          () =>
            `${ownerPath(request)}/upload` +
            encodeAdminQuery(parseAdminQuery(adminSourceMediaUploadQuerySchema, request)),
        )
        if (path === undefined) return
        await proxyCatalogUpload(request, response, config, path)
      },
    )
  }

  app.patch(`${base}/source-media/:mediaId`, async (request, response) => {
    const resolved = guard(response, () => ({
      path: `${owner}/source-media/${parseAdminId(param(request, 'mediaId'), 'media')}`,
      body: parseAdminBody(adminSourceMediaUpdateSchema, request),
    }))
    if (resolved === undefined) return
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'catalog',
      method: 'PATCH',
      path: resolved.path,
      body: resolved.body,
      idempotency: true,
      schema: adminSourceMediaResponseSchema,
    })
  })

  app.delete(`${base}/source-media/:mediaId`, async (request, response) => {
    const resolved = guard(response, () => ({
      path: `${owner}/source-media/${parseAdminId(param(request, 'mediaId'), 'media')}`,
      body: parseAdminBody(adminSourceMediaDeleteSchema, request),
    }))
    if (resolved === undefined) return
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'catalog',
      method: 'DELETE',
      path: resolved.path,
      body: resolved.body,
      idempotency: true,
      schema: adminSourceMediaDeleteResponseSchema,
    })
  })
}

/**
 * Binary upload proxy (proxyOwnerStaffRequest is JSON-only). Mirrors the rawBody branch of
 * the catalog artwork proxy: Origin/CSRF check, staff actor resolution, forwarded idempotency
 * key, and strict validation of the owner response.
 */
async function proxyCatalogUpload(
  request: Request,
  response: Response,
  config: GatewayConfig,
  path: string,
): Promise<void> {
  try {
    assertBrowserMutation(request, config)
    const contentType = z
      .enum(adminSourceMediaUploadTypes)
      .safeParse(request.header('content-type'))
    if (!contentType.success || !Buffer.isBuffer(request.body) || request.body.byteLength < 1) {
      throw new HttpError(415, 'MEDIA_UPLOAD_INVALID', 'Hãy chọn tệp JPEG, PNG, WebP hoặc AVIF.')
    }
    const key = request.header('idempotency-key')
    if (!key || key.length < 16 || key.length > 128 || !/^[-A-Za-z0-9_.:]+$/.test(key)) {
      throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
    }
    const actorId = await resolveActor(request, response, config)
    const target = config.services.catalog
    let upstream: globalThis.Response
    try {
      upstream = await fetch(target.url + path, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': contentType.data,
          'Idempotency-Key': key,
          'X-CineVerse-Service-Token': target.token,
          'X-CineVerse-Staff-Id': actorId,
          'X-Request-Id': String(response.locals.requestId ?? ''),
          Cookie: request.headers.cookie ?? '',
        },
        body: Uint8Array.from(request.body as Buffer),
        cache: 'no-store',
        redirect: 'manual',
        // Cloudinary uploads can take longer than ordinary catalog calls.
        signal: AbortSignal.timeout(45_000),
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
          error: z.object({ code: z.string().max(80), message: z.string().max(300) }).passthrough(),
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
          requestId: response.locals.requestId,
        },
      })
      return
    }
    const result = adminSourceMediaResponseSchema.safeParse(payload)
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
      event: 'gateway.catalog_source_media_upload_failed',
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

function param(request: Request, name: string): string | undefined {
  const value = (request.params as Record<string, string | undefined>)[name]
  return typeof value === 'string' ? value : undefined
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
