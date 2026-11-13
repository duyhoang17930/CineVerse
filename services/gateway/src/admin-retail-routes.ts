import express, { type Express, type Request, type Response } from 'express'
import { HttpError, writeLog } from '@cineverse/http'
import {
  adminRetailCatalogDetailResponseSchema,
  adminRetailCatalogListResponseSchema,
  adminRetailCatalogQuerySchema,
  adminRetailHistoryQuerySchema,
  adminRetailImageContentTypes,
  adminRetailImageMaxBytes,
  adminRetailImageRemoveSchema,
  adminRetailImageResponseSchema,
  adminRetailImageUpdateSchema,
  adminRetailImageUploadMetadataSchema,
  adminRetailInventoryListResponseSchema,
  adminRetailInventoryQuerySchema,
  adminRetailMovementListResponseSchema,
  adminRetailOrderListResponseSchema,
  adminRetailOrderResponseSchema,
  adminRetailOrdersQuerySchema,
  adminRetailOverviewResponseSchema,
  adminRetailPriceCreateSchema,
  adminRetailPriceListResponseSchema,
  adminRetailPriceResponseSchema,
  adminRetailProductCommandSchema,
  adminRetailProductCreateSchema,
  adminRetailProductDeleteResponseSchema,
  adminRetailProductDeleteSchema,
  adminRetailProductRefSchema,
  adminRetailProductUpdateSchema,
  adminRetailStockAdjustmentResponseSchema,
  adminRetailStockAdjustmentSchema,
  adminRetailVariantArchiveSchema,
  adminRetailVariantCreateSchema,
  adminRetailVariantResponseSchema,
  adminRetailVariantUpdateSchema,
} from '@cineverse/contracts'
import type { GatewayConfig } from './config.js'
import {
  encodeAdminQuery,
  parseAdminBody,
  parseAdminId,
  parseAdminQuery,
  proxyOwnerStaffRequest,
} from './admin-proxy.js'
import { assertBrowserMutation, resolveActor } from './bff-routes.js'
import { z } from 'zod'

const owner = '/internal/v1/retail/staff'

/**
 * Registers the retail admin Gateway routes. Owned by the retail admin workstream.
 *
 * The legacy read-only routes `/api/v1/admin/retail/products[/:slug]` stay in bff-routes.ts;
 * staff management uses the `/catalog`, `/variants`, `/inventory`, `/orders`, and
 * `/overview` paths below.
 */
export function registerRetailAdminRoutes(app: Express, config: GatewayConfig): void {
  const base = '/api/v1/admin/retail'

  app.get(`${base}/overview`, async (request, response) => {
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      path: `${owner}/overview`,
      schema: adminRetailOverviewResponseSchema,
    })
  })

  app.get(`${base}/catalog/products`, async (request, response) => {
    const query = parseAdminQuery(adminRetailCatalogQuerySchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      path: `${owner}/catalog/products${encodeAdminQuery(query)}`,
      schema: adminRetailCatalogListResponseSchema,
    })
  })

  app.get(`${base}/catalog/products/:ref`, async (request, response) => {
    const ref = adminRetailProductRefSchema.safeParse(request.params.ref)
    if (!ref.success) throw new HttpError(400, 'INVALID_SLUG', 'A valid product slug is required.')
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      path: `${owner}/catalog/products/${encodeURIComponent(ref.data)}`,
      schema: adminRetailCatalogDetailResponseSchema,
    })
  })

  app.post(`${base}/catalog/products`, async (request, response) => {
    const body = parseAdminBody(adminRetailProductCreateSchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      method: 'POST',
      path: `${owner}/catalog/products`,
      body,
      idempotency: true,
      schema: adminRetailCatalogDetailResponseSchema,
    })
  })

  app.patch(`${base}/catalog/products/:id`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'product')
    const body = parseAdminBody(adminRetailProductUpdateSchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      method: 'PATCH',
      path: `${owner}/catalog/products/${id}`,
      body,
      idempotency: true,
      schema: adminRetailCatalogDetailResponseSchema,
    })
  })

  app.post(`${base}/catalog/products/:id/commands`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'product')
    const body = parseAdminBody(adminRetailProductCommandSchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      method: 'POST',
      path: `${owner}/catalog/products/${id}/commands`,
      body,
      idempotency: true,
      schema: adminRetailCatalogDetailResponseSchema,
    })
  })

  app.delete(`${base}/catalog/products/:id`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'product')
    const body = parseAdminBody(adminRetailProductDeleteSchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      method: 'DELETE',
      path: `${owner}/catalog/products/${id}`,
      body,
      idempotency: true,
      schema: adminRetailProductDeleteResponseSchema,
    })
  })

  app.post(
    `${base}/catalog/products/:id/images`,
    express.raw({ type: [...adminRetailImageContentTypes], limit: adminRetailImageMaxBytes }),
    async (request, response) => {
      const id = parseAdminId(request.params.id, 'product')
      await proxyRetailImageUpload(
        request,
        response,
        config,
        `${owner}/catalog/products/${id}/images`,
      )
    },
  )

  app.patch(`${base}/catalog/products/:id/images/:imageId`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'product')
    const imageId = parseAdminId(request.params.imageId, 'image')
    const body = parseAdminBody(adminRetailImageUpdateSchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      method: 'PATCH',
      path: `${owner}/catalog/products/${id}/images/${imageId}`,
      body,
      idempotency: true,
      schema: adminRetailImageResponseSchema,
    })
  })

  app.post(`${base}/catalog/products/:id/images/:imageId/remove`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'product')
    const imageId = parseAdminId(request.params.imageId, 'image')
    const body = parseAdminBody(adminRetailImageRemoveSchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      method: 'POST',
      path: `${owner}/catalog/products/${id}/images/${imageId}/remove`,
      body,
      idempotency: true,
      schema: adminRetailImageRemovedResponseSchema,
    })
  })

  app.post(`${base}/catalog/products/:id/variants`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'product')
    const body = parseAdminBody(adminRetailVariantCreateSchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      method: 'POST',
      path: `${owner}/catalog/products/${id}/variants`,
      body,
      idempotency: true,
      schema: adminRetailVariantResponseSchema,
    })
  })

  app.patch(`${base}/variants/:id`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'variant')
    const body = parseAdminBody(adminRetailVariantUpdateSchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      method: 'PATCH',
      path: `${owner}/variants/${id}`,
      body,
      idempotency: true,
      schema: adminRetailVariantResponseSchema,
    })
  })

  app.post(`${base}/variants/:id/archive`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'variant')
    const body = parseAdminBody(adminRetailVariantArchiveSchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      method: 'POST',
      path: `${owner}/variants/${id}/archive`,
      body,
      idempotency: true,
      schema: adminRetailVariantResponseSchema,
    })
  })

  app.get(`${base}/variants/:id/prices`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'variant')
    const query = parseAdminQuery(adminRetailHistoryQuerySchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      path: `${owner}/variants/${id}/prices${encodeAdminQuery(query)}`,
      schema: adminRetailPriceListResponseSchema,
    })
  })

  app.post(`${base}/variants/:id/prices`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'variant')
    const body = parseAdminBody(adminRetailPriceCreateSchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      method: 'POST',
      path: `${owner}/variants/${id}/prices`,
      body,
      idempotency: true,
      schema: adminRetailPriceResponseSchema,
    })
  })

  app.get(`${base}/variants/:id/stock-movements`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'variant')
    const query = parseAdminQuery(adminRetailHistoryQuerySchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      path: `${owner}/variants/${id}/stock-movements${encodeAdminQuery(query)}`,
      schema: adminRetailMovementListResponseSchema,
    })
  })

  app.post(`${base}/variants/:id/stock-adjustments`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'variant')
    const body = parseAdminBody(adminRetailStockAdjustmentSchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      method: 'POST',
      path: `${owner}/variants/${id}/stock-adjustments`,
      body,
      idempotency: true,
      schema: adminRetailStockAdjustmentResponseSchema,
    })
  })

  app.get(`${base}/inventory`, async (request, response) => {
    const query = parseAdminQuery(adminRetailInventoryQuerySchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      path: `${owner}/inventory${encodeAdminQuery(query)}`,
      schema: adminRetailInventoryListResponseSchema,
    })
  })

  app.get(`${base}/orders`, async (request, response) => {
    const query = parseAdminQuery(adminRetailOrdersQuerySchema, request)
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      path: `${owner}/orders${encodeAdminQuery(query)}`,
      schema: adminRetailOrderListResponseSchema,
    })
  })

  app.get(`${base}/orders/:id`, async (request, response) => {
    const id = parseAdminId(request.params.id, 'order')
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'retail',
      path: `${owner}/orders/${id}`,
      schema: adminRetailOrderResponseSchema,
    })
  })
}

const adminRetailImageRemovedResponseSchema = z
  .object({ data: z.object({ id: z.string().uuid(), removed: z.literal(true) }).strict() })
  .strict()

/**
 * Forwards a raw image upload to the Retail staff API. JSON-only `proxyOwnerStaffRequest`
 * cannot carry bytes, so this mirrors its actor, CSRF, idempotency, and strict-response rules.
 */
async function proxyRetailImageUpload(
  request: Request,
  response: Response,
  config: GatewayConfig,
  path: string,
): Promise<void> {
  response.setHeader('Cache-Control', 'no-store')
  const fail = (status: number, code: string, message: string) =>
    response.status(status).json({ error: { code, message, requestId: response.locals.requestId } })
  try {
    assertBrowserMutation(request, config)
    const contentType = String(request.header('content-type') ?? '')
      .split(';')[0]!
      .trim()
    if (
      !adminRetailImageContentTypes.includes(contentType as never) ||
      !Buffer.isBuffer(request.body) ||
      request.body.byteLength === 0
    ) {
      throw new HttpError(
        400,
        'IMAGE_INVALID',
        'Chỉ chấp nhận ảnh JPEG, PNG, WebP hoặc AVIF, tối đa 5 MB.',
      )
    }
    let metadata: unknown
    try {
      metadata = JSON.parse(decodeURIComponent(request.header('x-retail-image-metadata') ?? ''))
    } catch {
      metadata = null
    }
    const parsed = adminRetailImageUploadMetadataSchema.safeParse(metadata)
    if (!parsed.success) {
      throw new HttpError(
        400,
        'IMAGE_METADATA_INVALID',
        'Nhập mô tả ảnh (alt text) và thông tin bản quyền.',
      )
    }
    const key = request.header('idempotency-key')
    if (!key || key.length < 16 || key.length > 128 || !/^[-A-Za-z0-9_.:]+$/.test(key)) {
      throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
    }
    const actorId = await resolveActor(request, response, config)
    const target = config.services.retail
    let upstream: globalThis.Response
    try {
      upstream = await fetch(target.url + path, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': contentType,
          'X-CineVerse-Service-Token': target.token,
          'X-CineVerse-Staff-Id': actorId,
          'X-Request-Id': String(response.locals.requestId ?? ''),
          'X-Retail-Image-Metadata': encodeURIComponent(JSON.stringify(parsed.data)),
          'Idempotency-Key': key,
          Cookie: request.headers.cookie ?? '',
        },
        body: new Uint8Array(request.body),
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(15_000),
      })
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      throw new HttpError(
        timedOut ? 504 : 503,
        timedOut ? 'RETAIL_TIMEOUT' : 'RETAIL_UNAVAILABLE',
        timedOut ? 'The Retail request timed out.' : 'Retail is temporarily unavailable.',
      )
    }
    if (upstream.headers.get('idempotent-replay') === 'true') {
      response.setHeader('Idempotent-Replay', 'true')
    }
    for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
    let payload: unknown
    try {
      payload = JSON.parse((await upstream.text()) || '{}')
    } catch {
      throw new HttpError(502, 'RETAIL_RESPONSE_INVALID', 'Retail returned an invalid response.')
    }
    if (!upstream.ok) {
      const error = z
        .object({
          error: z.object({ code: z.string().max(80), message: z.string().max(300) }).passthrough(),
        })
        .passthrough()
        .safeParse(payload)
      if (!error.success) {
        throw new HttpError(502, 'RETAIL_RESPONSE_INVALID', 'Retail returned an invalid response.')
      }
      fail(upstream.status, error.data.error.code, error.data.error.message)
      return
    }
    const result = adminRetailImageResponseSchema.safeParse(payload)
    if (!result.success) {
      writeLog({ level: 'error', event: 'gateway.owner_admin_response_invalid', service: 'retail' })
      throw new HttpError(502, 'RETAIL_RESPONSE_INVALID', 'Retail returned an invalid response.')
    }
    response.status(upstream.status).json(result.data)
  } catch (error) {
    if (error instanceof HttpError) {
      fail(error.status, error.code, error.message)
      return
    }
    writeLog({
      level: 'error',
      event: 'gateway.owner_admin_proxy_failed',
      service: 'retail',
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    fail(503, 'RETAIL_UNAVAILABLE', 'Retail is temporarily unavailable.')
  }
}
