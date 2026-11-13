import { adminApiRequest, sendAdminMutation } from './admin'
import type {
  AdminRetailCatalogProductDetail,
  AdminRetailCatalogProductSummary,
  AdminRetailCatalogStatus,
  AdminRetailCatalogVariant,
  AdminRetailInventoryMovement,
  AdminRetailInventoryRow,
  AdminRetailMovementReason,
  AdminRetailOrder,
  AdminRetailOrderStatus,
  AdminRetailOverview,
  AdminRetailPage,
  AdminRetailPriceVersion,
  AdminRetailProductImage,
  AdminRetailStockAdjustmentResult,
} from '@cineverse/contracts'

export type {
  AdminRetailCatalogProductDetail,
  AdminRetailCatalogProductSummary,
  AdminRetailCatalogStatus,
  AdminRetailCatalogVariant,
  AdminRetailInventoryMovement,
  AdminRetailInventoryRow,
  AdminRetailMovementReason,
  AdminRetailOrder,
  AdminRetailOrderStatus,
  AdminRetailOverview,
  AdminRetailPriceVersion,
  AdminRetailProductImage,
  AdminRetailStockAdjustmentResult,
}

type Paged<T> = { data: T[]; page: AdminRetailPage }
type One<T> = { data: T }

const base = '/api/v1/admin/retail'

function query(input: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const encoded = params.toString()
  return encoded ? `?${encoded}` : ''
}

/* ------------------------------------------------------------------ reads */

/** Retail monitoring summary (requires retail.catalog.read). */
export function readAdminRetailOverview(): Promise<One<AdminRetailOverview>> {
  return adminApiRequest(`${base}/overview`)
}

export function listAdminRetailCatalogProducts(input: {
  limit: number
  status?: AdminRetailCatalogStatus
  q?: string
  cursor?: string
}): Promise<Paged<AdminRetailCatalogProductSummary>> {
  return adminApiRequest(`${base}/catalog/products${query(input)}`)
}

/** Reads one product (any status) by slug or UUID. */
export function readAdminRetailCatalogProduct(
  slugOrId: string,
): Promise<One<AdminRetailCatalogProductDetail>> {
  return adminApiRequest(`${base}/catalog/products/${encodeURIComponent(slugOrId)}`)
}

export function listAdminRetailPriceVersions(
  variantId: string,
  input: { limit?: number; cursor?: string } = {},
): Promise<Paged<AdminRetailPriceVersion>> {
  return adminApiRequest(`${base}/variants/${variantId}/prices${query(input)}`)
}

export function listAdminRetailStockMovements(
  variantId: string,
  input: { limit?: number; cursor?: string } = {},
): Promise<Paged<AdminRetailInventoryMovement>> {
  return adminApiRequest(`${base}/variants/${variantId}/stock-movements${query(input)}`)
}

export function listAdminRetailInventory(input: {
  limit: number
  stock?: 'low' | 'out' | 'all'
  q?: string
  cursor?: string
}): Promise<Paged<AdminRetailInventoryRow>> {
  return adminApiRequest(`${base}/inventory${query(input)}`)
}

export function listAdminRetailOrders(input: {
  limit: number
  status?: AdminRetailOrderStatus
  cursor?: string
}): Promise<Paged<AdminRetailOrder>> {
  return adminApiRequest(`${base}/orders${query(input)}`)
}

export function readAdminRetailOrder(id: string): Promise<One<AdminRetailOrder>> {
  return adminApiRequest(`${base}/orders/${id}`)
}

/* -------------------------------------------------------------- commands */

export interface AdminRetailProductDraftInput {
  slug: string
  title: string
  description: string
  category: string
}

export function createAdminRetailProduct(
  input: AdminRetailProductDraftInput,
  idempotencyKey?: string,
): Promise<One<AdminRetailCatalogProductDetail>> {
  return sendAdminMutation(`${base}/catalog/products`, {
    method: 'POST',
    body: input,
    idempotencyKey,
  })
}

export function updateAdminRetailProduct(
  id: string,
  input: Partial<AdminRetailProductDraftInput> & { expectedUpdatedAt: string },
  idempotencyKey?: string,
): Promise<One<AdminRetailCatalogProductDetail>> {
  return sendAdminMutation(`${base}/catalog/products/${id}`, {
    method: 'PATCH',
    body: input,
    idempotencyKey,
  })
}

export function transitionAdminRetailProduct(
  id: string,
  input: { action: 'publish' | 'archive'; expectedUpdatedAt: string },
  idempotencyKey?: string,
): Promise<One<AdminRetailCatalogProductDetail>> {
  return sendAdminMutation(`${base}/catalog/products/${id}/commands`, {
    method: 'POST',
    body: input,
    idempotencyKey,
  })
}

export function deleteAdminRetailDraftProduct(
  id: string,
  input: { expectedUpdatedAt: string },
  idempotencyKey?: string,
): Promise<One<{ id: string; deleted: true }>> {
  return sendAdminMutation(`${base}/catalog/products/${id}`, {
    method: 'DELETE',
    body: input,
    idempotencyKey,
  })
}

export function createAdminRetailVariant(
  productId: string,
  input: { sku: string; label: string },
  idempotencyKey?: string,
): Promise<One<AdminRetailCatalogVariant>> {
  return sendAdminMutation(`${base}/catalog/products/${productId}/variants`, {
    method: 'POST',
    body: input,
    idempotencyKey,
  })
}

export function updateAdminRetailVariant(
  variantId: string,
  input: { sku?: string; label?: string },
  idempotencyKey?: string,
): Promise<One<AdminRetailCatalogVariant>> {
  return sendAdminMutation(`${base}/variants/${variantId}`, {
    method: 'PATCH',
    body: input,
    idempotencyKey,
  })
}

export function archiveAdminRetailVariant(
  variantId: string,
  idempotencyKey?: string,
): Promise<One<AdminRetailCatalogVariant>> {
  return sendAdminMutation(`${base}/variants/${variantId}/archive`, {
    method: 'POST',
    body: {},
    idempotencyKey,
  })
}

/** Adds a new immutable price version; the previous open window is closed atomically. */
export function createAdminRetailPriceVersion(
  variantId: string,
  input: { amount: string; currency: string; validFrom?: string },
  idempotencyKey?: string,
): Promise<One<AdminRetailPriceVersion>> {
  return sendAdminMutation(`${base}/variants/${variantId}/prices`, {
    method: 'POST',
    body: input,
    idempotencyKey,
  })
}

/** Signed stock delta recorded in the append-only movement ledger. */
export function adjustAdminRetailStock(
  variantId: string,
  input: {
    delta: number
    reasonCode: AdminRetailMovementReason
    note?: string
    expectedAvailable?: number
  },
  idempotencyKey?: string,
): Promise<One<AdminRetailStockAdjustmentResult>> {
  return sendAdminMutation(`${base}/variants/${variantId}/stock-adjustments`, {
    method: 'POST',
    body: input,
    idempotencyKey,
  })
}

/* ---------------------------------------------------------------- images */

export const adminRetailImageTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const
export const adminRetailImageMaxBytes = 5 * 1024 * 1024

/** Uploads one product image (raw bytes) with alt text and rights attribution. */
export function uploadAdminRetailProductImage(
  productId: string,
  file: File,
  metadata: { altText: string; rightsOwner: string; rightsReference: string },
  idempotencyKey: string,
): Promise<One<AdminRetailProductImage>> {
  const headers = new Headers()
  headers.set('Content-Type', file.type)
  headers.set('Idempotency-Key', idempotencyKey)
  headers.set('X-Retail-Image-Metadata', encodeURIComponent(JSON.stringify(metadata)))
  return adminApiRequest(`${base}/catalog/products/${productId}/images`, {
    method: 'POST',
    headers,
    body: file,
    cache: 'no-store',
  })
}

export function updateAdminRetailProductImage(
  productId: string,
  imageId: string,
  input: { altText?: string; position?: number; rightsOwner?: string; rightsReference?: string },
  idempotencyKey?: string,
): Promise<One<AdminRetailProductImage>> {
  return sendAdminMutation(`${base}/catalog/products/${productId}/images/${imageId}`, {
    method: 'PATCH',
    body: input,
    idempotencyKey,
  })
}

export function removeAdminRetailProductImage(
  productId: string,
  imageId: string,
  idempotencyKey?: string,
): Promise<One<{ id: string; removed: true }>> {
  return sendAdminMutation(`${base}/catalog/products/${productId}/images/${imageId}/remove`, {
    method: 'POST',
    body: {},
    idempotencyKey,
  })
}
