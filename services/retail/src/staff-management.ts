import { createHash } from 'node:crypto'
import { withStaffCommand, type Pool, type PoolClient } from '@cineverse/database'
import { HttpError } from '@cineverse/http'
import {
  adminRetailLowStockThreshold,
  type AdminRetailAuditEvent,
  type AdminRetailCatalogProductDetail,
  type AdminRetailCatalogProductSummary,
  type AdminRetailCatalogQuery,
  type AdminRetailCatalogStatus,
  type AdminRetailCatalogVariant,
  type AdminRetailImageUpdate,
  type AdminRetailImageUploadMetadata,
  type AdminRetailProductImage,
  type AdminRetailHistoryQuery,
  type AdminRetailInventoryMovement,
  type AdminRetailInventoryQuery,
  type AdminRetailInventoryRow,
  type AdminRetailOrder,
  type AdminRetailOrderStatus,
  type AdminRetailOrdersQuery,
  type AdminRetailOverview,
  type AdminRetailPage,
  type AdminRetailPriceCreate,
  type AdminRetailPriceVersion,
  type AdminRetailProductCommand,
  type AdminRetailProductCreate,
  type AdminRetailProductUpdate,
  type AdminRetailStockAdjustment,
  type AdminRetailStockAdjustmentResult,
  type AdminRetailStockLevel,
  type AdminRetailVariantCreate,
  type AdminRetailVariantUpdate,
} from '@cineverse/contracts'
import type { RetailStaffPermission } from './auth.js'

const LOW = adminRetailLowStockThreshold
const DEFAULT_SOURCE_OWNER = 'CineVerse Retail staff console'
const ORDER_STATUSES: AdminRetailOrderStatus[] = [
  'awaiting_payment',
  'cancelled',
  'expired',
  'paid',
  'fulfilled',
  'refund_pending',
  'refunded',
  'reconciliation',
]

/** ISO-8601 UTC text with microseconds, so it round-trips as an optimistic-lock token. */
function iso(column: string): string {
  return `to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`
}

const priceStateSql = (alias: string) => `case
  when ${alias}.status = 'draft' then 'draft'
  when ${alias}.status = 'archived' then 'archived'
  when ${alias}.valid_from > clock_timestamp() then 'scheduled'
  when ${alias}.valid_until is not null and ${alias}.valid_until <= clock_timestamp() then 'expired'
  else 'current' end`

const priceColumns = (alias: string) => `${alias}.id, ${alias}.variant_id as "variantId",
  ${alias}.version, ${alias}.amount::text as amount, ${alias}.currency::text as currency,
  ${iso(`${alias}.valid_from`)} as "validFrom", ${iso(`${alias}.valid_until`)} as "validUntil",
  ${alias}.status, ${priceStateSql(alias)} as state, ${iso(`${alias}.published_at`)} as "publishedAt",
  ${iso(`${alias}.created_at`)} as "createdAt", ${alias}.source_owner as "sourceOwner",
  ${alias}.source_reference as "sourceReference"`

let signMedia: (path: string) => string | null = () => null

/** Registers how private retail media paths become short-lived signed URLs. */
export function setRetailMediaSigner(signer: (path: string) => string | null): void {
  signMedia = signer
}

function signed(path: string | null | undefined): string | null {
  if (!path) return null
  try {
    return signMedia(path)
  } catch {
    return null
  }
}

function stockLevel(available: number | null | undefined): AdminRetailStockLevel {
  if (!available) return 'out_of_stock'
  return available <= LOW ? 'low_stock' : 'in_stock'
}

function page(limit: number, offset: number, fetched: number): AdminRetailPage {
  return { limit, nextCursor: fetched > limit ? String(offset + limit) : null }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

/* ==================================================================== reads */

export async function listCatalogProducts(
  pool: Pool,
  query: AdminRetailCatalogQuery,
): Promise<{ data: AdminRetailCatalogProductSummary[]; page: AdminRetailPage }> {
  const offset = Number(query.cursor ?? 0)
  const result = await pool.query<
    Omit<AdminRetailCatalogProductSummary, 'minPrice' | 'thumbnailUrl'> & {
      minAmount: string | null
      minCurrency: string | null
      imagePath: string | null
      imageUrl: string | null
    }
  >(
    `with base as (
       select product.id, product.slug, product.title, product.category, product.status,
         product.published_at, product.created_at, product.updated_at, product.image_path,
         (select primary_image.cloudinary_url from retail.product_images primary_image
          where primary_image.storage_path = product.image_path
            and primary_image.status = 'active') as image_url,
         count(variant.id) filter (where variant.status = 'active')::int as active_variants,
         coalesce(sum(stock.available_quantity) filter (where variant.status = 'active'), 0)::int as available,
         coalesce(sum(stock.reserved_quantity), 0)::int as reserved,
         coalesce(sum(stock.sold_quantity), 0)::int as sold,
         count(variant.id) filter (where variant.status = 'active'
           and coalesce(stock.available_quantity, 0) between 1 and $4)::int as low_stock,
         count(variant.id) filter (where variant.status = 'active'
           and coalesce(stock.available_quantity, 0) = 0)::int as out_of_stock
       from retail.products product
       left join retail.product_variants variant on variant.product_id = product.id
       left join retail.inventory stock on stock.variant_id = variant.id
       where ($1::text is null or product.status = $1)
         and ($2::text is null or product.slug ilike $2 or product.title ilike $2)
       group by product.id
       order by product.updated_at desc, product.id
       offset $3 limit $5
     )
     select base.id, base.slug, base.title, base.category, base.status,
       ${iso('base.published_at')} as "publishedAt", ${iso('base.created_at')} as "createdAt",
       ${iso('base.updated_at')} as "updatedAt", base.active_variants as "activeVariantCount",
       base.available as "availableQuantity", base.reserved as "reservedQuantity",
       base.sold as "soldQuantity", base.low_stock as "lowStockVariants",
       base.out_of_stock as "outOfStockVariants", base.image_path as "imagePath",
       base.image_url as "imageUrl",
       price.amount::text as "minAmount", price.currency::text as "minCurrency"
     from base
     left join lateral (
       select current_price.amount, current_price.currency
       from retail.product_variants variant
       join retail.product_prices current_price on current_price.variant_id = variant.id
       where variant.product_id = base.id and variant.status = 'active'
         and ((base.status = 'draft' and current_price.status = 'draft') or
              (current_price.status = 'published' and current_price.valid_from <= clock_timestamp()
               and (current_price.valid_until is null or current_price.valid_until > clock_timestamp())))
       order by current_price.amount limit 1
     ) price on true
     order by base.updated_at desc, base.id`,
    [
      query.status ?? null,
      query.q ? `%${escapeLike(query.q)}%` : null,
      offset,
      LOW,
      query.limit + 1,
    ],
  )
  const rows = result.rows
    .slice(0, query.limit)
    .map(({ minAmount, minCurrency, imagePath, imageUrl, ...row }) => ({
      ...row,
      minPrice: minAmount && minCurrency ? { amount: minAmount, currency: minCurrency } : null,
      thumbnailUrl: imageUrl ?? signed(imagePath),
    }))
  return { data: rows, page: page(query.limit, offset, result.rows.length) }
}

interface ProductDetailRow {
  id: string
  slug: string
  title: string
  description: string
  category: string
  status: AdminRetailCatalogStatus
  sourceOwner: string
  sourceReference: string
  hasImage: boolean
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  reservedQuantity: number
  awaitingPaymentOrders: number
  canDelete: boolean
}

export async function readCatalogProduct(
  db: Pool | PoolClient,
  ref: { id?: string; slug?: string },
): Promise<AdminRetailCatalogProductDetail | null> {
  const result = await db.query<ProductDetailRow>(
    `select product.id, product.slug, product.title, product.description, product.category,
       product.status, product.source_owner as "sourceOwner",
       product.source_reference as "sourceReference", product.image_path is not null as "hasImage",
       ${iso('product.published_at')} as "publishedAt", ${iso('product.created_at')} as "createdAt",
       ${iso('product.updated_at')} as "updatedAt",
       coalesce((select sum(stock.reserved_quantity) from retail.product_variants variant
         join retail.inventory stock on stock.variant_id = variant.id
         where variant.product_id = product.id), 0)::int as "reservedQuantity",
       (select count(distinct line.order_id) from retail.order_lines line
         join retail.orders retail_order on retail_order.id = line.order_id
         join retail.product_variants variant on variant.id = line.variant_id
         where variant.product_id = product.id
           and retail_order.status = 'awaiting_payment')::int as "awaitingPaymentOrders",
       (product.status = 'draft' and product.published_at is null and not exists (
         select 1 from retail.product_variants variant where variant.product_id = product.id and (
           exists (select 1 from retail.order_lines line where line.variant_id = variant.id) or
           exists (select 1 from retail.cart_items item where item.variant_id = variant.id) or
           exists (select 1 from retail.inventory_movements movement where movement.variant_id = variant.id) or
           exists (select 1 from retail.product_prices price where price.variant_id = variant.id
                   and (price.status = 'published' or price.published_at is not null)) or
           exists (select 1 from retail.inventory stock where stock.variant_id = variant.id and
                   (stock.available_quantity <> 0 or stock.reserved_quantity <> 0 or stock.sold_quantity <> 0))
         ))) as "canDelete"
     from retail.products product
     where ($1::uuid is null or product.id = $1) and ($2::text is null or product.slug = $2)`,
    [ref.id ?? null, ref.slug ?? null],
  )
  const product = result.rows[0]
  if (!product) return null
  const [variants, images, audit] = await Promise.all([
    readVariants(db, { productId: product.id }),
    readProductImages(db, product.id),
    db.query<AdminRetailAuditEvent>(
      `select id::text, entity_type as "entityType", entity_id as "entityId", action,
         from_status as "fromStatus", to_status as "toStatus",
         array(select jsonb_object_keys(changes) order by 1) as "changedFields",
         actor_id as "actorId", permission_name as permission, request_id as "requestId",
         ${iso('occurred_at')} as "occurredAt"
       from retail.staff_audit_log where product_id = $1
       order by occurred_at desc, id desc limit 50`,
      [product.id],
    ),
  ])
  return { ...product, variants, images, audit: audit.rows }
}

const imageColumns = `image.id, image.product_id as "productId", image.storage_path as "storagePath",
  image.alt_text as "altText", image.position, image.content_type as "contentType",
  image.byte_size as "byteSize", image.rights_owner as "rightsOwner",
  image.rights_reference as "rightsReference", image.cloudinary_url as "cloudinaryUrl",
  ${iso('image.created_at')} as "createdAt",
  ${iso('image.updated_at')} as "updatedAt"`

type ImageRow = Omit<AdminRetailProductImage, 'url' | 'isPrimary'> & {
  storagePath: string
  cloudinaryUrl: string | null
}

async function readProductImages(
  db: Pool | PoolClient,
  productId: string,
): Promise<AdminRetailProductImage[]> {
  const result = await db.query<ImageRow>(
    `select ${imageColumns} from retail.product_images image
     where image.product_id = $1 and image.status = 'active'
     order by image.position, image.created_at, image.id limit 50`,
    [productId],
  )
  return result.rows.map(({ storagePath, cloudinaryUrl, ...row }, index) => ({
    ...row,
    url: cloudinaryUrl ?? signed(storagePath),
    isPrimary: index === 0,
  }))
}

interface VariantRow {
  id: string
  productId: string
  sku: string
  label: string
  status: 'active' | 'archived'
  createdAt: string
  available: number | null
  reserved: number | null
  sold: number | null
  inventoryUpdatedAt: string | null
  awaitingPaymentQuantity: number
  currentPrice: AdminRetailPriceVersion | null
  pendingPrice: AdminRetailPriceVersion | null
}

async function readVariants(
  db: Pool | PoolClient,
  filter: { productId?: string; variantId?: string },
): Promise<AdminRetailCatalogVariant[]> {
  const result = await db.query<VariantRow>(
    `select variant.id, variant.product_id as "productId", variant.sku, variant.label, variant.status,
       ${iso('variant.created_at')} as "createdAt",
       stock.available_quantity as available, stock.reserved_quantity as reserved,
       stock.sold_quantity as sold, ${iso('stock.updated_at')} as "inventoryUpdatedAt",
       coalesce((select sum(line.quantity) from retail.order_lines line
         join retail.orders retail_order on retail_order.id = line.order_id
         where line.variant_id = variant.id and retail_order.status = 'awaiting_payment'), 0)::int
         as "awaitingPaymentQuantity",
       (select to_jsonb(current_row) from (
          select ${priceColumns('price')} from retail.product_prices price
          where price.variant_id = variant.id and price.status = 'published'
            and price.valid_from <= clock_timestamp()
            and (price.valid_until is null or price.valid_until > clock_timestamp())
          order by price.valid_from desc limit 1) current_row) as "currentPrice",
       (select to_jsonb(pending_row) from (
          select ${priceColumns('price')} from retail.product_prices price
          where price.variant_id = variant.id and
            (price.status = 'draft' or (price.status = 'published' and price.valid_from > clock_timestamp()))
          order by price.version desc limit 1) pending_row) as "pendingPrice"
     from retail.product_variants variant
     left join retail.inventory stock on stock.variant_id = variant.id
     where ($1::uuid is null or variant.product_id = $1) and ($2::uuid is null or variant.id = $2)
     order by variant.status, variant.sku
     limit 200`,
    [filter.productId ?? null, filter.variantId ?? null],
  )
  return result.rows.map((row) => ({
    id: row.id,
    productId: row.productId,
    sku: row.sku,
    label: row.label,
    status: row.status,
    createdAt: row.createdAt,
    currentPrice: row.currentPrice,
    pendingPrice: row.pendingPrice,
    inventory:
      row.available === null ||
      row.reserved === null ||
      row.sold === null ||
      row.inventoryUpdatedAt === null
        ? null
        : {
            availableQuantity: row.available,
            reservedQuantity: row.reserved,
            soldQuantity: row.sold,
            updatedAt: row.inventoryUpdatedAt,
          },
    stockLevel: stockLevel(row.available),
    awaitingPaymentQuantity: row.awaitingPaymentQuantity,
  }))
}

export async function readCatalogVariant(
  db: Pool | PoolClient,
  variantId: string,
): Promise<AdminRetailCatalogVariant | null> {
  return (await readVariants(db, { variantId }))[0] ?? null
}

/** Product status for a variant; routes use it to choose the required permission. */
export async function readVariantProductStatus(
  pool: Pool,
  variantId: string,
): Promise<AdminRetailCatalogStatus | null> {
  const result = await pool.query<{ status: AdminRetailCatalogStatus }>(
    `select product.status from retail.product_variants variant
     join retail.products product on product.id = variant.product_id where variant.id = $1`,
    [variantId],
  )
  return result.rows[0]?.status ?? null
}

export async function readProductStatus(
  pool: Pool,
  productId: string,
): Promise<AdminRetailCatalogStatus | null> {
  const result = await pool.query<{ status: AdminRetailCatalogStatus }>(
    'select status from retail.products where id = $1',
    [productId],
  )
  return result.rows[0]?.status ?? null
}

export async function listPriceVersions(
  pool: Pool,
  variantId: string,
  query: AdminRetailHistoryQuery,
): Promise<{ data: AdminRetailPriceVersion[]; page: AdminRetailPage } | null> {
  if (!(await variantExists(pool, variantId))) return null
  const offset = Number(query.cursor ?? 0)
  const result = await pool.query<AdminRetailPriceVersion>(
    `select ${priceColumns('price')} from retail.product_prices price
     where price.variant_id = $1 order by price.version desc offset $2 limit $3`,
    [variantId, offset, query.limit + 1],
  )
  return {
    data: result.rows.slice(0, query.limit),
    page: page(query.limit, offset, result.rows.length),
  }
}

const movementColumns = `movement.id, movement.variant_id as "variantId", movement.delta,
  movement.available_before as "availableBefore", movement.available_after as "availableAfter",
  movement.reserved_quantity as "reservedQuantity", movement.reason_code as "reasonCode",
  movement.note, movement.actor_id as "actorId", movement.request_id as "requestId",
  ${iso('movement.created_at')} as "createdAt"`

export async function listInventoryMovements(
  pool: Pool,
  variantId: string,
  query: AdminRetailHistoryQuery,
): Promise<{ data: AdminRetailInventoryMovement[]; page: AdminRetailPage } | null> {
  if (!(await variantExists(pool, variantId))) return null
  const offset = Number(query.cursor ?? 0)
  const result = await pool.query<AdminRetailInventoryMovement>(
    `select ${movementColumns} from retail.inventory_movements movement
     where movement.variant_id = $1
     order by movement.created_at desc, movement.id desc offset $2 limit $3`,
    [variantId, offset, query.limit + 1],
  )
  return {
    data: result.rows.slice(0, query.limit),
    page: page(query.limit, offset, result.rows.length),
  }
}

export async function listInventory(
  pool: Pool,
  query: AdminRetailInventoryQuery,
): Promise<{ data: AdminRetailInventoryRow[]; page: AdminRetailPage }> {
  const offset = Number(query.cursor ?? 0)
  const result = await pool.query<Omit<AdminRetailInventoryRow, 'stockLevel'>>(
    `select variant.id as "variantId", variant.sku, variant.label, variant.status as "variantStatus",
       product.id as "productId", product.slug as "productSlug", product.title as "productTitle",
       product.status as "productStatus", stock.available_quantity as "availableQuantity",
       stock.reserved_quantity as "reservedQuantity", stock.sold_quantity as "soldQuantity",
       ${iso('stock.updated_at')} as "updatedAt"
     from retail.inventory stock
     join retail.product_variants variant on variant.id = stock.variant_id
     join retail.products product on product.id = variant.product_id
     where ($1 = 'all' or (variant.status = 'active' and product.status <> 'archived'))
       and ($1 <> 'low' or stock.available_quantity <= $2)
       and ($1 <> 'out' or stock.available_quantity = 0)
       and ($3::text is null or variant.sku ilike $3 or product.title ilike $3 or product.slug ilike $3)
     order by case when $1 = 'all' then 0 else stock.available_quantity end,
       product.title, variant.sku
     offset $4 limit $5`,
    [query.stock, LOW, query.q ? `%${escapeLike(query.q)}%` : null, offset, query.limit + 1],
  )
  return {
    data: result.rows
      .slice(0, query.limit)
      .map((row) => ({ ...row, stockLevel: stockLevel(row.availableQuantity) })),
    page: page(query.limit, offset, result.rows.length),
  }
}

type OrderRow = Omit<AdminRetailOrder, 'lines'>

const orderColumns = `retail_order.id, retail_order.status,
  retail_order.total_amount::text as "totalAmount", retail_order.currency::text as currency,
  (select count(*) from retail.order_lines line where line.order_id = retail_order.id)::int as "lineCount",
  coalesce((select sum(line.quantity) from retail.order_lines line
    where line.order_id = retail_order.id), 0)::int as "itemCount",
  ${iso('retail_order.created_at')} as "createdAt", ${iso('retail_order.updated_at')} as "updatedAt",
  ${iso('retail_order.expires_at')} as "expiresAt"`

export async function listOrders(
  pool: Pool,
  query: AdminRetailOrdersQuery,
): Promise<{ data: AdminRetailOrder[]; page: AdminRetailPage }> {
  const offset = Number(query.cursor ?? 0)
  const result = await pool.query<OrderRow>(
    `select ${orderColumns} from retail.orders retail_order
     where ($1::text is null or retail_order.status = $1)
     order by retail_order.created_at desc, retail_order.id desc offset $2 limit $3`,
    [query.status ?? null, offset, query.limit + 1],
  )
  const orders = result.rows.slice(0, query.limit)
  return {
    data: await withOrderLines(pool, orders),
    page: page(query.limit, offset, result.rows.length),
  }
}

export async function readOrder(pool: Pool, orderId: string): Promise<AdminRetailOrder | null> {
  const result = await pool.query<OrderRow>(
    `select ${orderColumns} from retail.orders retail_order where retail_order.id = $1`,
    [orderId],
  )
  const order = result.rows[0]
  if (!order) return null
  return (await withOrderLines(pool, [order]))[0] ?? null
}

async function withOrderLines(pool: Pool, orders: OrderRow[]): Promise<AdminRetailOrder[]> {
  if (!orders.length) return []
  const lines = await pool.query<AdminRetailOrder['lines'][number] & { orderId: string }>(
    `select ranked."orderId", ranked.id, ranked.sku, ranked."productSlug", ranked."productTitle",
       ranked."variantLabel", ranked."priceVersion", ranked.quantity, ranked."unitAmount",
       ranked."totalAmount", ranked.currency
     from (
       select line.order_id as "orderId", line.id, line.sku, line.product_slug as "productSlug",
         line.product_title as "productTitle", line.variant_label as "variantLabel",
         line.price_version as "priceVersion", line.quantity, line.unit_amount::text as "unitAmount",
         line.total_amount::text as "totalAmount", line.currency::text as currency,
         row_number() over (partition by line.order_id order by line.id) as position
       from retail.order_lines line where line.order_id = any($1::uuid[])
     ) ranked where ranked.position <= 50 order by ranked."orderId", ranked.id`,
    [orders.map((order) => order.id)],
  )
  const byOrder = new Map<string, AdminRetailOrder['lines']>()
  for (const { orderId, ...line } of lines.rows) {
    const list = byOrder.get(orderId) ?? []
    list.push(line)
    byOrder.set(orderId, list)
  }
  return orders.map((order) => ({ ...order, lines: byOrder.get(order.id) ?? [] }))
}

export async function readRetailOverview(pool: Pool): Promise<AdminRetailOverview> {
  const [products, variants, stock, lowList, orders, revenue] = await Promise.all([
    pool.query<{ status: AdminRetailCatalogStatus; count: number }>(
      'select status, count(*)::int as count from retail.products group by status',
    ),
    pool.query<{ status: 'active' | 'archived'; count: number }>(
      'select status, count(*)::int as count from retail.product_variants group by status',
    ),
    pool.query<{
      available: number
      reserved: number
      sold: number
      low: number
      out: number
    }>(
      // Available/reserved/low/out all describe sellable stock: active variants of published
      // products. Sold is all-time history, so it includes archived products.
      `select coalesce(sum(stock.available_quantity) filter (where variant.status = 'active' and product.status = 'published'), 0)::int as available,
         coalesce(sum(stock.reserved_quantity) filter (where variant.status = 'active' and product.status = 'published'), 0)::int as reserved,
         coalesce(sum(stock.sold_quantity), 0)::int as sold,
         count(*) filter (where variant.status = 'active' and product.status = 'published'
           and stock.available_quantity between 1 and $1)::int as low,
         count(*) filter (where variant.status = 'active' and product.status = 'published'
           and stock.available_quantity = 0)::int as out
       from retail.inventory stock
       join retail.product_variants variant on variant.id = stock.variant_id
       join retail.products product on product.id = variant.product_id`,
      [LOW],
    ),
    pool.query<AdminRetailOverview['stock']['lowStock'][number]>(
      `select variant.id as "variantId", product.id as "productId", product.slug as "productSlug",
         product.title as "productTitle", variant.sku, variant.label,
         stock.available_quantity as "availableQuantity", stock.reserved_quantity as "reservedQuantity"
       from retail.inventory stock
       join retail.product_variants variant on variant.id = stock.variant_id
       join retail.products product on product.id = variant.product_id
       where variant.status = 'active' and product.status = 'published'
         and stock.available_quantity <= $1
       order by stock.available_quantity, stock.reserved_quantity desc, product.title, variant.sku
       limit 10`,
      [LOW],
    ),
    pool.query<{ status: AdminRetailOrderStatus; count: number }>(
      'select status, count(*)::int as count from retail.orders group by status',
    ),
    pool.query<{ date: string; amount: string; orders: number }>(
      `with bounds as (select (clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date as today),
       days as (
         select generate_series(today - 13, today, interval '1 day')::date as day from bounds
       )
       select to_char(days.day, 'YYYY-MM-DD') as date,
         coalesce(sum(retail_order.total_amount), 0)::text as amount,
         count(retail_order.id)::int as orders
       from days
       left join retail.orders retail_order
         on (retail_order.created_at at time zone 'Asia/Ho_Chi_Minh')::date = days.day
        and retail_order.status in ('paid', 'fulfilled') and retail_order.currency = 'VND'
       group by days.day order by days.day`,
    ),
  ])
  const productCounts = { draft: 0, published: 0, archived: 0 }
  for (const row of products.rows) productCounts[row.status] = row.count
  const variantCounts = { active: 0, archived: 0 }
  for (const row of variants.rows) variantCounts[row.status] = row.count
  const byStatus = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0])) as Record<
    AdminRetailOrderStatus,
    number
  >
  for (const row of orders.rows) byStatus[row.status] = row.count
  const stockRow = stock.rows[0] ?? { available: 0, reserved: 0, sold: 0, low: 0, out: 0 }
  const revenueTotal = revenue.rows.reduce((sum, row) => sum + BigInt(row.amount), 0n)
  return {
    generatedAt: new Date().toISOString(),
    lowStockThreshold: LOW,
    products: {
      ...productCounts,
      total: productCounts.draft + productCounts.published + productCounts.archived,
    },
    variants: { ...variantCounts, total: variantCounts.active + variantCounts.archived },
    units: { available: stockRow.available, reserved: stockRow.reserved, sold: stockRow.sold },
    stock: {
      lowStockVariants: stockRow.low,
      outOfStockVariants: stockRow.out,
      lowStock: lowList.rows,
    },
    orders: { total: orders.rows.reduce((sum, row) => sum + row.count, 0), byStatus },
    revenue: { currency: 'VND', total: revenueTotal.toString(), days: revenue.rows },
  }
}

async function variantExists(pool: Pool, variantId: string): Promise<boolean> {
  const result = await pool.query('select 1 from retail.product_variants where id = $1', [
    variantId,
  ])
  return Boolean(result.rowCount)
}

/* ================================================================ commands */

export interface StaffCommandInput {
  actorId: string
  requestId: string
  idempotencyKey: string
  permission: RetailStaffPermission
}

type IdempotencyEntity = 'product' | 'variant' | 'price' | 'inventory_movement' | 'image'

/**
 * Runs one audited staff command. A repeated Idempotency-Key with the same payload returns
 * the original entity without applying the change again; a different payload is rejected.
 */
async function runStaffCommand(
  pool: Pool,
  input: StaffCommandInput,
  spec: {
    entityType: IdempotencyEntity
    action: string
    payload: unknown
    reasonCode?: string
  },
  command: (client: PoolClient) => Promise<string>,
): Promise<{ entityId: string; replay: boolean }> {
  const keyHash = sha256(input.idempotencyKey)
  const fingerprint = sha256(JSON.stringify({ action: spec.action, payload: spec.payload }))
  try {
    return await withStaffCommand(
      pool,
      {
        actorId: input.actorId,
        requestId: input.requestId,
        permission: input.permission,
        ...(spec.reasonCode ? { reasonCode: spec.reasonCode } : {}),
      },
      async (client) => {
        await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
          `retail-staff:${input.actorId}:${keyHash}`,
        ])
        const previous = await client.query<{
          request_fingerprint: string
          entity_type: IdempotencyEntity
          entity_id: string
        }>(
          'select request_fingerprint, entity_type, entity_id from retail.staff_idempotency ' +
            'where staff_id = $1 and key_hash = $2',
          [input.actorId, keyHash],
        )
        const row = previous.rows[0]
        if (row) {
          if (row.request_fingerprint !== fingerprint || row.entity_type !== spec.entityType) {
            throw new HttpError(
              409,
              'IDEMPOTENCY_KEY_REUSED',
              'Khóa yêu cầu đã được dùng cho thay đổi khác. Hãy thử lại.',
            )
          }
          return { entityId: row.entity_id, replay: true }
        }
        const entityId = await command(client)
        await client.query(
          'insert into retail.staff_idempotency ' +
            '(staff_id, key_hash, request_fingerprint, entity_type, entity_id, action) ' +
            'values ($1, $2, $3, $4, $5, $6)',
          [input.actorId, keyHash, fingerprint, spec.entityType, entityId, spec.action],
        )
        return { entityId, replay: false }
      },
    )
  } catch (error) {
    throw mapRetailMutationError(error)
  }
}

function mapRetailMutationError(error: unknown): unknown {
  if (error instanceof HttpError) return error
  const code = (error as { code?: unknown })?.code
  const constraint = String((error as { constraint?: unknown })?.constraint ?? '')
  if (code === '23505') {
    if (constraint.includes('slug'))
      return new HttpError(409, 'RETAIL_SLUG_TAKEN', 'Slug sản phẩm này đã được sử dụng.')
    if (constraint.includes('sku'))
      return new HttpError(409, 'RETAIL_SKU_TAKEN', 'Mã SKU này đã được sử dụng.')
    return new HttpError(409, 'RETAIL_CONFLICT', 'Dữ liệu đã thay đổi. Hãy tải lại và thử lại.')
  }
  if (code === '23514' || code === '22P02' || code === '22003' || code === '22007') {
    return new HttpError(400, 'REQUEST_INVALID', 'Giá trị gửi lên không hợp lệ.')
  }
  if (code === 'RT403')
    return new HttpError(403, 'STAFF_FORBIDDEN', 'Tài khoản không có quyền thực hiện thao tác này.')
  if (code === 'RT404')
    return new HttpError(404, 'INVENTORY_NOT_FOUND', 'Không tìm thấy bản ghi tồn kho.')
  if (code === 'RT409')
    return new HttpError(
      409,
      'RETAIL_STATE_CONFLICT',
      'Dữ liệu đã thay đổi hoặc trạng thái không cho phép thao tác này.',
    )
  if (code === 'RT422')
    return new HttpError(409, 'STOCK_WOULD_GO_NEGATIVE', 'Tồn kho khả dụng không thể nhỏ hơn 0.')
  if (code === 'P0001') {
    return new HttpError(
      409,
      'RETAIL_RULE_VIOLATION',
      'Trạng thái hiện tại của bản ghi không cho phép thay đổi này.',
    )
  }
  return error
}

const conflict = (message = 'Bản ghi đã thay đổi. Hãy tải lại trước khi lưu.') =>
  new HttpError(409, 'RETAIL_VERSION_CONFLICT', message)
const notFound = (what: 'product' | 'variant') =>
  what === 'product'
    ? new HttpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.')
    : new HttpError(404, 'VARIANT_NOT_FOUND', 'Không tìm thấy biến thể.')

async function lockProduct(
  client: PoolClient,
  productId: string,
): Promise<{ status: AdminRetailCatalogStatus; updatedAt: string }> {
  const result = await client.query<{ status: AdminRetailCatalogStatus; updatedAt: string }>(
    `select status, ${iso('updated_at')} as "updatedAt" from retail.products where id = $1 for update`,
    [productId],
  )
  const row = result.rows[0]
  if (!row) throw notFound('product')
  return row
}

function requireProductPermission(
  permission: RetailStaffPermission,
  status: AdminRetailCatalogStatus,
): void {
  const required = status === 'published' ? 'retail.products.publish' : 'retail.products.edit'
  if (permission !== required) {
    throw conflict('Trạng thái sản phẩm vừa thay đổi. Hãy tải lại và thử lại.')
  }
}

async function hasActiveReservations(
  client: PoolClient,
  filter: { productId?: string; variantId?: string },
): Promise<boolean> {
  const result = await client.query<{ reserved: boolean }>(
    `select exists (
       select 1 from retail.product_variants variant
       left join retail.inventory stock on stock.variant_id = variant.id
       where ($1::uuid is null or variant.product_id = $1) and ($2::uuid is null or variant.id = $2)
         and (coalesce(stock.reserved_quantity, 0) > 0 or exists (
           select 1 from retail.order_lines line
           join retail.orders retail_order on retail_order.id = line.order_id
           where line.variant_id = variant.id and retail_order.status = 'awaiting_payment'))
     ) as reserved`,
    [filter.productId ?? null, filter.variantId ?? null],
  )
  return Boolean(result.rows[0]?.reserved)
}

async function mustReadProduct(pool: Pool, id: string): Promise<AdminRetailCatalogProductDetail> {
  const product = await readCatalogProduct(pool, { id })
  if (!product) throw notFound('product')
  return product
}

async function mustReadVariant(pool: Pool, id: string): Promise<AdminRetailCatalogVariant> {
  const variant = await readCatalogVariant(pool, id)
  if (!variant) throw notFound('variant')
  return variant
}

export async function createCatalogProduct(
  pool: Pool,
  input: StaffCommandInput & { product: AdminRetailProductCreate },
) {
  const { entityId, replay } = await runStaffCommand(
    pool,
    input,
    { entityType: 'product', action: 'product_created', payload: input.product },
    async (client) => {
      const product = input.product
      const inserted = await client.query<{ id: string }>(
        `insert into retail.products (slug, title, description, category, source_owner, source_reference)
         values ($1, $2, $3, $4, $5, $6) returning id`,
        [
          product.slug,
          product.title,
          product.description,
          product.category,
          product.sourceOwner ?? DEFAULT_SOURCE_OWNER,
          product.sourceReference ?? `admin-console:${input.requestId}`,
        ],
      )
      return inserted.rows[0]!.id
    },
  )
  return { data: await mustReadProduct(pool, entityId), replay }
}

export async function updateCatalogProduct(
  pool: Pool,
  input: StaffCommandInput & { productId: string; update: AdminRetailProductUpdate },
) {
  const { entityId, replay } = await runStaffCommand(
    pool,
    input,
    {
      entityType: 'product',
      action: 'product_updated',
      payload: { id: input.productId, ...input.update },
    },
    async (client) => {
      const current = await lockProduct(client, input.productId)
      requireProductPermission(input.permission, current.status)
      if (current.status === 'archived') throw conflict('Sản phẩm đã lưu trữ không thể chỉnh sửa.')
      if (current.updatedAt !== input.update.expectedUpdatedAt) throw conflict()
      const { expectedUpdatedAt: _ignored, ...fields } = input.update
      if (
        current.status === 'published' &&
        (fields.slug !== undefined ||
          fields.sourceOwner !== undefined ||
          fields.sourceReference !== undefined)
      ) {
        throw new HttpError(
          409,
          'PUBLISHED_FIELDS_LOCKED',
          'Sản phẩm đã xuất bản chỉ cho phép sửa tên, mô tả và danh mục.',
        )
      }
      const columns: Record<keyof typeof fields, string> = {
        slug: 'slug',
        title: 'title',
        description: 'description',
        category: 'category',
        sourceOwner: 'source_owner',
        sourceReference: 'source_reference',
      }
      const sets: string[] = []
      const values: unknown[] = [input.productId]
      for (const [key, column] of Object.entries(columns) as Array<[keyof typeof fields, string]>) {
        if (fields[key] === undefined) continue
        values.push(fields[key])
        sets.push(`${column} = $${values.length}`)
      }
      if (!sets.length) return input.productId
      await client.query(
        `update retail.products set ${sets.join(', ')}, updated_at = clock_timestamp() where id = $1`,
        values,
      )
      return input.productId
    },
  )
  return { data: await mustReadProduct(pool, entityId), replay }
}

export async function commandCatalogProduct(
  pool: Pool,
  input: StaffCommandInput & { productId: string; command: AdminRetailProductCommand },
) {
  const { entityId, replay } = await runStaffCommand(
    pool,
    input,
    {
      entityType: 'product',
      action: input.command.action === 'publish' ? 'product_published' : 'product_archived',
      payload: { id: input.productId, ...input.command },
    },
    async (client) => {
      const current = await lockProduct(client, input.productId)
      if (current.updatedAt !== input.command.expectedUpdatedAt) throw conflict()
      if (input.command.action === 'publish') {
        if (current.status !== 'draft') throw conflict('Chỉ sản phẩm nháp mới có thể xuất bản.')
        const ready = await client.query<{ priced: number; missingStock: number }>(
          `select count(*) filter (where exists (
               select 1 from retail.product_prices price
               where price.variant_id = variant.id and price.status = 'draft'))::int as priced,
             count(*) filter (where not exists (
               select 1 from retail.inventory stock where stock.variant_id = variant.id))::int as "missingStock"
           from retail.product_variants variant
           where variant.product_id = $1 and variant.status = 'active'`,
          [input.productId],
        )
        if (!ready.rows[0]?.priced) {
          throw new HttpError(
            409,
            'PRODUCT_NOT_READY',
            'Cần ít nhất một biến thể đang hoạt động có giá trước khi xuất bản.',
          )
        }
        await client.query(
          `insert into retail.inventory (variant_id, source_owner, source_reference)
           select variant.id, $2, $3 from retail.product_variants variant
           where variant.product_id = $1 and not exists (
             select 1 from retail.inventory stock where stock.variant_id = variant.id)`,
          [input.productId, DEFAULT_SOURCE_OWNER, `admin-console:${input.requestId}`],
        )
        await client.query(
          `update retail.products set status = 'published', updated_at = clock_timestamp() where id = $1`,
          [input.productId],
        )
        await client.query(
          `update retail.product_prices price set status = 'archived'
           from retail.product_variants variant
           where variant.id = price.variant_id and variant.product_id = $1
             and variant.status = 'archived' and price.status = 'draft'`,
          [input.productId],
        )
        await client.query(
          `update retail.product_prices price
             set status = 'published', valid_from = greatest(price.valid_from, clock_timestamp())
           from retail.product_variants variant
           where variant.id = price.variant_id and variant.product_id = $1
             and variant.status = 'active' and price.status = 'draft'`,
          [input.productId],
        )
      } else {
        if (current.status === 'archived') throw conflict('Sản phẩm đã được lưu trữ.')
        if (await hasActiveReservations(client, { productId: input.productId })) {
          throw new HttpError(
            409,
            'PRODUCT_HAS_RESERVATIONS',
            'Sản phẩm đang có hàng được giữ chỗ hoặc đơn chờ thanh toán; chưa thể lưu trữ.',
          )
        }
        await client.query(
          `update retail.products set status = 'archived', updated_at = clock_timestamp() where id = $1`,
          [input.productId],
        )
      }
      return input.productId
    },
  )
  return { data: await mustReadProduct(pool, entityId), replay }
}

export async function deleteCatalogDraft(
  pool: Pool,
  input: StaffCommandInput & { productId: string; expectedUpdatedAt: string },
) {
  const { entityId, replay } = await runStaffCommand(
    pool,
    input,
    {
      entityType: 'product',
      action: 'product_deleted',
      payload: { id: input.productId, expectedUpdatedAt: input.expectedUpdatedAt },
    },
    async (client) => {
      const deleted = await client.query<{ deleted: boolean }>(
        'select retail.delete_staff_draft_product($1, $2::timestamptz) as deleted',
        [input.productId, input.expectedUpdatedAt],
      )
      if (!deleted.rows[0]?.deleted) throw notFound('product')
      return input.productId
    },
  )
  return { data: { id: entityId, deleted: true as const }, replay }
}

export async function createCatalogVariant(
  pool: Pool,
  input: StaffCommandInput & { productId: string; variant: AdminRetailVariantCreate },
) {
  const { entityId, replay } = await runStaffCommand(
    pool,
    input,
    {
      entityType: 'variant',
      action: 'variant_created',
      payload: { productId: input.productId, ...input.variant },
    },
    async (client) => {
      const product = await lockProduct(client, input.productId)
      if (product.status === 'archived')
        throw conflict('Không thể thêm biến thể vào sản phẩm đã lưu trữ.')
      const inserted = await client.query<{ id: string }>(
        'insert into retail.product_variants (product_id, sku, label) values ($1, $2, $3) returning id',
        [input.productId, input.variant.sku, input.variant.label],
      )
      const id = inserted.rows[0]!.id
      await client.query(
        'insert into retail.inventory (variant_id, source_owner, source_reference) values ($1, $2, $3)',
        [id, DEFAULT_SOURCE_OWNER, `admin-console:${input.requestId}`],
      )
      return id
    },
  )
  return { data: await mustReadVariant(pool, entityId), replay }
}

async function lockVariant(client: PoolClient, variantId: string) {
  const result = await client.query<{
    productId: string
    sku: string
    status: 'active' | 'archived'
    productStatus: AdminRetailCatalogStatus
  }>(
    `select variant.product_id as "productId", variant.sku, variant.status,
       product.status as "productStatus"
     from retail.product_variants variant
     join retail.products product on product.id = variant.product_id
     where variant.id = $1 for update of variant, product`,
    [variantId],
  )
  const row = result.rows[0]
  if (!row) throw notFound('variant')
  return row
}

export async function updateCatalogVariant(
  pool: Pool,
  input: StaffCommandInput & { variantId: string; update: AdminRetailVariantUpdate },
) {
  const { entityId, replay } = await runStaffCommand(
    pool,
    input,
    {
      entityType: 'variant',
      action: 'variant_updated',
      payload: { id: input.variantId, ...input.update },
    },
    async (client) => {
      const variant = await lockVariant(client, input.variantId)
      requireProductPermission(input.permission, variant.productStatus)
      if (variant.status === 'archived' || variant.productStatus === 'archived') {
        throw conflict('Biến thể đã lưu trữ không thể chỉnh sửa.')
      }
      if (
        variant.productStatus !== 'draft' &&
        input.update.sku !== undefined &&
        input.update.sku !== variant.sku
      ) {
        throw new HttpError(
          409,
          'PUBLISHED_SKU_LOCKED',
          'Không thể đổi SKU của sản phẩm đã xuất bản. Hãy thêm biến thể mới.',
        )
      }
      await client.query(
        `update retail.product_variants set sku = coalesce($2, sku), label = coalesce($3, label)
         where id = $1`,
        [input.variantId, input.update.sku ?? null, input.update.label ?? null],
      )
      return input.variantId
    },
  )
  return { data: await mustReadVariant(pool, entityId), replay }
}

export async function archiveCatalogVariant(
  pool: Pool,
  input: StaffCommandInput & { variantId: string },
) {
  const { entityId, replay } = await runStaffCommand(
    pool,
    input,
    { entityType: 'variant', action: 'variant_archived', payload: { id: input.variantId } },
    async (client) => {
      const variant = await lockVariant(client, input.variantId)
      requireProductPermission(input.permission, variant.productStatus)
      if (variant.status === 'archived') return input.variantId
      if (await hasActiveReservations(client, { variantId: input.variantId })) {
        throw new HttpError(
          409,
          'VARIANT_HAS_RESERVATIONS',
          'Biến thể đang có hàng được giữ chỗ hoặc đơn chờ thanh toán; chưa thể lưu trữ.',
        )
      }
      if (variant.productStatus === 'published') {
        const others = await client.query<{ count: number }>(
          `select count(*)::int as count from retail.product_variants
           where product_id = $1 and status = 'active' and id <> $2`,
          [variant.productId, input.variantId],
        )
        if (!others.rows[0]?.count) {
          throw new HttpError(
            409,
            'LAST_ACTIVE_VARIANT',
            'Đây là biến thể cuối cùng đang bán. Hãy lưu trữ cả sản phẩm.',
          )
        }
      }
      await client.query(
        "update retail.product_prices set status = 'archived' where variant_id = $1 and status = 'draft'",
        [input.variantId],
      )
      await client.query("update retail.product_variants set status = 'archived' where id = $1", [
        input.variantId,
      ])
      return input.variantId
    },
  )
  return { data: await mustReadVariant(pool, entityId), replay }
}

export async function createPriceVersion(
  pool: Pool,
  input: StaffCommandInput & { variantId: string; price: AdminRetailPriceCreate },
) {
  const amount = String(input.price.amount)
  if (BigInt(amount) <= 0n) throw new HttpError(400, 'REQUEST_INVALID', 'Giá phải lớn hơn 0.')
  if (input.price.validFrom) {
    const from = Date.parse(input.price.validFrom)
    if (from > Date.now() + 366 * 86_400_000) {
      throw new HttpError(400, 'REQUEST_INVALID', 'Ngày hiệu lực không được quá 1 năm tới.')
    }
  }
  const { entityId, replay } = await runStaffCommand(
    pool,
    input,
    {
      entityType: 'price',
      action: 'price_created',
      payload: { id: input.variantId, ...input.price, amount },
    },
    async (client) => {
      await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
        'retail.price:' + input.variantId,
      ])
      const variant = await lockVariant(client, input.variantId)
      requireProductPermission(input.permission, variant.productStatus)
      if (variant.status === 'archived' || variant.productStatus === 'archived') {
        throw conflict('Không thể đặt giá cho biến thể hoặc sản phẩm đã lưu trữ.')
      }
      const next = await client.query<{ version: number }>(
        'select coalesce(max(version), 0)::int + 1 as version from retail.product_prices where variant_id = $1',
        [input.variantId],
      )
      const version = next.rows[0]!.version
      const source = [DEFAULT_SOURCE_OWNER, `admin-console:${input.requestId}`] as const

      if (variant.productStatus === 'draft') {
        await client.query(
          "update retail.product_prices set status = 'archived' where variant_id = $1 and status = 'draft'",
          [input.variantId],
        )
        const inserted = await client.query<{ id: string }>(
          `insert into retail.product_prices
             (variant_id, version, currency, amount, valid_from, source_owner, source_reference, status)
           values ($1, $2, $3, $4::bigint, coalesce($5::timestamptz, clock_timestamp()), $6, $7, 'draft')
           returning id`,
          [
            input.variantId,
            version,
            input.price.currency,
            amount,
            input.price.validFrom ?? null,
            ...source,
          ],
        )
        return inserted.rows[0]!.id
      }

      const effective = await client.query<{ validFrom: string }>(
        `select ${iso('greatest(coalesce($1::timestamptz, clock_timestamp()), clock_timestamp())')} as "validFrom"`,
        [input.price.validFrom ?? null],
      )
      const validFrom = effective.rows[0]!.validFrom
      const open = await client.query<{ id: string; startsBefore: boolean }>(
        `select id, valid_from < $2::timestamptz as "startsBefore" from retail.product_prices
         where variant_id = $1 and status = 'published' and valid_until is null`,
        [input.variantId, validFrom],
      )
      const openPrice = open.rows[0]
      if (openPrice && !openPrice.startsBefore) {
        throw new HttpError(
          409,
          'PRICE_SCHEDULE_CONFLICT',
          'Đã có giá được lên lịch bắt đầu muộn hơn. Hãy chọn thời điểm hiệu lực sau giá đó.',
        )
      }
      if (openPrice) {
        await client.query(
          'update retail.product_prices set valid_until = $2::timestamptz where id = $1',
          [openPrice.id, validFrom],
        )
      }
      const inserted = await client.query<{ id: string }>(
        `insert into retail.product_prices
           (variant_id, version, currency, amount, valid_from, source_owner, source_reference, status)
         values ($1, $2, $3, $4::bigint, $5::timestamptz, $6, $7, 'published')
         returning id`,
        [input.variantId, version, input.price.currency, amount, validFrom, ...source],
      )
      return inserted.rows[0]!.id
    },
  )
  const price = await pool.query<AdminRetailPriceVersion>(
    `select ${priceColumns('price')} from retail.product_prices price where price.id = $1`,
    [entityId],
  )
  return { data: price.rows[0]!, replay }
}

export async function adjustInventory(
  pool: Pool,
  input: StaffCommandInput & { variantId: string; adjustment: AdminRetailStockAdjustment },
): Promise<{ data: AdminRetailStockAdjustmentResult; replay: boolean }> {
  const keyHash = sha256(input.idempotencyKey)
  const { entityId, replay } = await runStaffCommand(
    pool,
    input,
    {
      entityType: 'inventory_movement',
      action: 'stock_adjusted',
      payload: { id: input.variantId, ...input.adjustment },
      reasonCode: input.adjustment.reasonCode,
    },
    async (client) => {
      const exists = await client.query('select 1 from retail.product_variants where id = $1', [
        input.variantId,
      ])
      if (!exists.rowCount) throw notFound('variant')
      const movement = await client.query<{ id: string }>(
        'select retail.apply_staff_inventory_adjustment($1, $2, $3, $4, $5, $6) as id',
        [
          input.variantId,
          input.adjustment.delta,
          input.adjustment.reasonCode,
          input.adjustment.note ?? null,
          input.adjustment.expectedAvailable ?? null,
          keyHash,
        ],
      )
      return movement.rows[0]!.id
    },
  )
  const [movement, inventory] = await Promise.all([
    pool.query<AdminRetailInventoryMovement>(
      `select ${movementColumns} from retail.inventory_movements movement where movement.id = $1`,
      [entityId],
    ),
    pool.query<AdminRetailStockAdjustmentResult['inventory']>(
      `select available_quantity as "availableQuantity", reserved_quantity as "reservedQuantity",
         sold_quantity as "soldQuantity", ${iso('updated_at')} as "updatedAt"
       from retail.inventory where variant_id = $1`,
      [input.variantId],
    ),
  ])
  const snapshot = inventory.rows[0]!
  return {
    data: {
      movement: movement.rows[0]!,
      inventory: snapshot,
      stockLevel: stockLevel(snapshot.availableQuantity),
    },
    replay,
  }
}

/* ------------------------------------------------------------------ images */

/** Mirrors the first active image (and its rights) to the product's storefront image. */
async function syncPrimaryImage(client: PoolClient, productId: string): Promise<void> {
  await client.query(
    `with primary_image as (
       select image.storage_path, image.rights_owner, image.rights_reference
       from retail.product_images image
       where image.product_id = $1 and image.status = 'active'
       order by image.position, image.created_at, image.id limit 1
     ), target as (
       select (select storage_path from primary_image) as storage_path,
         (select rights_owner from primary_image) as rights_owner,
         (select rights_reference from primary_image) as rights_reference
     )
     update retail.products product set
       image_path = target.storage_path,
       rights_owner = target.rights_owner,
       rights_reference = target.rights_reference,
       updated_at = clock_timestamp()
     from target
     where product.id = $1 and (
       product.image_path is distinct from target.storage_path or
       product.rights_owner is distinct from target.rights_owner or
       product.rights_reference is distinct from target.rights_reference)`,
    [productId],
  )
}

async function renumberImages(
  client: PoolClient,
  productId: string,
  moved?: { id: string; position: number },
): Promise<void> {
  const images = await client.query<{ id: string; position: number }>(
    `select id, position from retail.product_images
     where product_id = $1 and status = 'active'
     order by position, created_at, id for update`,
    [productId],
  )
  const ordered = images.rows.filter((image) => image.id !== moved?.id)
  const target = moved ? images.rows.find((image) => image.id === moved.id) : undefined
  if (moved && target) ordered.splice(Math.min(moved.position, ordered.length), 0, target)
  for (const [index, image] of ordered.entries()) {
    if (image.position === index) continue
    await client.query(
      'update retail.product_images set position = $2, updated_at = clock_timestamp() where id = $1',
      [image.id, index],
    )
  }
}

async function mustReadImage(pool: Pool, productId: string, imageId: string) {
  const image = (await readProductImages(pool, productId)).find((row) => row.id === imageId)
  if (!image) throw new HttpError(404, 'IMAGE_NOT_FOUND', 'Không tìm thấy hình ảnh.')
  return image
}

export async function addProductImage(
  pool: Pool,
  input: StaffCommandInput & {
    productId: string
    imageId: string
    storagePath: string
    contentType: AdminRetailProductImage['contentType']
    bytes: Buffer
    metadata: AdminRetailImageUploadMetadata
    store: (path: string, bytes: Buffer) => Promise<void>
  },
) {
  const hash = sha256Buffer(input.bytes)
  const { entityId, replay } = await runStaffCommand(
    pool,
    input,
    {
      entityType: 'image',
      action: 'image_added',
      payload: { productId: input.productId, hash, ...input.metadata },
    },
    async (client) => {
      const product = await lockProduct(client, input.productId)
      requireProductPermission(input.permission, product.status)
      if (product.status === 'archived')
        throw conflict('Không thể thêm ảnh cho sản phẩm đã lưu trữ.')
      const count = await client.query<{ count: number; next: number }>(
        `select count(*)::int as count, coalesce(max(position) + 1, 0)::int as next
         from retail.product_images where product_id = $1 and status = 'active'`,
        [input.productId],
      )
      if ((count.rows[0]?.count ?? 0) >= 20) {
        throw new HttpError(409, 'IMAGE_LIMIT_REACHED', 'Mỗi sản phẩm có tối đa 20 hình ảnh.')
      }
      await input.store(input.storagePath, input.bytes)
      await client.query(
        `insert into retail.product_images
           (id, product_id, storage_path, content_type, byte_size, sha256, alt_text, position,
            rights_owner, rights_reference)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          input.imageId,
          input.productId,
          input.storagePath,
          input.contentType,
          input.bytes.byteLength,
          hash,
          input.metadata.altText,
          Math.min(count.rows[0]?.next ?? 0, 999),
          input.metadata.rightsOwner,
          input.metadata.rightsReference,
        ],
      )
      await syncPrimaryImage(client, input.productId)
      return input.imageId
    },
  )
  return { data: await mustReadImage(pool, input.productId, entityId), replay }
}

export async function updateProductImage(
  pool: Pool,
  input: StaffCommandInput & { productId: string; imageId: string; update: AdminRetailImageUpdate },
) {
  const { entityId, replay } = await runStaffCommand(
    pool,
    input,
    {
      entityType: 'image',
      action: 'image_updated',
      payload: { productId: input.productId, imageId: input.imageId, ...input.update },
    },
    async (client) => {
      const product = await lockProduct(client, input.productId)
      requireProductPermission(input.permission, product.status)
      if (product.status === 'archived')
        throw conflict('Ảnh của sản phẩm đã lưu trữ không thể chỉnh sửa.')
      const updated = await client.query(
        `update retail.product_images set
           alt_text = coalesce($3, alt_text),
           rights_owner = coalesce($4, rights_owner),
           rights_reference = coalesce($5, rights_reference),
           updated_at = clock_timestamp()
         where id = $1 and product_id = $2 and status = 'active'`,
        [
          input.imageId,
          input.productId,
          input.update.altText ?? null,
          input.update.rightsOwner ?? null,
          input.update.rightsReference ?? null,
        ],
      )
      if (!updated.rowCount) throw new HttpError(404, 'IMAGE_NOT_FOUND', 'Không tìm thấy hình ảnh.')
      if (input.update.position !== undefined) {
        await renumberImages(client, input.productId, {
          id: input.imageId,
          position: input.update.position,
        })
      }
      await syncPrimaryImage(client, input.productId)
      return input.imageId
    },
  )
  return { data: await mustReadImage(pool, input.productId, entityId), replay }
}

export async function removeProductImage(
  pool: Pool,
  input: StaffCommandInput & { productId: string; imageId: string },
) {
  const { entityId, replay } = await runStaffCommand(
    pool,
    input,
    {
      entityType: 'image',
      action: 'image_removed',
      payload: { productId: input.productId, imageId: input.imageId },
    },
    async (client) => {
      const product = await lockProduct(client, input.productId)
      requireProductPermission(input.permission, product.status)
      if (product.status === 'archived') throw conflict('Ảnh của sản phẩm đã lưu trữ không thể gỡ.')
      const removed = await client.query(
        `update retail.product_images
           set status = 'removed', removed_at = clock_timestamp(), updated_at = clock_timestamp()
         where id = $1 and product_id = $2 and status = 'active'`,
        [input.imageId, input.productId],
      )
      if (!removed.rowCount) throw new HttpError(404, 'IMAGE_NOT_FOUND', 'Không tìm thấy hình ảnh.')
      await renumberImages(client, input.productId)
      await syncPrimaryImage(client, input.productId)
      return input.imageId
    },
  )
  return { data: { id: entityId, removed: true as const }, replay }
}

function sha256Buffer(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex')
}
