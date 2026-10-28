import { PublicApiError, publicApiRequest } from './client'
import { createIdempotencyKey } from './public-api'

export const adminPermissions = [
  'support.cases.read',
  'support.cases.manage',
  'support.cases.notes',
  'catalog.content.edit',
  'cinema.venues.manage',
  'cinema.pricing.manage',
  'booking.inventory.manage',
  'booking.offers.manage',
] as const

export type AdminPermission = (typeof adminPermissions)[number]
export type SupportCaseStatus = 'new' | 'in_progress' | 'resolved' | 'spam'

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

async function adminApiRequest<T>(route: string, init?: RequestInit): Promise<T> {
  try {
    return await publicApiRequest<T>(route, init)
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('cineverse:admin-session-expired'))
    }
    throw error
  }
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
  return adminApiRequest(`/api/v1/admin/support/cases/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export async function addAdminSupportCaseNote(
  id: string,
  note: string,
  idempotencyKey = createIdempotencyKey(),
): Promise<void> {
  await adminApiRequest(`/api/v1/admin/support/cases/${encodeURIComponent(id)}/notes`, {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify({ note }),
  })
}

function isAdminPermission(value: unknown): value is AdminPermission {
  return typeof value === 'string' && adminPermissions.includes(value as AdminPermission)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
