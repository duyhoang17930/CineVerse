import { createHash } from 'node:crypto'
import type { Pool, PoolClient } from '@cineverse/database'
import { HttpError } from '@cineverse/http'

interface CartRow {
  id: string
  owner_id: string
}

interface CartLineRow {
  variant_id: string
  sku: string
  product_slug: string
  product_title: string
  variant_label: string
  quantity: number
  price_id: string | null
  price_version: number | null
  unit_amount: string | null
  currency: string | null
  available_quantity: number | null
  product_status?: string
  variant_status?: string
}

interface SellableRow extends CartLineRow {
  price_id: string
  price_version: number
  unit_amount: string
  currency: string
  available_quantity: number
}

interface OrderRow {
  id: string
  owner_id: string
  status:
    | 'awaiting_payment'
    | 'cancelled'
    | 'expired'
    | 'paid'
    | 'fulfilled'
    | 'refund_pending'
    | 'refunded'
    | 'reconciliation'
  total_amount: string
  currency: string
  expires_at: Date
  created_at: Date
}

interface OrderLineRow {
  sku: string
  product_slug: string
  product_title: string
  variant_label: string
  quantity: number
  unit_amount: string
  total_amount: string
  currency: string
}

export interface RetailProduct {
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
}

export interface RetailOrder {
  id: string
  status: OrderRow['status']
  totalAmount: number
  currency: string
  expiresAt: string
  createdAt: string
  lines: Array<{
    sku: string
    productSlug: string
    productTitle: string
    variantLabel: string
    quantity: number
    unitAmount: number
    totalAmount: number
    currency: string
  }>
}

export async function listRetailProducts(
  pool: Pool,
  options: { search?: string; cursor?: string; limit: number },
): Promise<RetailProduct[]> {
  const products = await pool.query<{
    id: string
    slug: string
    title: string
    description: string
    category: string
    image_path: string | null
    image_url: string | null
  }>(
    'select product.id, product.slug, product.title, product.description, product.category, ' +
      'case when product.image_path is not null and product.rights_owner is not null and ' +
      'product.rights_reference is not null and (product.rights_expires_at is null or ' +
      'product.rights_expires_at > clock_timestamp()) then product.image_path else null end as image_path, ' +
      'primary_image.cloudinary_url as image_url ' +
      'from retail.products product ' +
      'left join retail.product_images primary_image on primary_image.storage_path = product.image_path ' +
      "and primary_image.status = 'active' " +
      "where product.status = 'published' " +
      'and ($1::text is null or product.slug > $1) ' +
      'and ($2::text is null or product.title ilike $2 or product.description ilike $2) ' +
      'and exists (select 1 from retail.product_variants variant ' +
      'join retail.inventory inventory on inventory.variant_id = variant.id ' +
      "join retail.product_prices price on price.variant_id = variant.id and price.status = 'published' " +
      'and price.valid_from <= clock_timestamp() and (price.valid_until is null or price.valid_until > clock_timestamp()) ' +
      "where variant.product_id = product.id and variant.status = 'active') " +
      'order by product.slug limit $3',
    [
      options.cursor ?? null,
      options.search ? '%' + escapeLike(options.search) + '%' : null,
      options.limit,
    ],
  )
  const items = await Promise.all(
    products.rows.map(async (product) => ({
      ...product,
      variants: await readProductVariants(pool, product.id),
    })),
  )
  return items.map(toProduct)
}

export async function readRetailProduct(pool: Pool, slug: string): Promise<RetailProduct | null> {
  const result = await pool.query<{
    id: string
    slug: string
    title: string
    description: string
    category: string
    image_path: string | null
    image_url: string | null
  }>(
    'select id, slug, title, description, category, ' +
      'case when image_path is not null and rights_owner is not null and rights_reference is not null ' +
      'and (rights_expires_at is null or rights_expires_at > clock_timestamp()) then image_path else null end as image_path, ' +
      '(select primary_image.cloudinary_url from retail.product_images primary_image ' +
      "where primary_image.storage_path = product.image_path and primary_image.status = 'active') as image_url " +
      "from retail.products product where slug = $1 and status = 'published' " +
      'and exists (select 1 from retail.product_variants variant ' +
      'join retail.inventory inventory on inventory.variant_id = variant.id ' +
      "join retail.product_prices price on price.variant_id = variant.id and price.status = 'published' " +
      'and price.valid_from <= clock_timestamp() and (price.valid_until is null or price.valid_until > clock_timestamp()) ' +
      "where variant.product_id = product.id and variant.status = 'active')",
    [slug],
  )
  const product = result.rows[0]
  if (!product) return null
  return toProduct({ ...product, variants: await readProductVariants(pool, product.id) })
}

export async function readRetailCart(pool: Pool, ownerId: string) {
  const cart = await ensureCart(pool, ownerId)
  const items = await pool.query<CartLineRow>(
    'select item.variant_id, variant.sku, product.slug as product_slug, product.title as product_title, ' +
      'variant.label as variant_label, item.quantity, price.id as price_id, price.version as price_version, ' +
      'price.amount::text as unit_amount, price.currency::text as currency, inventory.available_quantity, ' +
      'product.status as product_status, variant.status as variant_status ' +
      'from retail.cart_items item join retail.product_variants variant on variant.id = item.variant_id ' +
      'join retail.products product on product.id = variant.product_id ' +
      'left join lateral (select id, version, amount, currency from retail.product_prices current_price ' +
      "where current_price.variant_id = variant.id and current_price.status = 'published' " +
      'and current_price.valid_from <= clock_timestamp() and ' +
      '(current_price.valid_until is null or current_price.valid_until > clock_timestamp()) limit 1) price on true ' +
      'left join retail.inventory inventory on inventory.variant_id = variant.id ' +
      'where item.cart_id = $1 order by variant.sku',
    [cart.id],
  )
  return {
    id: cart.id,
    items: items.rows.map((item) => ({
      variantId: item.variant_id,
      sku: item.sku,
      productSlug: item.product_slug,
      productTitle: item.product_title,
      variantLabel: item.variant_label,
      quantity: item.quantity,
      unitAmount: item.unit_amount === null ? null : safeAmount(item.unit_amount),
      currency: item.currency?.trim() ?? null,
      availableQuantity: item.available_quantity ?? 0,
      priceVersion: item.price_version,
      available:
        item.price_id !== null &&
        item.product_status === 'published' &&
        item.variant_status === 'active' &&
        (item.available_quantity ?? 0) >= item.quantity,
    })),
  }
}

export async function setRetailCartItem(
  pool: Pool,
  ownerId: string,
  variantId: string,
  quantity: number,
): Promise<ReturnType<typeof readRetailCart> extends Promise<infer T> ? T : never> {
  return inTransaction(pool, async (client) => {
    const cart = await ensureCart(client, ownerId, true)
    await lockSellableVariant(client, variantId, quantity)
    const existing = await client.query<{ variant_id: string }>(
      'select variant_id from retail.cart_items where cart_id = $1 and variant_id = $2 for update',
      [cart.id, variantId],
    )
    if (!existing.rowCount) {
      const count = await client.query<{ item_count: number }>(
        'select count(*)::integer as item_count from retail.cart_items where cart_id = $1',
        [cart.id],
      )
      if ((count.rows[0]?.item_count ?? 0) >= 20) {
        throw new HttpError(409, 'CART_LIMIT_REACHED', 'The cart has reached its item limit.')
      }
    }
    await client.query(
      'insert into retail.cart_items (cart_id, variant_id, quantity) values ($1, $2, $3) ' +
        'on conflict (cart_id, variant_id) do update set quantity = excluded.quantity, updated_at = now()',
      [cart.id, variantId, quantity],
    )
    await client.query('update retail.carts set updated_at = now() where id = $1', [cart.id])
    return readCartWithClient(client, cart.id)
  })
}

export async function removeRetailCartItem(
  pool: Pool,
  ownerId: string,
  variantId: string,
): Promise<ReturnType<typeof readRetailCart> extends Promise<infer T> ? T : never> {
  return inTransaction(pool, async (client) => {
    const cart = await ensureCart(client, ownerId, true)
    await client.query('delete from retail.cart_items where cart_id = $1 and variant_id = $2', [
      cart.id,
      variantId,
    ])
    await client.query('update retail.carts set updated_at = now() where id = $1', [cart.id])
    return readCartWithClient(client, cart.id)
  })
}

export async function createRetailOrder(
  pool: Pool,
  ownerId: string,
  idempotencyKey: string,
  ttlSeconds: number,
): Promise<{ order: RetailOrder; replay: boolean }> {
  const keyHash = createHash('sha256').update(idempotencyKey).digest('hex')
  const fingerprint = createHash('sha256')
    .update('retail-order:' + ownerId)
    .digest('hex')
  return inTransaction(pool, async (client) => {
    await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [
      ownerId + ':' + keyHash,
    ])
    const existing = await client.query<OrderRow & { request_fingerprint: string }>(
      'select * from retail.orders where owner_id = $1 and idempotency_key_hash = $2',
      [ownerId, keyHash],
    )
    if (existing.rows[0]) {
      if (existing.rows[0].request_fingerprint !== fingerprint) {
        throw new HttpError(409, 'IDEMPOTENCY_CONFLICT', 'This key was used for a different order.')
      }
      return {
        order: await readOrderWithClient(client, existing.rows[0].id, ownerId),
        replay: true,
      }
    }

    const cart = await ensureCart(client, ownerId, true)
    const cartItemCount = await countCartItems(client, cart.id)
    if (!cartItemCount)
      throw new HttpError(409, 'CART_EMPTY', 'Add an available product before checkout.')
    const selected = await client.query<SellableRow>(
      'select variant.id as variant_id, variant.sku, product.slug as product_slug, product.title as product_title, ' +
        'variant.label as variant_label, item.quantity, price.id as price_id, price.version as price_version, ' +
        'price.amount::text as unit_amount, price.currency::text as currency, inventory.available_quantity ' +
        'from retail.cart_items item join retail.product_variants variant on variant.id = item.variant_id ' +
        'join retail.products product on product.id = variant.product_id ' +
        "join retail.product_prices price on price.variant_id = variant.id and price.status = 'published' " +
        'and price.valid_from <= clock_timestamp() and (price.valid_until is null or price.valid_until > clock_timestamp()) ' +
        'join retail.inventory inventory on inventory.variant_id = variant.id ' +
        "where item.cart_id = $1 and variant.status = 'active' and product.status = 'published' " +
        'order by variant.sku for update of inventory',
      [cart.id],
    )
    if (selected.rowCount !== cartItemCount) {
      throw new HttpError(
        409,
        'CART_UNAVAILABLE',
        'One or more cart items are no longer available.',
      )
    }
    const currencies = new Set(selected.rows.map((row) => row.currency.trim()))
    if (currencies.size !== 1) {
      throw new HttpError(409, 'CURRENCY_MISMATCH', 'Cart items must use the same currency.')
    }
    let total = 0n
    for (const item of selected.rows) {
      if (item.available_quantity < item.quantity) {
        throw new HttpError(409, 'OUT_OF_STOCK', 'One or more cart items are no longer available.')
      }
      total += BigInt(item.unit_amount) * BigInt(item.quantity)
    }
    if (total <= 0n || !Number.isSafeInteger(Number(total))) {
      throw new HttpError(
        409,
        'ORDER_TOTAL_INVALID',
        'The cart total is outside the supported range.',
      )
    }

    const orderResult = await client.query<OrderRow>(
      'insert into retail.orders ' +
        '(cart_id, owner_id, idempotency_key_hash, request_fingerprint, total_amount, currency, expires_at) ' +
        "values ($1, $2, $3, $4, $5, $6, clock_timestamp() + ($7 * interval '1 second')) returning *",
      [cart.id, ownerId, keyHash, fingerprint, total.toString(), [...currencies][0], ttlSeconds],
    )
    const order = orderResult.rows[0]!
    for (const item of selected.rows) {
      const reserved = await client.query(
        'update retail.inventory set available_quantity = available_quantity - $2, ' +
          'reserved_quantity = reserved_quantity + $2, updated_at = now() ' +
          'where variant_id = $1 and available_quantity >= $2',
        [item.variant_id, item.quantity],
      )
      if (reserved.rowCount !== 1) {
        throw new HttpError(409, 'OUT_OF_STOCK', 'One or more cart items are no longer available.')
      }
      await client.query(
        'insert into retail.order_lines ' +
          '(order_id, variant_id, sku, product_slug, product_title, variant_label, price_id, price_version, ' +
          'quantity, unit_amount, total_amount, currency) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)',
        [
          order.id,
          item.variant_id,
          item.sku,
          item.product_slug,
          item.product_title,
          item.variant_label,
          item.price_id,
          item.price_version,
          item.quantity,
          item.unit_amount,
          (BigInt(item.unit_amount) * BigInt(item.quantity)).toString(),
          item.currency,
        ],
      )
    }
    await client.query('delete from retail.cart_items where cart_id = $1', [cart.id])
    await insertRetailEvent(client, order.id, 'retail.order.created')
    return { order: await readOrderWithClient(client, order.id, ownerId), replay: false }
  })
}

export async function readRetailOrder(
  pool: Pool,
  orderId: string,
  ownerId: string,
): Promise<RetailOrder | null> {
  return inTransaction(pool, async (client) => readOrderWithClient(client, orderId, ownerId, true))
}

/** A customer's shop orders in every status, newest first. */
export async function listOwnedRetailOrders(
  pool: Pool,
  ownerId: string,
  query: { cursor?: string; limit: number },
): Promise<RetailOrder[]> {
  const orders = await pool.query<OrderRow>(
    'select * from retail.orders where owner_id = $1 ' +
      'and ($2::uuid is null or (created_at, id) < ' +
      '(select created_at, id from retail.orders where id = $2 and owner_id = $1)) ' +
      'order by created_at desc, id desc limit $3',
    [ownerId, query.cursor ?? null, query.limit],
  )
  if (!orders.rows.length) return []
  const lines = await pool.query<OrderLineRow & { order_id: string }>(
    'select order_id, sku, product_slug, product_title, variant_label, quantity, unit_amount::text, ' +
      'total_amount::text, currency::text from retail.order_lines ' +
      'where order_id = any($1::uuid[]) order by id',
    [orders.rows.map((order) => order.id)],
  )
  return orders.rows.map((order) =>
    toRetailOrder(
      order,
      lines.rows.filter((line) => line.order_id === order.id),
    ),
  )
}

export async function cancelRetailOrder(
  pool: Pool,
  orderId: string,
  ownerId: string,
): Promise<RetailOrder | null> {
  return inTransaction(pool, async (client) => {
    const selected = await client.query<OrderRow>(
      'select * from retail.orders where id = $1 and owner_id = $2 for update',
      [orderId, ownerId],
    )
    const order = selected.rows[0]
    if (!order) return null
    if (order.status === 'awaiting_payment') {
      const expired = await dbOrderExpired(client, orderId)
      const nextStatus = expired ? 'expired' : 'cancelled'
      await client.query('update retail.orders set status = $2, updated_at = now() where id = $1', [
        orderId,
        nextStatus,
      ])
      await releaseOrderInventory(client, orderId)
      await insertRetailEvent(
        client,
        orderId,
        expired ? 'retail.order.expired' : 'retail.order.cancelled',
      )
    } else if (!['cancelled', 'expired'].includes(order.status)) {
      throw new HttpError(409, 'ORDER_CANNOT_CANCEL', 'This order can no longer be cancelled.')
    }
    return readOrderWithClient(client, orderId, ownerId)
  })
}

/**
 * Applies a provider-verified successful payment to an order (called only by the Payments
 * service). An order still awaiting payment owns its stock reservation, so the reserved units
 * become sold and the order is paid. If the order was already cancelled or expired its stock has
 * been released, so it moves to reconciliation for a staff refund. Idempotent for repeated calls.
 */
export async function confirmPaidRetailOrder(
  pool: Pool,
  orderId: string,
  ownerId: string,
  payment: { amount: number; currency: string },
): Promise<{ outcome: 'confirmed' | 'reconciliation'; order: RetailOrder } | null> {
  return inTransaction(pool, async (client) => {
    const selected = await client.query<OrderRow>(
      'select * from retail.orders where id = $1 and owner_id = $2 for update',
      [orderId, ownerId],
    )
    const order = selected.rows[0]
    if (!order) return null
    if (
      BigInt(order.total_amount) !== BigInt(payment.amount) ||
      order.currency.trim() !== payment.currency
    ) {
      throw new HttpError(409, 'PAYMENT_AMOUNT_MISMATCH', 'The payment does not match the order.')
    }

    let outcome: 'confirmed' | 'reconciliation' = 'reconciliation'
    if (order.status === 'awaiting_payment') {
      await setOrderStatus(client, orderId, 'paid')
      await sellOrderInventory(client, orderId)
      await insertRetailEvent(client, orderId, 'retail.order.paid')
      outcome = 'confirmed'
    } else if (order.status === 'paid' || order.status === 'fulfilled') {
      outcome = 'confirmed'
    } else if (order.status === 'cancelled' || order.status === 'expired') {
      await setOrderStatus(client, orderId, 'reconciliation')
      await insertRetailEvent(client, orderId, 'retail.order.reconciliation')
    }
    return { outcome, order: await readOrderWithClient(client, orderId, ownerId) }
  })
}

export async function expireRetailOrders(pool: Pool, limit = 50): Promise<number> {
  return inTransaction(pool, async (client) => {
    const due = await client.query<{ id: string }>(
      "select id from retail.orders where status = 'awaiting_payment' and expires_at <= clock_timestamp() " +
        'order by expires_at for update skip locked limit $1',
      [limit],
    )
    for (const row of due.rows) {
      await client.query(
        "update retail.orders set status = 'expired', updated_at = now() where id = $1 and status = 'awaiting_payment'",
        [row.id],
      )
      await releaseOrderInventory(client, row.id)
      await insertRetailEvent(client, row.id, 'retail.order.expired')
    }
    return due.rowCount ?? 0
  })
}

async function readProductVariants(pool: Pool, productId: string) {
  const result = await pool.query<{
    id: string
    sku: string
    label: string
    amount: string
    currency: string
    version: number
    available_quantity: number
  }>(
    'select variant.id, variant.sku, variant.label, price.amount::text, price.currency::text, ' +
      'price.version, inventory.available_quantity from retail.product_variants variant ' +
      "join retail.product_prices price on price.variant_id = variant.id and price.status = 'published' " +
      'and price.valid_from <= clock_timestamp() and (price.valid_until is null or price.valid_until > clock_timestamp()) ' +
      'join retail.inventory inventory on inventory.variant_id = variant.id ' +
      "where variant.product_id = $1 and variant.status = 'active' order by variant.sku",
    [productId],
  )
  return result.rows.map((row) => ({
    id: row.id,
    sku: row.sku,
    label: row.label,
    price: safeAmount(row.amount),
    currency: row.currency.trim(),
    priceVersion: row.version,
    availableQuantity: row.available_quantity,
  }))
}

function toProduct(product: {
  id: string
  slug: string
  title: string
  description: string
  category: string
  image_path: string | null
  image_url: string | null
  variants: RetailProduct['variants']
}): RetailProduct {
  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    description: product.description,
    category: product.category,
    imagePath: product.image_path,
    // Cloudinary delivery URL of the primary image; only used while imagePath passes the rights check.
    imageUrl: product.image_path ? product.image_url : null,
    variants: product.variants,
  }
}

async function ensureCart(
  client: Pool | PoolClient,
  ownerId: string,
  lock = false,
): Promise<CartRow> {
  await client.query(
    'insert into retail.carts (owner_id) values ($1) on conflict (owner_id) do nothing',
    [ownerId],
  )
  const selected = await client.query<CartRow>(
    'select id, owner_id from retail.carts where owner_id = $1' + (lock ? ' for update' : ''),
    [ownerId],
  )
  const cart = selected.rows[0]
  if (!cart) throw new Error('Retail cart was not available after insert')
  return cart
}

async function lockSellableVariant(
  client: PoolClient,
  variantId: string,
  quantity: number,
): Promise<void> {
  const result = await client.query<{ available_quantity: number }>(
    'select inventory.available_quantity from retail.product_variants variant ' +
      'join retail.products product on product.id = variant.product_id ' +
      'join retail.inventory inventory on inventory.variant_id = variant.id ' +
      "join retail.product_prices price on price.variant_id = variant.id and price.status = 'published' " +
      'and price.valid_from <= clock_timestamp() and (price.valid_until is null or price.valid_until > clock_timestamp()) ' +
      "where variant.id = $1 and variant.status = 'active' and product.status = 'published' " +
      'and inventory.available_quantity >= $2 for update of inventory',
    [variantId, quantity],
  )
  if (!result.rowCount) {
    throw new HttpError(
      409,
      'PRODUCT_UNAVAILABLE',
      'This product is not available in that quantity.',
    )
  }
}

async function readCartWithClient(client: PoolClient, cartId: string) {
  const items = await client.query<CartLineRow>(
    'select item.variant_id, variant.sku, product.slug as product_slug, product.title as product_title, ' +
      'variant.label as variant_label, item.quantity, price.id as price_id, price.version as price_version, ' +
      'price.amount::text as unit_amount, price.currency::text as currency, inventory.available_quantity, ' +
      'product.status as product_status, variant.status as variant_status ' +
      'from retail.cart_items item join retail.product_variants variant on variant.id = item.variant_id ' +
      'join retail.products product on product.id = variant.product_id ' +
      'left join lateral (select id, version, amount, currency from retail.product_prices current_price ' +
      "where current_price.variant_id = variant.id and current_price.status = 'published' " +
      'and current_price.valid_from <= clock_timestamp() and ' +
      '(current_price.valid_until is null or current_price.valid_until > clock_timestamp()) limit 1) price on true ' +
      'left join retail.inventory inventory on inventory.variant_id = variant.id ' +
      'where item.cart_id = $1 order by variant.sku',
    [cartId],
  )
  return {
    id: cartId,
    items: items.rows.map((item) => ({
      variantId: item.variant_id,
      sku: item.sku,
      productSlug: item.product_slug,
      productTitle: item.product_title,
      variantLabel: item.variant_label,
      quantity: item.quantity,
      unitAmount: item.unit_amount === null ? null : safeAmount(item.unit_amount),
      currency: item.currency?.trim() ?? null,
      availableQuantity: item.available_quantity ?? 0,
      priceVersion: item.price_version,
      available:
        item.price_id !== null &&
        item.product_status === 'published' &&
        item.variant_status === 'active' &&
        (item.available_quantity ?? 0) >= item.quantity,
    })),
  }
}

async function countCartItems(client: PoolClient, cartId: string): Promise<number> {
  const result = await client.query<{ item_count: number }>(
    'select count(*)::integer as item_count from retail.cart_items where cart_id = $1',
    [cartId],
  )
  return result.rows[0]?.item_count ?? 0
}

async function readOrderWithClient(
  client: PoolClient,
  orderId: string,
  ownerId: string,
): Promise<RetailOrder>
async function readOrderWithClient(
  client: PoolClient,
  orderId: string,
  ownerId: string,
  optional: true,
): Promise<RetailOrder | null>
async function readOrderWithClient(
  client: PoolClient,
  orderId: string,
  ownerId: string,
  optional = false,
): Promise<RetailOrder | null> {
  const selected = await client.query<OrderRow>(
    'select id, owner_id, status, total_amount::text, currency::text, expires_at, created_at ' +
      'from retail.orders where id = $1 and owner_id = $2',
    [orderId, ownerId],
  )
  const order = selected.rows[0]
  if (!order) {
    if (optional) return null
    throw new Error('Retail order disappeared inside its transaction')
  }
  const lines = await client.query<OrderLineRow>(
    'select sku, product_slug, product_title, variant_label, quantity, unit_amount::text, ' +
      'total_amount::text, currency::text from retail.order_lines where order_id = $1 order by id',
    [orderId],
  )
  return toRetailOrder(order, lines.rows)
}

function toRetailOrder(order: OrderRow, lines: OrderLineRow[]): RetailOrder {
  return {
    id: order.id,
    status: order.status,
    totalAmount: safeAmount(order.total_amount),
    currency: order.currency.trim(),
    expiresAt: order.expires_at.toISOString(),
    createdAt: order.created_at.toISOString(),
    lines: lines.map((line) => ({
      sku: line.sku,
      productSlug: line.product_slug,
      productTitle: line.product_title,
      variantLabel: line.variant_label,
      quantity: line.quantity,
      unitAmount: safeAmount(line.unit_amount),
      totalAmount: safeAmount(line.total_amount),
      currency: line.currency.trim(),
    })),
  }
}

async function dbOrderExpired(client: PoolClient, orderId: string): Promise<boolean> {
  const result = await client.query<{ expired: boolean }>(
    'select expires_at <= clock_timestamp() as expired from retail.orders where id = $1',
    [orderId],
  )
  return result.rows[0]?.expired ?? true
}

async function releaseOrderInventory(client: PoolClient, orderId: string): Promise<void> {
  const lines = await client.query<{ variant_id: string; quantity: number }>(
    'select variant_id, quantity from retail.order_lines where order_id = $1 order by variant_id',
    [orderId],
  )
  for (const line of lines.rows) {
    const released = await client.query(
      'update retail.inventory set available_quantity = available_quantity + $2, ' +
        'reserved_quantity = reserved_quantity - $2, updated_at = now() ' +
        'where variant_id = $1 and reserved_quantity >= $2',
      [line.variant_id, line.quantity],
    )
    if (released.rowCount !== 1) throw new Error('Retail reserved inventory is inconsistent')
  }
}

/** Turns an order's reserved units into sold units. */
async function sellOrderInventory(client: PoolClient, orderId: string): Promise<void> {
  const lines = await client.query<{ variant_id: string; quantity: number }>(
    'select variant_id, quantity from retail.order_lines where order_id = $1 order by variant_id',
    [orderId],
  )
  for (const line of lines.rows) {
    const sold = await client.query(
      'update retail.inventory set reserved_quantity = reserved_quantity - $2, ' +
        'sold_quantity = sold_quantity + $2, updated_at = now() ' +
        'where variant_id = $1 and reserved_quantity >= $2',
      [line.variant_id, line.quantity],
    )
    if (sold.rowCount !== 1) throw new Error('Retail reserved inventory is inconsistent')
  }
}

async function setOrderStatus(
  client: PoolClient,
  orderId: string,
  status: OrderRow['status'],
): Promise<void> {
  await client.query('update retail.orders set status = $2, updated_at = now() where id = $1', [
    orderId,
    status,
  ])
}

async function insertRetailEvent(
  client: PoolClient,
  orderId: string,
  eventType:
    | 'retail.order.created'
    | 'retail.order.cancelled'
    | 'retail.order.expired'
    | 'retail.order.paid'
    | 'retail.order.reconciliation',
): Promise<void> {
  await client.query(
    'insert into retail.outbox (aggregate_id, event_type, payload) ' +
      "select order_row.id, $2, jsonb_build_object('orderId', order_row.id, 'status', order_row.status, " +
      "'totalAmount', order_row.total_amount, 'currency', order_row.currency) " +
      'from retail.orders order_row where order_row.id = $1',
    [orderId, eventType],
  )
}

function safeAmount(value: string): number {
  const amount = Number(value)
  if (!Number.isSafeInteger(amount))
    throw new HttpError(500, 'AMOUNT_UNSAFE', 'The amount is unavailable.')
  return amount
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

async function inTransaction<T>(
  pool: Pool,
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const result = await operation(client)
    await client.query('commit')
    return result
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}
