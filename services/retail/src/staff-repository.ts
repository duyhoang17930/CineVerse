import type { Pool } from '@cineverse/database'
import type { AdminRetailProduct, AdminRetailProductsQuery } from '@cineverse/contracts'

interface ProductRow {
  id: string
  slug: string
  title: string
  description: string
  category: string
  status: 'draft' | 'published' | 'archived'
  sourceOwner: string
  sourceReference: string
  publishedAt: string | null
  createdAt: string
  updatedAt: string
}

interface VariantRow {
  product_id: string
  id: string
  sku: string
  label: string
  status: 'active' | 'archived'
  price_amount: string | null
  price_currency: string | null
  price_version: number | null
  price_valid_from: string | null
  price_valid_until: string | null
  price_source_owner: string | null
  price_source_reference: string | null
  available_quantity: number | null
  reserved_quantity: number | null
  sold_quantity: number | null
  inventory_source_owner: string | null
  inventory_source_reference: string | null
  inventory_updated_at: string | null
  variant_count: number
  row_number: number
}

export async function listStaffProducts(
  pool: Pool,
  filters: AdminRetailProductsQuery,
): Promise<AdminRetailProduct[]> {
  const products = await pool.query<ProductRow>(
    `select id, slug, title, description, category, status,
       source_owner as "sourceOwner", source_reference as "sourceReference",
       published_at::text as "publishedAt", created_at::text as "createdAt",
       updated_at::text as "updatedAt"
     from retail.products
     where status = 'published'
       and ($1::text is null or slug > $1)
       and ($2::text is null or slug ilike $2 or title ilike $2 or description ilike $2)
     order by slug limit $3`,
    [filters.cursor ?? null, filters.q ? `%${escapeLike(filters.q)}%` : null, filters.limit + 1],
  )
  return withStaffVariants(pool, products.rows)
}

export async function readStaffProduct(
  pool: Pool,
  slug: string,
): Promise<AdminRetailProduct | null> {
  const result = await pool.query<ProductRow>(
    `select id, slug, title, description, category, status,
       source_owner as "sourceOwner", source_reference as "sourceReference",
       published_at::text as "publishedAt", created_at::text as "createdAt",
       updated_at::text as "updatedAt"
     from retail.products where slug = $1 and status = 'published'`,
    [slug],
  )
  const product = result.rows[0]
  if (!product) return null
  return (await withStaffVariants(pool, [product]))[0] ?? null
}

async function withStaffVariants(
  pool: Pool,
  products: ProductRow[],
): Promise<AdminRetailProduct[]> {
  if (!products.length) return []
  const ids = products.map((product) => product.id)
  const variants = await pool.query<VariantRow>(
    `with ranked as (
       select variant.product_id, variant.id, variant.sku, variant.label, variant.status,
         price.amount::text as price_amount, price.currency::text as price_currency,
         price.version as price_version, price.valid_from::text as price_valid_from,
         price.valid_until::text as price_valid_until, price.source_owner as price_source_owner,
         price.source_reference as price_source_reference,
         inventory.available_quantity, inventory.reserved_quantity, inventory.sold_quantity,
         inventory.source_owner as inventory_source_owner,
         inventory.source_reference as inventory_source_reference,
         inventory.updated_at::text as inventory_updated_at,
         count(*) over (partition by variant.product_id)::int as variant_count,
         row_number() over (partition by variant.product_id order by variant.sku)::int as row_number
       from retail.product_variants variant
       left join lateral (
         select amount, currency, version, valid_from, valid_until, source_owner, source_reference
         from retail.product_prices current_price
         where current_price.variant_id = variant.id and current_price.status = 'published'
           and current_price.valid_from <= clock_timestamp()
           and (current_price.valid_until is null or current_price.valid_until > clock_timestamp())
         order by current_price.valid_from desc limit 1
       ) price on true
       left join retail.inventory inventory on inventory.variant_id = variant.id
       where variant.product_id = any($1::uuid[])
     )
     select * from ranked where row_number <= 101 order by product_id, sku`,
    [ids],
  )
  const byProduct = new Map<string, VariantRow[]>()
  for (const row of variants.rows) {
    const rows = byProduct.get(row.product_id) ?? []
    rows.push(row)
    byProduct.set(row.product_id, rows)
  }

  return products.map((product) => {
    const rows = byProduct.get(product.id) ?? []
    const variantCount = rows[0]?.variant_count ?? 0
    const visibleRows = rows.slice(0, 100)
    return {
      ...product,
      variants: visibleRows.map((row) => ({
        id: row.id,
        sku: row.sku,
        label: row.label,
        status: row.status,
        price:
          row.price_amount === null ||
          row.price_currency === null ||
          row.price_version === null ||
          row.price_valid_from === null ||
          row.price_source_owner === null ||
          row.price_source_reference === null
            ? null
            : {
                amount: row.price_amount,
                currency: row.price_currency.trim(),
                version: row.price_version,
                validFrom: row.price_valid_from,
                validUntil: row.price_valid_until,
                sourceOwner: row.price_source_owner,
                sourceReference: row.price_source_reference,
              },
        inventory:
          row.available_quantity === null ||
          row.reserved_quantity === null ||
          row.sold_quantity === null ||
          row.inventory_source_owner === null ||
          row.inventory_source_reference === null ||
          row.inventory_updated_at === null
            ? null
            : {
                availableQuantity: row.available_quantity,
                reservedQuantity: row.reserved_quantity,
                soldQuantity: row.sold_quantity,
                sourceOwner: row.inventory_source_owner,
                sourceReference: row.inventory_source_reference,
                updatedAt: row.inventory_updated_at,
              },
      })),
      variantCount,
      variantsTruncated: variantCount > visibleRows.length,
    }
  })
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}
