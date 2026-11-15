import { PublicApiError, publicApiRequest } from './client'
import { createIdempotencyKey } from './public-api'
import type {
  AdminCatalogAuditEvent,
  AdminCatalogContentDraftInput,
  AdminCatalogContentDraftUpdate,
  AdminCatalogMovieDraftInput,
  AdminCatalogMovieDraftUpdate,
  AdminCatalogMediaAsset,
  AdminCatalogMediaRightsCommand,
  AdminCatalogMediaUnlinkCommand,
  AdminCatalogMediaUploadMetadata,
  AdminCatalogVersionCommand,
  AdminCatalogWorkflowCommand,
} from '@cineverse/contracts'

export const adminPermissions = [
  'support.cases.read',
  'support.cases.manage',
  'support.cases.notes',
  'support.cases.contact_reveal',
  'catalog.content.read',
  'catalog.content.edit',
  'catalog.content.review',
  'catalog.content.publish',
  'catalog.content.archive',
  'catalog.media.upload',
  'catalog.media.rights',
  'cinema.venues.read',
  'cinema.venues.manage',
  'cinema.layouts.manage',
  'cinema.sessions.read',
  'cinema.sessions.manage',
  'cinema.pricing.read',
  'cinema.pricing.manage',
  'cinema.pricing.publish',
  'booking.inventory.manage',
  'booking.offers.read',
  'booking.offers.manage',
  'booking.offers.publish',
  'booking.orders.cancel',
  'retail.catalog.read',
  'retail.products.edit',
  'retail.products.publish',
  'retail.inventory.adjust',
  'retail.orders.fulfill',
  'payments.reconciliation.read',
] as const

export type AdminPermission = (typeof adminPermissions)[number]
export type SupportCaseStatus = 'new' | 'in_progress' | 'resolved' | 'spam'
export type CatalogMovieStatus =
  'draft' | 'in_review' | 'changes_requested' | 'published' | 'archived'

export interface AdminCatalogMovieSummary {
  id: string
  slug: string
  locale: string
  version: number
  title: string
  releaseDate: string | null
  releaseStatus: 'now_showing' | 'coming_soon' | 'ended'
  status: CatalogMovieStatus
  updatedAt: string
}

export interface AdminCatalogMovieDetail extends AdminCatalogMovieSummary {
  synopsis: string | null
  durationMinutes: number | null
  ageRating: 'P' | 'K' | 'T13' | 'T16' | 'T18' | null
  score: number | null
  scoreSource: string | null
  sourceOwner: string | null
  sourceReference: string | null
  publishedAt: string | null
  createdAt: string
  versionHistory: AdminCatalogVersionSummary[]
  genres: Array<{ slug: string; name: string; status: 'draft' | 'published' | 'archived' }>
  credits: Array<{
    displayName: string
    role: 'cast' | 'director' | 'writer' | 'producer' | 'composer'
    characterName: string | null
  }>
  artworks: Array<{
    assetId: string
    variant: 'poster' | 'landscape' | 'hero'
    altText: string
    mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif'
    width: number | null
    height: number | null
    rightsStatus: 'unverified' | 'approved' | 'rejected' | 'expired'
    rightsOwner: string | null
    licenseReference: string | null
    rightsStart: string | null
    rightsEnd: string | null
    updatedAt: string
    previewUrl?: string | null
  }>
}

export type CatalogContentKind = 'article' | 'policy' | 'faq' | 'service'

export interface AdminCatalogContentSummary {
  id: string
  kind: CatalogContentKind
  slug: string
  locale: string
  version: number
  title: string
  summary: string | null
  category: string | null
  status: CatalogMovieStatus
  effectiveAt: string | null
  publishedAt: string | null
  updatedAt: string
}

export interface AdminCatalogContentDetail extends AdminCatalogContentSummary {
  bodyMarkdown: string
  sourceOwner: string | null
  sourceReference: string | null
  validUntil: string | null
  createdAt: string
  versionHistory: AdminCatalogVersionSummary[]
  artworks: AdminCatalogMediaAsset[]
}

export interface AdminCatalogVersionSummary {
  id: string
  version: number
  status: CatalogMovieStatus
  updatedAt: string
  publishedAt: string | null
}

export interface AdminCinemaVenueSummary {
  id: string
  slug: string
  name: string
  citySlug: string
  cityName: string
  status: CatalogMovieStatus
  updatedAt: string
}

export interface AdminCinemaVenueDetail extends AdminCinemaVenueSummary {
  address: string
  phone: string | null
  websiteUrl: string | null
  sourceOwner: string | null
  sourceReference: string | null
  publishedAt: string | null
  createdAt: string
  city: { timezone: string; countryCode: string; status: CatalogMovieStatus }
  contacts: Array<{ kind: 'phone' | 'website' | 'map'; label: string; value: string }>
  facilities: Array<{ slug: string; name: string }>
  auditoriums: Array<{
    id: string
    code: string
    name: string
    status: CatalogMovieStatus
    sourceOwner: string | null
    sourceReference: string | null
    publishedAt: string | null
    layouts: Array<{
      version: number
      status: CatalogMovieStatus
      seatCount: number
      sourceOwner: string | null
      sourceReference: string | null
      publishedAt: string | null
      createdAt: string
    }>
  }>
}

export interface AdminCinemaScheduleSummary {
  id: string
  version: number
  movieSlug: string
  venueSlug: string
  venueName: string
  citySlug: string
  cityName: string
  timezone: string
  auditoriumId: string
  auditoriumCode: string
  formatSlug: string
  layoutVersion: number
  startsAt: string
  endsAt: string
  status: CatalogMovieStatus
  salesState: 'open' | 'closed' | 'cancelled'
  sourceOwner: string | null
  sourceReference: string | null
  publishedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminCinemaPricingSummary {
  id: string
  version: number
  venueSlug: string
  venueName: string
  ticketClassSlug: string
  ticketClassLabel: string
  formatSlug: string | null
  dayOfWeek: number
  startsLocalTime: string
  endsLocalTime: string
  validFrom: string
  validUntil: string | null
  priority: number
  amount: string
  feeAmount: string
  currency: string
  status: CatalogMovieStatus
  sourceOwner: string | null
  sourceReference: string | null
  publishedAt: string | null
  createdAt: string
}

export interface AdminBookingConcession {
  id: string
  code: string
  locale: string
  version: number
  label: string
  amount: string
  currency: string
  validFrom: string
  validUntil: string | null
  sourceOwner: string | null
  sourceReference: string | null
  publishedAt: string
}

export interface AdminBookingPromotion {
  id: string
  version: number
  label: string
  locale: string
  currency: string
  discountType: 'fixed' | 'basis_points'
  discountValue: string
  maximumDiscount: string
  minimumTicketSubtotal: string
  maximumRedemptions: number
  maximumPerMember: number
  reservationCount: number
  redemptionCount: number
  validFrom: string
  validUntil: string | null
  fundingOwner: string | null
  sourceOwner: string | null
  sourceReference: string | null
  publishedAt: string
}

export interface AdminRetailProductVariant {
  id: string
  sku: string
  label: string
  status: 'active' | 'archived'
  price: {
    amount: string
    currency: string
    version: number
    validFrom: string
    validUntil: string | null
    sourceOwner: string
    sourceReference: string
  } | null
  inventory: {
    availableQuantity: number
    reservedQuantity: number
    soldQuantity: number
    sourceOwner: string
    sourceReference: string
    updatedAt: string
  } | null
}

export interface AdminRetailProduct {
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
  variants: AdminRetailProductVariant[]
  variantCount: number
  variantsTruncated: boolean
}

export type AdminPaymentAttemptStatus =
  | 'provider_unconfigured'
  | 'pending'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'late_success'
  | 'refund_pending'
  | 'refunded'
  | 'reconciliation_required'

export interface AdminPaymentAttempt {
  id: string
  attemptNumber: number
  amount: string
  currency: string
  status: AdminPaymentAttemptStatus
  createdAt: string
  updatedAt: string
  expiresAt: string | null
}

export interface SupportCaseSummary {
  id: string
  name: string
  email: string
  phone: string | null
  status: SupportCaseStatus
  consentVersion: string
  consentedAt: string
  retentionUntil: string
  createdAt: string
  updatedAt: string
}

export interface SupportCaseDetail extends SupportCaseSummary {
  message: string
  notes: Array<{ staffLabel: string; note: string; createdAt: string }>
  audit: Array<{
    actorType: 'submitter' | 'staff' | 'system'
    action: string
    previousStatus: SupportCaseStatus | null
    nextStatus: SupportCaseStatus | null
    createdAt: string
  }>
}

export interface AdminSession {
  staff: { displayName: string | null }
  permissions: AdminPermission[]
}

export async function readAdminSession(): Promise<AdminSession> {
  const value = await publicApiRequest<unknown>('/api/v1/admin/session')
  if (!isRecord(value) || !isRecord(value.staff) || !Array.isArray(value.permissions)) {
    throw new PublicApiError(
      'Staff access could not be checked. Try again shortly.',
      502,
      'ADMIN_SESSION_INVALID',
    )
  }

  const displayName = value.staff.displayName
  if (displayName !== null && typeof displayName !== 'string') {
    throw new PublicApiError(
      'Staff access could not be checked. Try again shortly.',
      502,
      'ADMIN_SESSION_INVALID',
    )
  }

  const permissions = value.permissions.filter(isAdminPermission)
  if (permissions.length !== value.permissions.length) {
    throw new PublicApiError(
      'Staff access could not be checked. Try again shortly.',
      502,
      'ADMIN_SESSION_INVALID',
    )
  }

  return { staff: { displayName }, permissions }
}

export async function signInForAdmin(email: string, password: string): Promise<void> {
  await publicApiRequest<unknown>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export async function signOutFromAdmin(): Promise<void> {
  await adminApiRequest<void>('/api/auth/logout', { method: 'POST', body: '{}' })
}

export async function adminApiRequest<T>(route: string, init?: RequestInit): Promise<T> {
  try {
    return await publicApiRequest<T>(route, init)
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('cineverse:admin-session-expired'))
    }
    if (error instanceof PublicApiError) {
      const messages: Record<string, string> = {
        INTERNAL_ERROR: 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.',
        CATALOG_TIMEOUT: 'Yêu cầu danh mục mất quá nhiều thời gian. Vui lòng thử lại.',
        CATALOG_UNAVAILABLE: 'Dịch vụ danh mục tạm thời không khả dụng. Vui lòng thử lại sau.',
      }
      const message = messages[error.code ?? '']
      if (message) {
        throw new PublicApiError(message, error.status, error.code, error.requestId)
      }
    }
    throw error
  }
}

export type AdminMutationMethod = 'POST' | 'PATCH' | 'DELETE'

/** Sends an admin command through the public Gateway with a retry-safe command key. */
export async function sendAdminMutation<T>(
  route: string,
  input: {
    method: AdminMutationMethod
    body?: unknown
    idempotencyKey?: string
  },
): Promise<T> {
  if (!route.startsWith('/api/v1/admin/')) {
    throw new PublicApiError('Admin commands must use a Gateway admin route.', 0, 'INVALID_ROUTE')
  }

  const headers = new Headers()
  headers.set('Idempotency-Key', input.idempotencyKey ?? createIdempotencyKey())
  return adminApiRequest<T>(route, {
    method: input.method,
    headers,
    ...(input.body === undefined ? {} : { body: JSON.stringify(input.body) }),
    cache: 'no-store',
  })
}

export async function listAdminSupportCases(
  input: { status?: SupportCaseStatus; cursor?: string; reference?: string; limit?: number } = {},
): Promise<{ data: SupportCaseSummary[]; page: { limit: number; nextCursor: string | null } }> {
  const query = new URLSearchParams()
  if (input.status) query.set('status', input.status)
  if (input.cursor) query.set('cursor', input.cursor)
  if (input.reference) query.set('reference', input.reference)
  if (input.limit) query.set('limit', String(input.limit))
  const encoded = query.toString()
  const suffix = encoded ? `?${encoded}` : ''
  return adminApiRequest(`/api/v1/admin/support/cases${suffix}`)
}

export async function readAdminSupportCase(id: string): Promise<{ data: SupportCaseDetail }> {
  return adminApiRequest(`/api/v1/admin/support/cases/${encodeURIComponent(id)}`)
}

export async function updateAdminSupportCaseStatus(
  id: string,
  status: SupportCaseStatus,
): Promise<{ data: SupportCaseSummary }> {
  return sendAdminMutation(`/api/v1/admin/support/cases/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: { status },
  })
}

export async function addAdminSupportCaseNote(
  id: string,
  note: string,
  idempotencyKey = createIdempotencyKey(),
): Promise<void> {
  await sendAdminMutation(`/api/v1/admin/support/cases/${encodeURIComponent(id)}/notes`, {
    method: 'POST',
    body: { note },
    idempotencyKey,
  })
}

export async function listAdminCatalogMovies(input: {
  locale: string
  limit: number
  status?: CatalogMovieStatus
  q?: string
  cursor?: string
}): Promise<{
  data: AdminCatalogMovieSummary[]
  page: { limit: number; nextCursor: string | null }
}> {
  const query = new URLSearchParams({ locale: input.locale, limit: String(input.limit) })
  if (input.status) query.set('status', input.status)
  if (input.q) query.set('q', input.q)
  if (input.cursor) query.set('cursor', input.cursor)
  return adminApiRequest(`/api/v1/admin/catalog/movies?${query.toString()}`)
}

export async function readAdminCatalogMovie(
  id: string,
): Promise<{ data: AdminCatalogMovieDetail }> {
  return adminApiRequest(`/api/v1/admin/catalog/movies/${encodeURIComponent(id)}`)
}

export async function readAdminCatalogMovieAudit(
  id: string,
): Promise<{ data: AdminCatalogAuditEvent[] }> {
  return adminApiRequest(`/api/v1/admin/catalog/movies/${encodeURIComponent(id)}/audit`)
}

export async function createAdminCatalogMovieDraft(
  input: AdminCatalogMovieDraftInput,
): Promise<{ data: AdminCatalogMovieDetail }> {
  return sendAdminMutation('/api/v1/admin/catalog/movies', { method: 'POST', body: input })
}

export async function updateAdminCatalogMovieDraft(
  id: string,
  input: AdminCatalogMovieDraftUpdate,
): Promise<{ data: AdminCatalogMovieDetail }> {
  return sendAdminMutation(`/api/v1/admin/catalog/movies/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
  })
}

export async function transitionAdminCatalogMovie(
  id: string,
  command: AdminCatalogWorkflowCommand,
): Promise<{ data: AdminCatalogMovieDetail }> {
  return sendAdminMutation(`/api/v1/admin/catalog/movies/${encodeURIComponent(id)}/commands`, {
    method: 'POST',
    body: command,
  })
}

export async function createAdminCatalogMovieVersion(
  id: string,
  command: AdminCatalogVersionCommand,
): Promise<{ data: AdminCatalogMovieDetail }> {
  return sendAdminMutation(`/api/v1/admin/catalog/movies/${encodeURIComponent(id)}/versions`, {
    method: 'POST',
    body: command,
  })
}

export async function uploadAdminCatalogMovieArtwork(
  id: string,
  file: File,
  metadata: AdminCatalogMediaUploadMetadata,
): Promise<{ data: AdminCatalogMediaAsset }> {
  return uploadAdminCatalogMedia(
    `/api/v1/admin/catalog/movies/${encodeURIComponent(id)}/artwork`,
    file,
    metadata,
  )
}

export async function listAdminCatalogContent(input: {
  kind: CatalogContentKind
  locale: string
  limit: number
  status?: CatalogMovieStatus
  q?: string
  cursor?: string
}): Promise<{
  data: AdminCatalogContentSummary[]
  page: { limit: number; nextCursor: string | null }
}> {
  const query = new URLSearchParams({
    kind: input.kind,
    locale: input.locale,
    limit: String(input.limit),
  })
  if (input.status) query.set('status', input.status)
  if (input.q) query.set('q', input.q)
  if (input.cursor) query.set('cursor', input.cursor)
  return adminApiRequest(`/api/v1/admin/catalog/content?${query.toString()}`)
}

export async function readAdminCatalogContent(
  id: string,
): Promise<{ data: AdminCatalogContentDetail }> {
  return adminApiRequest(`/api/v1/admin/catalog/content/${encodeURIComponent(id)}`)
}

export async function readAdminCatalogContentAudit(
  id: string,
): Promise<{ data: AdminCatalogAuditEvent[] }> {
  return adminApiRequest(`/api/v1/admin/catalog/content/${encodeURIComponent(id)}/audit`)
}

export async function createAdminCatalogContentDraft(
  input: AdminCatalogContentDraftInput,
): Promise<{ data: AdminCatalogContentDetail }> {
  return sendAdminMutation('/api/v1/admin/catalog/content', { method: 'POST', body: input })
}

export async function updateAdminCatalogContentDraft(
  id: string,
  input: AdminCatalogContentDraftUpdate,
): Promise<{ data: AdminCatalogContentDetail }> {
  return sendAdminMutation(`/api/v1/admin/catalog/content/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
  })
}

export async function transitionAdminCatalogContent(
  id: string,
  command: AdminCatalogWorkflowCommand,
): Promise<{ data: AdminCatalogContentDetail }> {
  return sendAdminMutation(`/api/v1/admin/catalog/content/${encodeURIComponent(id)}/commands`, {
    method: 'POST',
    body: command,
  })
}

export async function createAdminCatalogContentVersion(
  id: string,
  command: AdminCatalogVersionCommand,
): Promise<{ data: AdminCatalogContentDetail }> {
  return sendAdminMutation(`/api/v1/admin/catalog/content/${encodeURIComponent(id)}/versions`, {
    method: 'POST',
    body: command,
  })
}

export async function uploadAdminCatalogContentArtwork(
  id: string,
  file: File,
  metadata: AdminCatalogMediaUploadMetadata,
): Promise<{ data: AdminCatalogMediaAsset }> {
  return uploadAdminCatalogMedia(
    `/api/v1/admin/catalog/content/${encodeURIComponent(id)}/artwork`,
    file,
    metadata,
  )
}

export async function reviewAdminCatalogMediaRights(
  assetId: string,
  command: AdminCatalogMediaRightsCommand,
): Promise<{ data: AdminCatalogMediaAsset }> {
  return sendAdminMutation(`/api/v1/admin/catalog/media/${encodeURIComponent(assetId)}/rights`, {
    method: 'POST',
    body: command,
  })
}

export async function unlinkAdminCatalogMovieArtwork(
  recordId: string,
  assetId: string,
  command: AdminCatalogMediaUnlinkCommand,
): Promise<{ data: { unlinked: true } }> {
  return sendAdminMutation(
    `/api/v1/admin/catalog/movies/${encodeURIComponent(recordId)}/artwork/${encodeURIComponent(assetId)}/unlink`,
    { method: 'POST', body: command },
  )
}

export async function unlinkAdminCatalogContentArtwork(
  recordId: string,
  assetId: string,
  command: AdminCatalogMediaUnlinkCommand,
): Promise<{ data: { unlinked: true } }> {
  return sendAdminMutation(
    `/api/v1/admin/catalog/content/${encodeURIComponent(recordId)}/artwork/${encodeURIComponent(assetId)}/unlink`,
    { method: 'POST', body: command },
  )
}

async function uploadAdminCatalogMedia(
  route: string,
  file: File,
  metadata: AdminCatalogMediaUploadMetadata,
): Promise<{ data: AdminCatalogMediaAsset }> {
  return adminApiRequest(route, {
    method: 'POST',
    headers: {
      'Content-Type': file.type,
      'Idempotency-Key': createIdempotencyKey(),
      'X-Catalog-Media-Metadata': JSON.stringify(metadata),
    },
    body: file,
    cache: 'no-store',
  })
}

export async function listAdminCinemaVenues(input: {
  limit: number
  citySlug?: string
  status?: CatalogMovieStatus
  q?: string
  cursor?: string
}): Promise<{
  data: AdminCinemaVenueSummary[]
  page: { limit: number; nextCursor: string | null }
}> {
  const query = new URLSearchParams({ limit: String(input.limit) })
  if (input.citySlug) query.set('citySlug', input.citySlug)
  if (input.status) query.set('status', input.status)
  if (input.q) query.set('q', input.q)
  if (input.cursor) query.set('cursor', input.cursor)
  return adminApiRequest(`/api/v1/admin/cinema/venues?${query.toString()}`)
}

export async function readAdminCinemaVenue(id: string): Promise<{ data: AdminCinemaVenueDetail }> {
  return adminApiRequest(`/api/v1/admin/cinema/venues/${encodeURIComponent(id)}`)
}

export async function listAdminCinemaSchedules(input: {
  date: string
  limit: number
  citySlug?: string
  venueSlug?: string
  movieSlug?: string
  status?: CatalogMovieStatus
  salesState?: 'open' | 'closed' | 'cancelled'
  cursor?: string
}): Promise<{
  data: AdminCinemaScheduleSummary[]
  page: { limit: number; nextCursor: string | null }
}> {
  const query = new URLSearchParams({ date: input.date, limit: String(input.limit) })
  if (input.citySlug) query.set('citySlug', input.citySlug)
  if (input.venueSlug) query.set('venueSlug', input.venueSlug)
  if (input.movieSlug) query.set('movieSlug', input.movieSlug)
  if (input.status) query.set('status', input.status)
  if (input.salesState) query.set('salesState', input.salesState)
  if (input.cursor) query.set('cursor', input.cursor)
  return adminApiRequest(`/api/v1/admin/cinema/schedules?${query.toString()}`)
}

export async function readAdminCinemaSchedule(
  id: string,
): Promise<{ data: AdminCinemaScheduleSummary }> {
  return adminApiRequest(`/api/v1/admin/cinema/schedules/${encodeURIComponent(id)}`)
}

export async function listAdminCinemaPricingRules(input: {
  limit: number
  venueSlug?: string
  status?: CatalogMovieStatus
  q?: string
  cursor?: string
}): Promise<{
  data: AdminCinemaPricingSummary[]
  page: { limit: number; nextCursor: string | null }
}> {
  const query = new URLSearchParams({ limit: String(input.limit) })
  if (input.venueSlug) query.set('venueSlug', input.venueSlug)
  if (input.status) query.set('status', input.status)
  if (input.q) query.set('q', input.q)
  if (input.cursor) query.set('cursor', input.cursor)
  return adminApiRequest(`/api/v1/admin/cinema/pricing-rules?${query.toString()}`)
}

export async function listAdminBookingConcessions(input: {
  locale: string
  limit: number
  cursor?: string
}): Promise<{
  data: AdminBookingConcession[]
  page: { limit: number; nextCursor: string | null }
}> {
  const query = new URLSearchParams({ locale: input.locale, limit: String(input.limit) })
  if (input.cursor) query.set('cursor', input.cursor)
  return adminApiRequest(`/api/v1/admin/booking/concessions?${query.toString()}`)
}

export async function listAdminBookingPromotions(input: {
  locale: string
  limit: number
  cursor?: string
}): Promise<{
  data: AdminBookingPromotion[]
  page: { limit: number; nextCursor: string | null }
}> {
  const query = new URLSearchParams({ locale: input.locale, limit: String(input.limit) })
  if (input.cursor) query.set('cursor', input.cursor)
  return adminApiRequest(`/api/v1/admin/booking/promotions?${query.toString()}`)
}

export async function listAdminRetailProducts(input: {
  limit: number
  q?: string
  cursor?: string
}): Promise<{ data: AdminRetailProduct[]; page: { limit: number; nextCursor: string | null } }> {
  const query = new URLSearchParams({ limit: String(input.limit) })
  if (input.q) query.set('q', input.q)
  if (input.cursor) query.set('cursor', input.cursor)
  return adminApiRequest(`/api/v1/admin/retail/products?${query.toString()}`)
}

export async function readAdminRetailProduct(slug: string): Promise<{ data: AdminRetailProduct }> {
  return adminApiRequest(`/api/v1/admin/retail/products/${encodeURIComponent(slug)}`)
}

export async function listAdminPaymentAttempts(input: {
  limit: number
  status?: AdminPaymentAttemptStatus
  cursor?: string
}): Promise<{ data: AdminPaymentAttempt[]; page: { limit: number; nextCursor: string | null } }> {
  const query = new URLSearchParams({ limit: String(input.limit) })
  if (input.status) query.set('status', input.status)
  if (input.cursor) query.set('cursor', input.cursor)
  return adminApiRequest(`/api/v1/admin/payments/attempts?${query.toString()}`)
}

export async function readAdminPaymentAttempt(id: string): Promise<{ data: AdminPaymentAttempt }> {
  return adminApiRequest(`/api/v1/admin/payments/attempts/${encodeURIComponent(id)}`)
}

function isAdminPermission(value: unknown): value is AdminPermission {
  return typeof value === 'string' && adminPermissions.includes(value as AdminPermission)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
