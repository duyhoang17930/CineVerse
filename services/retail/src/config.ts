import { readRuntimeConfig, type RuntimeConfig } from '@cineverse/http'

export interface RetailConfig {
  runtime: RuntimeConfig
  databaseUrl: string
  supabaseUrl: string
  supabasePublishableKey: string
  serviceToken: string
  identityServiceUrl: string
  identityStaffServiceToken: string
  orderTtlSeconds: number
}

export function readRetailConfig(): RetailConfig {
  const runtime = readRuntimeConfig('retail', 3106)
  const databaseUrl = required('RETAIL_DATABASE_URL')
  const supabaseUrl = required('SUPABASE_URL')
  const supabasePublishableKey = required('SUPABASE_PUBLISHABLE_KEY')
  const serviceToken = required('RETAIL_SERVICE_TOKEN')
  const identityServiceUrl = required('IDENTITY_SERVICE_URL')
  const identityStaffServiceToken = required('IDENTITY_STAFF_SERVICE_TOKEN')
  const configuredTtl = process.env.RETAIL_ORDER_TTL_SECONDS?.trim()
  const orderTtlSeconds = configuredTtl ? Number(configuredTtl) : 900

  validateUrl(databaseUrl)
  validateSupabaseUrl(supabaseUrl, runtime.environment === 'production')
  if (serviceToken.length < 32)
    throw new Error('RETAIL_SERVICE_TOKEN must be at least 32 characters')
  validateIdentityServiceUrl(identityServiceUrl, runtime.environment === 'production')
  if (identityStaffServiceToken.length < 32 || identityStaffServiceToken === serviceToken) {
    throw new Error('IDENTITY_STAFF_SERVICE_TOKEN must be distinct and at least 32 characters')
  }
  if (!Number.isInteger(orderTtlSeconds) || orderTtlSeconds < 60 || orderTtlSeconds > 3600) {
    throw new Error('RETAIL_ORDER_TTL_SECONDS must be between 60 and 3600')
  }
  if (runtime.environment === 'production' && !configuredTtl) {
    throw new Error('RETAIL_ORDER_TTL_SECONDS must be explicitly set in production')
  }
  return {
    runtime,
    databaseUrl,
    supabaseUrl: supabaseUrl.replace(/\/$/, ''),
    supabasePublishableKey,
    serviceToken,
    identityServiceUrl: new URL(identityServiceUrl).origin,
    identityStaffServiceToken,
    orderTtlSeconds,
  }
}

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(name + ' is required')
  return value
}

function validateUrl(value: string): void {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error('RETAIL_DATABASE_URL must be an absolute URL')
  }
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error('RETAIL_DATABASE_URL must use the postgres protocol')
  }
}

function validateSupabaseUrl(value: string, requireHttps: boolean): void {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error('SUPABASE_URL must be an absolute URL')
  }
  if (
    !['http:', 'https:'].includes(parsed.protocol) ||
    (requireHttps && parsed.protocol !== 'https:') ||
    parsed.pathname !== '/' ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error('SUPABASE_URL must be an HTTP(S) origin without credentials or a path')
  }
}

function validateIdentityServiceUrl(value: string, requireHttps: boolean): void {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error('IDENTITY_SERVICE_URL must be an absolute URL')
  }
  if (
    !['http:', 'https:'].includes(parsed.protocol) ||
    (requireHttps && parsed.protocol !== 'https:') ||
    parsed.pathname !== '/' ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error('IDENTITY_SERVICE_URL must be an HTTP(S) origin without credentials or a path')
  }
}
