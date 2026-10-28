import { readRuntimeConfig, type RuntimeConfig } from '@cineverse/http'

export interface GatewayConfig {
  runtime: RuntimeConfig
  identityServiceUrl: string
  internalServiceToken: string
  identityStaffServiceToken: string
  supportStaffServiceToken: string
  sessionCookieName: string
  csrfCookieName: string
  services: {
    catalog: ServiceTarget
    cinema: ServiceTarget
    booking: ServiceTarget
    payments: ServiceTarget
    retail: ServiceTarget
    support: ServiceTarget
  }
}

export interface ServiceTarget {
  url: string
  token: string
}

export function readGatewayConfig(): GatewayConfig {
  const runtime = readRuntimeConfig('gateway', 3000, true)
  const identityServiceUrl = required('IDENTITY_SERVICE_URL')
  const internalServiceToken = required('INTERNAL_SERVICE_TOKEN')
  const identityStaffServiceToken = required('IDENTITY_STAFF_SERVICE_TOKEN')
  const supportStaffServiceToken = required('SUPPORT_STAFF_SERVICE_TOKEN')
  const services = {
    catalog: serviceTarget('CATALOG_SERVICE_URL', 'CATALOG_SERVICE_TOKEN', runtime),
    cinema: serviceTarget('CINEMA_SERVICE_URL', 'CINEMA_SERVICE_TOKEN', runtime),
    booking: serviceTarget('BOOKING_SERVICE_URL', 'BOOKING_SERVICE_TOKEN', runtime),
    payments: serviceTarget('PAYMENTS_SERVICE_URL', 'PAYMENTS_SERVICE_TOKEN', runtime),
    retail: serviceTarget('RETAIL_SERVICE_URL', 'RETAIL_SERVICE_TOKEN', runtime),
    support: serviceTarget('SUPPORT_SERVICE_URL', 'SUPPORT_SERVICE_TOKEN', runtime),
  }

  let parsed: URL
  try {
    parsed = new URL(identityServiceUrl)
  } catch {
    throw new Error('IDENTITY_SERVICE_URL must be an absolute URL')
  }
  if (
    !['http:', 'https:'].includes(parsed.protocol) ||
    parsed.pathname !== '/' ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    (runtime.environment === 'production' && parsed.protocol !== 'https:')
  ) {
    throw new Error('IDENTITY_SERVICE_URL must use a private HTTP(S) origin')
  }
  if (internalServiceToken.length < 32) {
    throw new Error('INTERNAL_SERVICE_TOKEN must be at least 32 characters')
  }
  if (identityStaffServiceToken.length < 32) {
    throw new Error('IDENTITY_STAFF_SERVICE_TOKEN must be at least 32 characters')
  }
  if (identityStaffServiceToken === internalServiceToken) {
    throw new Error('IDENTITY_STAFF_SERVICE_TOKEN must be distinct from INTERNAL_SERVICE_TOKEN')
  }
  if (supportStaffServiceToken.length < 32) {
    throw new Error('SUPPORT_STAFF_SERVICE_TOKEN must be at least 32 characters')
  }
  if (
    new Set([
      supportStaffServiceToken,
      services.support.token,
      identityStaffServiceToken,
      internalServiceToken,
    ]).size !== 4
  ) {
    throw new Error('Gateway and staff service tokens must be distinct')
  }

  const cookiePrefix = runtime.environment === 'production' ? '__Host-' : ''
  return {
    runtime,
    identityServiceUrl: parsed.origin,
    internalServiceToken,
    identityStaffServiceToken,
    supportStaffServiceToken,
    sessionCookieName: `${cookiePrefix}cv-session`,
    csrfCookieName: `${cookiePrefix}cv-csrf`,
    services,
  }
}

function serviceTarget(urlName: string, tokenName: string, runtime: RuntimeConfig): ServiceTarget {
  const url = required(urlName)
  const token = required(tokenName)
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error(urlName + ' must be an absolute URL')
  }
  if (
    !['http:', 'https:'].includes(parsed.protocol) ||
    parsed.pathname !== '/' ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    (runtime.environment === 'production' && parsed.protocol !== 'https:')
  ) {
    throw new Error(urlName + ' must use a private HTTP(S) origin')
  }
  if (token.length < 32) throw new Error(tokenName + ' must be at least 32 characters')
  return { url: parsed.origin, token }
}

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} is required`)
  return value
}
