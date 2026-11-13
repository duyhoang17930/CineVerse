import type {
  AdminCinemaAuditEvent,
  AdminCinemaAuditorium,
  AdminCinemaAuditoriumInput,
  AdminCinemaCity,
  AdminCinemaCityInput,
  AdminCinemaEntity,
  AdminCinemaFacility,
  AdminCinemaMediaUpdate,
  AdminCinemaLayoutDetail,
  AdminCinemaLayoutSpec,
  AdminCinemaOverview,
  AdminCinemaPriceRule,
  AdminCinemaPriceRuleInput,
  AdminCinemaSalesState,
  AdminCinemaSession,
  AdminCinemaSessionAction,
  AdminCinemaSessionInput,
  AdminCinemaStatus,
  AdminCinemaTicketClass,
  AdminCinemaTicketClassInput,
  AdminCinemaVenueInput,
  AdminCinemaVenueManage,
  AdminCinemaWorkflowAction,
} from '@cineverse/contracts'
import { adminApiRequest, sendAdminMutation } from './admin'
import { createIdempotencyKey } from './public-api'

export type {
  AdminCinemaAuditEvent,
  AdminCinemaAuditorium,
  AdminCinemaCity,
  AdminCinemaFacility,
  AdminCinemaLayoutDetail,
  AdminCinemaLayoutSpec,
  AdminCinemaOverview,
  AdminCinemaPriceRule,
  AdminCinemaPriceRuleInput,
  AdminCinemaSalesState,
  AdminCinemaSession,
  AdminCinemaSessionAction,
  AdminCinemaSessionInput,
  AdminCinemaStatus,
  AdminCinemaTicketClass,
  AdminCinemaVenueInput,
  AdminCinemaVenueManage,
  AdminCinemaWorkflowAction,
}

const base = '/api/v1/admin/cinema'

type Page<T> = { data: T[]; page: { limit: number; nextCursor: string | null } }
type One<T> = { data: T }

function query(input: Record<string, string | number | undefined | null>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const encoded = params.toString()
  return encoded ? `?${encoded}` : ''
}

const id = (value: string) => encodeURIComponent(value)

/* ------------------------------------------------------------------ reads */

export function readAdminCinemaOverview(): Promise<One<AdminCinemaOverview>> {
  return adminApiRequest(`${base}/overview`)
}

export function listAdminCinemaCities(
  input: { status?: AdminCinemaStatus; q?: string; cursor?: string; limit?: number } = {},
): Promise<Page<AdminCinemaCity>> {
  return adminApiRequest(`${base}/cities${query({ limit: 50, ...input })}`)
}

export function listAdminCinemaFacilities(): Promise<{ data: AdminCinemaFacility[] }> {
  return adminApiRequest(`${base}/facilities`)
}

export function readAdminCinemaVenueManage(venueId: string): Promise<One<AdminCinemaVenueManage>> {
  return adminApiRequest(`${base}/venues/${id(venueId)}/manage`)
}

export function readAdminCinemaLayout(layoutId: string): Promise<One<AdminCinemaLayoutDetail>> {
  return adminApiRequest(`${base}/layouts/${id(layoutId)}`)
}

export function listAdminCinemaSessions(input: {
  from: string
  to: string
  venueId?: string
  auditoriumId?: string
  movieSlug?: string
  status?: AdminCinemaStatus
  salesState?: AdminCinemaSalesState
  cursor?: string
  limit?: number
}): Promise<Page<AdminCinemaSession>> {
  return adminApiRequest(`${base}/sessions${query({ limit: 200, ...input })}`)
}

export function readAdminCinemaSession(sessionId: string): Promise<One<AdminCinemaSession>> {
  return adminApiRequest(`${base}/sessions/${id(sessionId)}`)
}

export function listAdminCinemaTicketClasses(
  input: { status?: AdminCinemaStatus; locale?: string; cursor?: string; limit?: number } = {},
): Promise<Page<AdminCinemaTicketClass>> {
  return adminApiRequest(`${base}/ticket-classes${query({ limit: 50, ...input })}`)
}

export function listAdminCinemaPriceRules(
  input: {
    venueId?: string
    ticketClassId?: string
    status?: AdminCinemaStatus
    dayOfWeek?: number
    q?: string
    cursor?: string
    limit?: number
  } = {},
): Promise<Page<AdminCinemaPriceRule>> {
  return adminApiRequest(`${base}/price-rules${query({ limit: 25, ...input })}`)
}

export function listAdminCinemaAudit(
  entityType: AdminCinemaEntity,
  entityId: string,
): Promise<{ data: AdminCinemaAuditEvent[] }> {
  return adminApiRequest(`${base}/audit${query({ entityType, entityId })}`)
}

/* ----------------------------------------------------------------- writes */

type WorkflowBody = { action: AdminCinemaWorkflowAction; expectedUpdatedAt: string; reasonCode?: string }
type Deleted = One<{ id: string; deleted: true }>

const post = <T>(route: string, body: unknown) => sendAdminMutation<T>(route, { method: 'POST', body })
const patch = <T>(route: string, body: unknown) => sendAdminMutation<T>(route, { method: 'PATCH', body })
const remove = (route: string, expectedUpdatedAt: string) =>
  sendAdminMutation<Deleted>(route, { method: 'DELETE', body: { expectedUpdatedAt } })

// Cities
export const createAdminCinemaCity = (input: AdminCinemaCityInput) =>
  post<One<AdminCinemaCity>>(`${base}/cities`, input)
export const updateAdminCinemaCity = (
  cityId: string,
  input: AdminCinemaCityInput,
  expectedUpdatedAt: string,
) => patch<One<AdminCinemaCity>>(`${base}/cities/${id(cityId)}`, { ...input, expectedUpdatedAt })
export const commandAdminCinemaCity = (cityId: string, body: WorkflowBody) =>
  post<One<AdminCinemaCity>>(`${base}/cities/${id(cityId)}/commands`, body)
export const deleteAdminCinemaCity = (cityId: string, expectedUpdatedAt: string) =>
  remove(`${base}/cities/${id(cityId)}`, expectedUpdatedAt)

// Venues
export const createAdminCinemaVenue = (input: AdminCinemaVenueInput) =>
  post<One<AdminCinemaVenueManage>>(`${base}/venues`, input)
export const updateAdminCinemaVenue = (
  venueId: string,
  input: AdminCinemaVenueInput,
  expectedUpdatedAt: string,
) =>
  patch<One<AdminCinemaVenueManage>>(`${base}/venues/${id(venueId)}`, {
    ...input,
    expectedUpdatedAt,
  })
export const commandAdminCinemaVenue = (venueId: string, body: WorkflowBody) =>
  post<One<AdminCinemaVenueManage>>(`${base}/venues/${id(venueId)}/commands`, body)
export const deleteAdminCinemaVenue = (venueId: string, expectedUpdatedAt: string) =>
  remove(`${base}/venues/${id(venueId)}`, expectedUpdatedAt)

// Auditoriums
export const createAdminCinemaAuditorium = (venueId: string, input: AdminCinemaAuditoriumInput) =>
  post<One<AdminCinemaAuditorium>>(`${base}/venues/${id(venueId)}/auditoriums`, input)
export const updateAdminCinemaAuditorium = (
  auditoriumId: string,
  input: AdminCinemaAuditoriumInput,
  expectedUpdatedAt: string,
) =>
  patch<One<AdminCinemaAuditorium>>(`${base}/auditoriums/${id(auditoriumId)}`, {
    ...input,
    expectedUpdatedAt,
  })
export const commandAdminCinemaAuditorium = (auditoriumId: string, body: WorkflowBody) =>
  post<One<AdminCinemaAuditorium>>(`${base}/auditoriums/${id(auditoriumId)}/commands`, body)
export const deleteAdminCinemaAuditorium = (auditoriumId: string, expectedUpdatedAt: string) =>
  remove(`${base}/auditoriums/${id(auditoriumId)}`, expectedUpdatedAt)

// Seat layouts
export const createAdminCinemaLayout = (auditoriumId: string, spec: AdminCinemaLayoutSpec) =>
  post<One<AdminCinemaLayoutDetail>>(`${base}/auditoriums/${id(auditoriumId)}/layouts`, { spec })
export const updateAdminCinemaLayout = (
  layoutId: string,
  spec: AdminCinemaLayoutSpec,
  expectedUpdatedAt: string,
) =>
  patch<One<AdminCinemaLayoutDetail>>(`${base}/layouts/${id(layoutId)}`, {
    spec,
    expectedUpdatedAt,
  })
export const commandAdminCinemaLayout = (layoutId: string, body: WorkflowBody) =>
  post<One<AdminCinemaLayoutDetail>>(`${base}/layouts/${id(layoutId)}/commands`, body)
export const deleteAdminCinemaLayout = (layoutId: string, expectedUpdatedAt: string) =>
  remove(`${base}/layouts/${id(layoutId)}`, expectedUpdatedAt)

// Sessions
export const createAdminCinemaSession = (input: AdminCinemaSessionInput) =>
  post<One<AdminCinemaSession>>(`${base}/sessions`, input)
export const updateAdminCinemaSession = (
  sessionId: string,
  session: AdminCinemaSessionInput,
  expectedUpdatedAt: string,
) =>
  patch<One<AdminCinemaSession>>(`${base}/sessions/${id(sessionId)}`, {
    session,
    expectedUpdatedAt,
  })
export const commandAdminCinemaSession = (
  sessionId: string,
  body: { action: AdminCinemaSessionAction; expectedUpdatedAt: string; reasonCode?: string },
) => post<One<AdminCinemaSession>>(`${base}/sessions/${id(sessionId)}/commands`, body)
export const deleteAdminCinemaSession = (sessionId: string, expectedUpdatedAt: string) =>
  remove(`${base}/sessions/${id(sessionId)}`, expectedUpdatedAt)

// Ticket classes
export const createAdminCinemaTicketClass = (input: AdminCinemaTicketClassInput) =>
  post<One<AdminCinemaTicketClass>>(`${base}/ticket-classes`, input)
export const updateAdminCinemaTicketClass = (
  ticketClassId: string,
  input: AdminCinemaTicketClassInput,
  expectedUpdatedAt: string,
) =>
  patch<One<AdminCinemaTicketClass>>(`${base}/ticket-classes/${id(ticketClassId)}`, {
    ...input,
    expectedUpdatedAt,
  })
export const commandAdminCinemaTicketClass = (ticketClassId: string, body: WorkflowBody) =>
  post<One<AdminCinemaTicketClass>>(`${base}/ticket-classes/${id(ticketClassId)}/commands`, body)
export const deleteAdminCinemaTicketClass = (ticketClassId: string, expectedUpdatedAt: string) =>
  remove(`${base}/ticket-classes/${id(ticketClassId)}`, expectedUpdatedAt)

// Price rules
export const createAdminCinemaPriceRule = (input: AdminCinemaPriceRuleInput) =>
  post<One<AdminCinemaPriceRule>>(`${base}/price-rules`, input)
export const updateAdminCinemaPriceRule = (
  ruleId: string,
  rule: AdminCinemaPriceRuleInput,
  expectedUpdatedAt: string,
) =>
  patch<One<AdminCinemaPriceRule>>(`${base}/price-rules/${id(ruleId)}`, {
    rule,
    expectedUpdatedAt,
  })
export const commandAdminCinemaPriceRule = (ruleId: string, body: WorkflowBody) =>
  post<One<AdminCinemaPriceRule>>(`${base}/price-rules/${id(ruleId)}/commands`, body)
export const reviseAdminCinemaPriceRule = (ruleId: string, expectedUpdatedAt: string) =>
  post<One<AdminCinemaPriceRule>>(`${base}/price-rules/${id(ruleId)}/revisions`, {
    expectedUpdatedAt,
  })
export const deleteAdminCinemaPriceRule = (ruleId: string, expectedUpdatedAt: string) =>
  remove(`${base}/price-rules/${id(ruleId)}`, expectedUpdatedAt)

// Venue gallery
export type {
  AdminCinemaGalleryImage,
  AdminCinemaGalleryUploadMetadata,
  AdminCinemaMediaUpdate,
  AdminCinemaRightsStatus,
} from '@cineverse/contracts'

export function uploadAdminCinemaGalleryImage(
  venueId: string,
  file: File,
  metadata: { altText: string; rightsOwner?: string | null; licenseReference?: string | null },
): Promise<One<AdminCinemaVenueManage>> {
  // Metadata travels in the query string: custom request headers are not CORS-allowed.
  const search = query({
    altText: metadata.altText,
    rightsOwner: metadata.rightsOwner ?? undefined,
    licenseReference: metadata.licenseReference ?? undefined,
  })
  return adminApiRequest(`${base}/venues/${id(venueId)}/gallery${search}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type, 'Idempotency-Key': createIdempotencyKey() },
    body: file,
    cache: 'no-store',
  })
}
export const updateAdminCinemaGalleryMedia = (assetId: string, input: AdminCinemaMediaUpdate) =>
  patch<One<AdminCinemaVenueManage>>(`${base}/media/${id(assetId)}`, input)
export const reorderAdminCinemaGallery = (venueId: string, assetIds: string[]) =>
  post<One<AdminCinemaVenueManage>>(`${base}/venues/${id(venueId)}/gallery/order`, { assetIds })
