import { adminApiRequest } from './admin'
import type {
  AdminCatalogOverviewResponse,
  AdminPaymentsOverviewResponse,
  AdminSupportOverviewResponse,
} from '@cineverse/contracts'

/** Catalog monitoring summary (requires catalog.content.read). */
export function readAdminCatalogOverview(): Promise<AdminCatalogOverviewResponse> {
  return adminApiRequest<AdminCatalogOverviewResponse>('/api/v1/admin/overview/catalog')
}

/** Payment attempt monitoring summary (requires payments.reconciliation.read). */
export function readAdminPaymentsOverview(): Promise<AdminPaymentsOverviewResponse> {
  return adminApiRequest<AdminPaymentsOverviewResponse>('/api/v1/admin/overview/payments')
}

/** Support queue monitoring summary (requires support.cases.read). */
export function readAdminSupportOverview(): Promise<AdminSupportOverviewResponse> {
  return adminApiRequest<AdminSupportOverviewResponse>('/api/v1/admin/overview/support')
}
