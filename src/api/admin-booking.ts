import type {
  AdminBookingConcessionCreateInput,
  AdminBookingConcessionRecord,
  AdminBookingConcessionUpdateInput,
  AdminBookingOfferAuditEvent,
  AdminBookingOfferCommand,
  AdminBookingOrderStatus,
  AdminBookingOrderSummary,
  AdminBookingOverview,
  AdminBookingPromotionCreateInput,
  AdminBookingPromotionRecord,
  AdminBookingPromotionUpdateInput,
  AdminOfferStatus,
} from '@cineverse/contracts'
import { adminApiRequest, sendAdminMutation } from './admin'

export type {
  AdminBookingConcessionCreateInput,
  AdminBookingConcessionRecord,
  AdminBookingConcessionUpdateInput,
  AdminBookingOfferAuditEvent,
  AdminBookingOfferCommand,
  AdminBookingOrderStatus,
  AdminBookingOrderSummary,
  AdminBookingOverview,
  AdminBookingPromotionCreateInput,
  AdminBookingPromotionRecord,
  AdminBookingPromotionUpdateInput,
  AdminOfferStatus,
}

export interface AdminPage<T> {
  data: T[]
  page: { limit: number; nextCursor: string | null }
}

export interface AdminOfferListInput {
  locale?: string
  status?: AdminOfferStatus
  current?: boolean
  q?: string
  cursor?: string
  limit?: number
}

const base = '/api/v1/admin/booking/offers'

function encode(input: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== '') query.set(key, String(value))
  }
  const text = query.toString()
  return text ? `?${text}` : ''
}

function offerQuery(input: AdminOfferListInput) {
  return encode({
    locale: input.locale,
    status: input.status,
    current: input.current === undefined ? undefined : String(input.current),
    q: input.q?.trim() || undefined,
    cursor: input.cursor,
    limit: input.limit ?? 20,
  })
}

/* ------------------------------------------------------------ overview */

export function readAdminBookingOverview(): Promise<{ data: AdminBookingOverview }> {
  return adminApiRequest(`${base}/overview`, { cache: 'no-store' })
}

/* ------------------------------------------------------------ orders */

export function listAdminBookingOrders(
  input: { status?: AdminBookingOrderStatus; cursor?: string; limit?: number } = {},
): Promise<AdminPage<AdminBookingOrderSummary>> {
  return adminApiRequest(
    `${base}/orders${encode({ status: input.status, cursor: input.cursor, limit: input.limit ?? 20 })}`,
    { cache: 'no-store' },
  )
}

/* ------------------------------------------------------------ audit */

export function listAdminBookingOfferAudit(
  entityType: 'concession_price' | 'promotion_campaign',
  entityId: string,
): Promise<{ data: AdminBookingOfferAuditEvent[] }> {
  return adminApiRequest(`${base}/audit${encode({ entityType, entityId })}`, { cache: 'no-store' })
}

/* ------------------------------------------------------------ concessions */

export function listAdminConcessionPrices(
  input: AdminOfferListInput = {},
): Promise<AdminPage<AdminBookingConcessionRecord>> {
  return adminApiRequest(`${base}/concessions${offerQuery(input)}`, { cache: 'no-store' })
}

export function readAdminConcessionPrice(
  id: string,
): Promise<{ data: AdminBookingConcessionRecord }> {
  return adminApiRequest(`${base}/concessions/${encodeURIComponent(id)}`, { cache: 'no-store' })
}

export function createAdminConcessionDraft(
  body: AdminBookingConcessionCreateInput,
): Promise<{ data: AdminBookingConcessionRecord }> {
  return sendAdminMutation(`${base}/concessions`, { method: 'POST', body })
}

export function updateAdminConcessionDraft(
  id: string,
  body: AdminBookingConcessionUpdateInput,
): Promise<{ data: AdminBookingConcessionRecord }> {
  return sendAdminMutation(`${base}/concessions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
  })
}

export function deleteAdminConcessionDraft(
  id: string,
  expectedUpdatedAt: string,
): Promise<{ data: { id: string; deleted: true } }> {
  return sendAdminMutation(`${base}/concessions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: { expectedUpdatedAt },
  })
}

/** publish | archive | revise (revise returns the new draft version). */
export function commandAdminConcessionPrice(
  id: string,
  command: AdminBookingOfferCommand,
): Promise<{ data: AdminBookingConcessionRecord }> {
  return sendAdminMutation(`${base}/concessions/${encodeURIComponent(id)}/commands`, {
    method: 'POST',
    body: command,
  })
}

/* ------------------------------------------------------------ promotions */

export function listAdminPromotionCampaigns(
  input: AdminOfferListInput = {},
): Promise<AdminPage<AdminBookingPromotionRecord>> {
  return adminApiRequest(`${base}/promotions${offerQuery(input)}`, { cache: 'no-store' })
}

export function readAdminPromotionCampaign(
  id: string,
): Promise<{ data: AdminBookingPromotionRecord }> {
  return adminApiRequest(`${base}/promotions/${encodeURIComponent(id)}`, { cache: 'no-store' })
}

/** The voucher code is sent once in plaintext; the server stores only its hash. */
export function createAdminPromotionDraft(
  body: AdminBookingPromotionCreateInput,
): Promise<{ data: AdminBookingPromotionRecord }> {
  return sendAdminMutation(`${base}/promotions`, { method: 'POST', body })
}

export function updateAdminPromotionDraft(
  id: string,
  body: AdminBookingPromotionUpdateInput,
): Promise<{ data: AdminBookingPromotionRecord }> {
  return sendAdminMutation(`${base}/promotions/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
  })
}

export function deleteAdminPromotionDraft(
  id: string,
  expectedUpdatedAt: string,
): Promise<{ data: { id: string; deleted: true } }> {
  return sendAdminMutation(`${base}/promotions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: { expectedUpdatedAt },
  })
}

export function commandAdminPromotionCampaign(
  id: string,
  command: AdminBookingOfferCommand,
): Promise<{ data: AdminBookingPromotionRecord }> {
  return sendAdminMutation(`${base}/promotions/${encodeURIComponent(id)}/commands`, {
    method: 'POST',
    body: command,
  })
}
