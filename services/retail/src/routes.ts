import type { Pool } from '@cineverse/database'
import { HttpError } from '@cineverse/http'
import type { LocalMediaStore } from '@cineverse/media'
import type { Express, Request } from 'express'
import { z } from 'zod'
import type { RetailConfig } from './config.js'
import { requireRetailServiceToken, requireRetailStaff } from './auth.js'
import {
  cancelRetailOrder,
  confirmPaidRetailOrder,
  createRetailOrder,
  listOwnedRetailOrders,
  listRetailProducts,
  readRetailCart,
  readRetailOrder,
  readRetailProduct,
  removeRetailCartItem,
  setRetailCartItem,
} from './repository.js'
import { adminRetailProductsQuerySchema, retailOrderListQuerySchema } from '@cineverse/contracts'
import { listStaffProducts, readStaffProduct } from './staff-repository.js'
import { registerRetailStaffManagementRoutes } from './staff-routes.js'

export function registerRetailRoutes(app: Express, pool: Pool, config: RetailConfig): void {
  app.use('/internal/v1/retail', requireRetailServiceToken(config.serviceToken))

  app.get('/internal/v1/retail/media', async (request, response) => {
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

  app.get('/internal/v1/retail/staff/products', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const query = adminRetailProductsQuerySchema.safeParse(
      Object.fromEntries(
        new URL(request.originalUrl, 'http://retail.local').searchParams.entries(),
      ),
    )
    if (!query.success) throw new HttpError(400, 'QUERY_INVALID', 'Check the product filters.')
    await requireRetailStaff(request, response, config, 'retail.catalog.read')
    const rows = await listStaffProducts(pool, query.data)
    const hasMore = rows.length > query.data.limit
    const data = rows.slice(0, query.data.limit)
    response.json({
      data,
      page: { limit: query.data.limit, nextCursor: hasMore ? (data.at(-1)?.slug ?? null) : null },
    })
  })

  app.get('/internal/v1/retail/staff/products/:slug', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    const slug = parseSlug(request.params.slug)
    await requireRetailStaff(request, response, config, 'retail.catalog.read')
    const product = await readStaffProduct(pool, slug)
    if (!product) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'The product was not found.')
    response.json({ data: product })
  })

  registerRetailStaffManagementRoutes(app, pool, config)

  app.get('/internal/v1/retail/products', async (request, response) => {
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
      .safeParse(request.query)
    if (!query.success) throw new HttpError(400, 'QUERY_INVALID', 'Check the product filters.')
    const rows = await listRetailProducts(pool, {
      search: query.data.search,
      cursor: query.data.cursor,
      limit: query.data.limit + 1,
    })
    const items = rows.slice(0, query.data.limit)
    const signedImages = await signProductImages(config.mediaStore, items)
    response.setHeader('Cache-Control', 'private, max-age=30')
    response.json({
      data: items.map((product) => toPublicProduct(product, signedImages)),
      page: {
        limit: query.data.limit,
        nextCursor: rows.length > query.data.limit ? (items.at(-1)?.slug ?? null) : null,
      },
    })
  })

  app.get('/internal/v1/retail/products/:slug', async (request, response) => {
    const slug = parseSlug(request.params.slug)
    const product = await readRetailProduct(pool, slug)
    if (!product) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'The product was not found.')
    const signedImages = await signProductImages(config.mediaStore, [product])
    response.setHeader('Cache-Control', 'private, max-age=30')
    response.json({ data: toPublicProduct(product, signedImages) })
  })

  app.get('/internal/v1/retail/cart', async (request, response) => {
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: await readRetailCart(pool, actorId(request)) })
  })

  app.put('/internal/v1/retail/cart/items/:variantId', async (request, response) => {
    const variantId = parseUuid(request.params.variantId)
    const input = z
      .object({ quantity: z.number().int().min(1).max(8) })
      .strict()
      .safeParse(request.body)
    if (!input.success)
      throw new HttpError(400, 'CART_ITEM_INVALID', 'Check the requested quantity.')
    const cart = await setRetailCartItem(pool, actorId(request), variantId, input.data.quantity)
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: cart })
  })

  app.delete('/internal/v1/retail/cart/items/:variantId', async (request, response) => {
    const variantId = parseUuid(request.params.variantId)
    const cart = await removeRetailCartItem(pool, actorId(request), variantId)
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: cart })
  })

  app.post('/internal/v1/retail/orders', async (request, response) => {
    if (
      request.body !== undefined &&
      (!request.body || typeof request.body !== 'object' || Object.keys(request.body).length > 0)
    ) {
      throw new HttpError(
        400,
        'ORDER_REQUEST_INVALID',
        'Retail order creation takes no request fields.',
      )
    }
    const ownerId = actorId(request)
    const result = await createRetailOrder(
      pool,
      ownerId,
      idempotencyKey(request),
      config.orderTtlSeconds,
    )
    response.setHeader('Cache-Control', 'no-store')
    if (result.replay) {
      response.setHeader('Idempotent-Replay', 'true')
      response.json({ data: result.order })
      return
    }
    response.status(201).json({ data: result.order })
  })

  app.get('/internal/v1/retail/orders', async (request, response) => {
    const ownerId = actorId(request)
    const url = new URL(request.originalUrl, 'http://retail.local')
    const query = retailOrderListQuerySchema.safeParse(Object.fromEntries(url.searchParams))
    if (!query.success) throw new HttpError(400, 'QUERY_INVALID', 'Check the order filters.')
    const { cursor, limit } = query.data
    const rows = await listOwnedRetailOrders(pool, ownerId, { cursor, limit: limit + 1 })
    const orders = rows.slice(0, limit)
    response.setHeader('Cache-Control', 'no-store')
    response.json({
      data: orders,
      page: { limit, nextCursor: rows.length > limit ? (orders.at(-1)?.id ?? null) : null },
    })
  })

  app.get('/internal/v1/retail/orders/:id', async (request, response) => {
    const order = await readRetailOrder(pool, parseUuid(request.params.id), actorId(request))
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'The order was not found.')
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: order })
  })

  app.post('/internal/v1/retail/orders/:id/cancel', async (request, response) => {
    if (
      request.body !== undefined &&
      (!request.body || typeof request.body !== 'object' || Object.keys(request.body).length > 0)
    ) {
      throw new HttpError(400, 'CANCEL_REQUEST_INVALID', 'Cancellation takes no request fields.')
    }
    const order = await cancelRetailOrder(pool, parseUuid(request.params.id), actorId(request))
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'The order was not found.')
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: order })
  })

  // Called only by the Payments service after it has verified a provider's signed success
  // result. The actor is the order owner recorded on the payment attempt.
  app.post('/internal/v1/retail/orders/:id/payment-confirmation', async (request, response) => {
    const orderId = parseUuid(request.params.id)
    const payment = z
      .object({
        amount: z.number().int().positive().safe(),
        currency: z.string().regex(/^[A-Z]{3}$/),
      })
      .strict()
      .safeParse(request.body)
    if (!payment.success) {
      throw new HttpError(400, 'PAYMENT_CONFIRMATION_INVALID', 'A payment amount is required.')
    }
    const result = await confirmPaidRetailOrder(pool, orderId, actorId(request), payment.data)
    if (!result) throw new HttpError(404, 'ORDER_NOT_FOUND', 'The order was not found.')
    response.setHeader('Cache-Control', 'no-store')
    response.json({ data: result.order, outcome: result.outcome })
  })
}

async function signProductImages(
  mediaStore: LocalMediaStore,
  products: Array<{ imagePath: string | null; imageUrl: string | null }>,
): Promise<Map<string, string>> {
  const paths = [
    ...new Set(
      products.flatMap((product) =>
        product.imagePath && !product.imageUrl ? [product.imagePath] : [],
      ),
    ),
  ]
  if (!paths.length) return new Map()
  return new Map(
    paths.map((path) => [path, mediaStore.createSignedUrl('retail-private', path)] as const),
  )
}

const signedMediaQuery = z
  .object({
    bucket: z.literal('retail-private'),
    path: z.string().min(1).max(512),
    expires: z.string().regex(/^\d+$/),
    signature: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict()

function toPublicProduct(
  product: {
    id: string
    slug: string
    title: string
    description: string
    category: string
    imagePath: string | null
    imageUrl: string | null
    variants: Array<{
      id: string
      sku: string
      label: string
      price: number
      currency: string
      availableQuantity: number
      priceVersion: number
    }>
  },
  signedImages: Map<string, string>,
) {
  const { imagePath, imageUrl, ...rest } = product
  // Cloudinary-hosted images are delivered directly; local-volume images get a signed gateway link.
  return {
    ...rest,
    imageUrl: imagePath ? (imageUrl ?? signedImages.get(imagePath) ?? null) : null,
  }
}

function actorId(request: Request): string {
  const parsed = z.string().uuid().safeParse(request.header('x-cineverse-actor-id'))
  if (!parsed.success) throw new HttpError(401, 'ACTOR_REQUIRED', 'A verified actor is required.')
  return parsed.data
}

function idempotencyKey(request: Request): string {
  const parsed = z
    .string()
    .min(16)
    .max(128)
    .regex(/^[-A-Za-z0-9_.:]+$/)
    .safeParse(request.header('idempotency-key'))
  if (!parsed.success) {
    throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
  }
  return parsed.data
}

function parseUuid(value: string): string {
  const parsed = z.string().uuid().safeParse(value)
  if (!parsed.success) throw new HttpError(400, 'INVALID_ID', 'A valid resource ID is required.')
  return parsed.data
}

function parseSlug(value: string): string {
  const parsed = z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .safeParse(value)
  if (!parsed.success) throw new HttpError(400, 'INVALID_SLUG', 'A valid product slug is required.')
  return parsed.data
}
