import { randomUUID } from 'node:crypto'
import type { Pool } from '@cineverse/database'
import { HttpError } from '@cineverse/http'
import {
  adminRetailCatalogQuerySchema,
  adminRetailHistoryQuerySchema,
  adminRetailImageContentTypes,
  adminRetailImageMaxBytes,
  adminRetailImageRemoveSchema,
  adminRetailImageUpdateSchema,
  adminRetailImageUploadMetadataSchema,
  adminRetailInventoryQuerySchema,
  adminRetailOrdersQuerySchema,
  adminRetailPriceCreateSchema,
  adminRetailProductCommandSchema,
  adminRetailProductCreateSchema,
  adminRetailProductDeleteSchema,
  adminRetailProductUpdateSchema,
  adminRetailStockAdjustmentSchema,
  adminRetailVariantArchiveSchema,
  adminRetailVariantCreateSchema,
  adminRetailVariantUpdateSchema,
  type AdminRetailCatalogStatus,
  type AdminRetailImageUploadMetadata,
} from '@cineverse/contracts'
import express, { type Express, type Request, type Response } from 'express'
import { z } from 'zod'
import type { RetailConfig } from './config.js'
import { requireRetailStaff, type RetailStaffPermission } from './auth.js'
import {
  addProductImage,
  adjustInventory,
  archiveCatalogVariant,
  commandCatalogProduct,
  createCatalogProduct,
  createCatalogVariant,
  createPriceVersion,
  deleteCatalogDraft,
  listCatalogProducts,
  listInventory,
  listInventoryMovements,
  listOrders,
  listPriceVersions,
  readCatalogProduct,
  readOrder,
  readProductStatus,
  readRetailOverview,
  readVariantProductStatus,
  removeProductImage,
  setRetailMediaSigner,
  updateCatalogProduct,
  updateCatalogVariant,
  updateProductImage,
  type StaffCommandInput,
} from './staff-management.js'

const base = '/internal/v1/retail/staff'

/** Staff catalog, price, inventory, order-monitoring, and overview endpoints. */
export function registerRetailStaffManagementRoutes(
  app: Express,
  pool: Pool,
  config: RetailConfig,
): void {
  setRetailMediaSigner((path) => config.mediaStore.createSignedUrl('retail-private', path))

  const authorize = (request: Request, response: Response, permission: RetailStaffPermission) =>
    requireRetailStaff(request, response, config, permission)

  const command = async (
    request: Request,
    response: Response,
    permission: RetailStaffPermission,
  ): Promise<StaffCommandInput> => {
    const key = idempotencyKey(request)
    const correlation = requestId(request)
    const actorId = await authorize(request, response, permission)
    return { actorId, requestId: correlation, idempotencyKey: key, permission }
  }

  const send = (
    response: Response,
    result: { data: unknown; replay: boolean },
    created = false,
  ) => {
    response.setHeader('Cache-Control', 'no-store')
    if (result.replay) response.setHeader('Idempotent-Replay', 'true')
    response.status(created && !result.replay ? 201 : 200).json({ data: result.data })
  }

  /* ------------------------------------------------------------------ reads */

  app.get(`${base}/overview`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    await authorize(request, response, 'retail.catalog.read')
    response.json({ data: await readRetailOverview(pool) })
  })

  app.get(`${base}/catalog/products`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminRetailCatalogQuerySchema, request)
    await authorize(request, response, 'retail.catalog.read')
    response.json(await listCatalogProducts(pool, query))
  })

  app.get(`${base}/catalog/products/:ref`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const ref = String(request.params.ref ?? '')
    const isId = z.string().uuid().safeParse(ref).success
    if (!isId && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(ref)) {
      throw new HttpError(400, 'INVALID_SLUG', 'Mã sản phẩm không hợp lệ.')
    }
    await authorize(request, response, 'retail.catalog.read')
    const product = await readCatalogProduct(pool, isId ? { id: ref } : { slug: ref })
    if (!product) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.')
    response.json({ data: product })
  })

  app.get(`${base}/variants/:id/prices`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = parseUuid(request.params.id)
    const query = parseQuery(adminRetailHistoryQuerySchema, request)
    await authorize(request, response, 'retail.catalog.read')
    const result = await listPriceVersions(pool, id, query)
    if (!result) throw new HttpError(404, 'VARIANT_NOT_FOUND', 'Không tìm thấy biến thể.')
    response.json(result)
  })

  app.get(`${base}/variants/:id/stock-movements`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = parseUuid(request.params.id)
    const query = parseQuery(adminRetailHistoryQuerySchema, request)
    await authorize(request, response, 'retail.catalog.read')
    const result = await listInventoryMovements(pool, id, query)
    if (!result) throw new HttpError(404, 'VARIANT_NOT_FOUND', 'Không tìm thấy biến thể.')
    response.json(result)
  })

  app.get(`${base}/inventory`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminRetailInventoryQuerySchema, request)
    await authorize(request, response, 'retail.catalog.read')
    response.json(await listInventory(pool, query))
  })

  app.get(`${base}/orders`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = parseQuery(adminRetailOrdersQuerySchema, request)
    await authorize(request, response, 'retail.catalog.read')
    response.json(await listOrders(pool, query))
  })

  app.get(`${base}/orders/:id`, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const id = parseUuid(request.params.id)
    await authorize(request, response, 'retail.catalog.read')
    const order = await readOrder(pool, id)
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Không tìm thấy đơn hàng.')
    response.json({ data: order })
  })

  /* --------------------------------------------------------------- products */

  app.post(`${base}/catalog/products`, async (request, response) => {
    const product = parseBody(adminRetailProductCreateSchema, request)
    const input = await command(request, response, 'retail.products.edit')
    send(response, await createCatalogProduct(pool, { ...input, product }), true)
  })

  app.patch(`${base}/catalog/products/:id`, async (request, response) => {
    const productId = parseUuid(request.params.id)
    const update = parseBody(adminRetailProductUpdateSchema, request)
    const status = await mustProductStatus(pool, productId)
    const input = await command(request, response, lifecyclePermission(status))
    send(response, await updateCatalogProduct(pool, { ...input, productId, update }))
  })

  app.post(`${base}/catalog/products/:id/commands`, async (request, response) => {
    const productId = parseUuid(request.params.id)
    const body = parseBody(adminRetailProductCommandSchema, request)
    const input = await command(request, response, 'retail.products.publish')
    send(response, await commandCatalogProduct(pool, { ...input, productId, command: body }))
  })

  app.delete(`${base}/catalog/products/:id`, async (request, response) => {
    const productId = parseUuid(request.params.id)
    const body = parseBody(adminRetailProductDeleteSchema, request)
    const input = await command(request, response, 'retail.products.edit')
    send(
      response,
      await deleteCatalogDraft(pool, {
        ...input,
        productId,
        expectedUpdatedAt: body.expectedUpdatedAt,
      }),
    )
  })

  /* --------------------------------------------------------------- variants */

  app.post(`${base}/catalog/products/:id/variants`, async (request, response) => {
    const productId = parseUuid(request.params.id)
    const variant = parseBody(adminRetailVariantCreateSchema, request)
    const input = await command(request, response, 'retail.products.edit')
    send(response, await createCatalogVariant(pool, { ...input, productId, variant }), true)
  })

  app.patch(`${base}/variants/:id`, async (request, response) => {
    const variantId = parseUuid(request.params.id)
    const update = parseBody(adminRetailVariantUpdateSchema, request)
    const status = await mustVariantProductStatus(pool, variantId)
    const input = await command(request, response, lifecyclePermission(status))
    send(response, await updateCatalogVariant(pool, { ...input, variantId, update }))
  })

  app.post(`${base}/variants/:id/archive`, async (request, response) => {
    const variantId = parseUuid(request.params.id)
    parseBody(adminRetailVariantArchiveSchema, request)
    const status = await mustVariantProductStatus(pool, variantId)
    const input = await command(request, response, lifecyclePermission(status))
    send(response, await archiveCatalogVariant(pool, { ...input, variantId }))
  })

  /* ----------------------------------------------------------------- images */

  app.post(
    `${base}/catalog/products/:id/images`,
    express.raw({ type: [...adminRetailImageContentTypes], limit: adminRetailImageMaxBytes }),
    async (request, response) => {
      const productId = parseUuid(request.params.id)
      const upload = imageUpload(request)
      const status = await mustProductStatus(pool, productId)
      const input = await command(request, response, lifecyclePermission(status))
      const imageId = randomUUID()
      const extension = upload.contentType === 'image/jpeg' ? 'jpg' : upload.contentType.slice(6)
      send(
        response,
        await addProductImage(pool, {
          ...input,
          productId,
          imageId,
          storagePath: `products/${productId}/${imageId}.${extension}`,
          contentType: upload.contentType,
          bytes: upload.bytes,
          metadata: upload.metadata,
          store: async (path, bytes) => {
            try {
              await config.mediaStore.writeIfAbsent('retail-private', path, bytes)
            } catch {
              throw new HttpError(
                503,
                'MEDIA_STORAGE_UNAVAILABLE',
                'Không lưu được hình ảnh. Hãy thử lại.',
              )
            }
          },
        }),
        true,
      )
    },
  )

  app.patch(`${base}/catalog/products/:id/images/:imageId`, async (request, response) => {
    const productId = parseUuid(request.params.id)
    const imageId = parseUuid(request.params.imageId)
    const update = parseBody(adminRetailImageUpdateSchema, request)
    const status = await mustProductStatus(pool, productId)
    const input = await command(request, response, lifecyclePermission(status))
    send(response, await updateProductImage(pool, { ...input, productId, imageId, update }))
  })

  app.post(`${base}/catalog/products/:id/images/:imageId/remove`, async (request, response) => {
    const productId = parseUuid(request.params.id)
    const imageId = parseUuid(request.params.imageId)
    parseBody(adminRetailImageRemoveSchema, request)
    const status = await mustProductStatus(pool, productId)
    const input = await command(request, response, lifecyclePermission(status))
    send(response, await removeProductImage(pool, { ...input, productId, imageId }))
  })

  /* ------------------------------------------------------- prices and stock */

  app.post(`${base}/variants/:id/prices`, async (request, response) => {
    const variantId = parseUuid(request.params.id)
    const price = parseBody(adminRetailPriceCreateSchema, request)
    const status = await mustVariantProductStatus(pool, variantId)
    const input = await command(request, response, lifecyclePermission(status))
    send(response, await createPriceVersion(pool, { ...input, variantId, price }), true)
  })

  app.post(`${base}/variants/:id/stock-adjustments`, async (request, response) => {
    const variantId = parseUuid(request.params.id)
    const adjustment = parseBody(adminRetailStockAdjustmentSchema, request)
    const input = await command(request, response, 'retail.inventory.adjust')
    send(response, await adjustInventory(pool, { ...input, variantId, adjustment }), true)
  })
}

/** Draft changes need edit; changes that go live on a published product need publish. */
function lifecyclePermission(status: AdminRetailCatalogStatus): RetailStaffPermission {
  return status === 'published' ? 'retail.products.publish' : 'retail.products.edit'
}

async function mustProductStatus(pool: Pool, id: string): Promise<AdminRetailCatalogStatus> {
  const status = await readProductStatus(pool, id)
  if (!status) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.')
  return status
}

async function mustVariantProductStatus(pool: Pool, id: string): Promise<AdminRetailCatalogStatus> {
  const status = await readVariantProductStatus(pool, id)
  if (!status) throw new HttpError(404, 'VARIANT_NOT_FOUND', 'Không tìm thấy biến thể.')
  return status
}

type ImageContentType = (typeof adminRetailImageContentTypes)[number]

/** Validates raw image bytes against their declared type and parses the metadata header. */
function imageUpload(request: Request): {
  bytes: Buffer
  contentType: ImageContentType
  metadata: AdminRetailImageUploadMetadata
} {
  const contentType = String(request.header('content-type') ?? '')
    .split(';')[0]!
    .trim()
    .toLowerCase() as ImageContentType
  const bytes = request.body
  if (
    !adminRetailImageContentTypes.includes(contentType) ||
    !Buffer.isBuffer(bytes) ||
    bytes.byteLength === 0 ||
    bytes.byteLength > adminRetailImageMaxBytes ||
    !matchesSignature(bytes, contentType)
  ) {
    throw new HttpError(
      400,
      'IMAGE_INVALID',
      'Chỉ chấp nhận ảnh JPEG, PNG, WebP hoặc AVIF, tối đa 5 MB.',
    )
  }
  let raw: unknown
  try {
    raw = JSON.parse(decodeURIComponent(request.header('x-retail-image-metadata') ?? ''))
  } catch {
    raw = null
  }
  const metadata = adminRetailImageUploadMetadataSchema.safeParse(raw)
  if (!metadata.success) {
    throw new HttpError(
      400,
      'IMAGE_METADATA_INVALID',
      'Nhập mô tả ảnh (alt text) và thông tin bản quyền.',
    )
  }
  return { bytes, contentType, metadata: metadata.data }
}

function matchesSignature(bytes: Buffer, type: ImageContentType): boolean {
  if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (type === 'image/png')
    return bytes
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  if (type === 'image/webp')
    return (
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP'
    )
  return bytes.subarray(4, 12).toString('ascii').startsWith('ftypavi')
}

function parseBody<T extends z.ZodType>(schema: T, request: Request): z.infer<T> {
  const parsed = schema.safeParse(request.body ?? {})
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join('.') || 'request'
    throw new HttpError(400, 'REQUEST_INVALID', `Kiểm tra lại dữ liệu đã nhập (${field}).`)
  }
  return parsed.data
}

function parseQuery<T extends z.ZodType>(schema: T, request: Request): z.infer<T> {
  const query = Object.fromEntries(
    new URL(request.originalUrl, 'http://retail.local').searchParams.entries(),
  )
  const parsed = schema.safeParse(query)
  if (!parsed.success) throw new HttpError(400, 'QUERY_INVALID', 'Bộ lọc không hợp lệ.')
  return parsed.data
}

function parseUuid(value: unknown): string {
  const parsed = z.string().uuid().safeParse(value)
  if (!parsed.success) throw new HttpError(400, 'INVALID_ID', 'Mã bản ghi không hợp lệ.')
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
