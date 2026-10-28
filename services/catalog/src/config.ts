import { readRuntimeConfig, type RuntimeConfig } from '@cineverse/http'

export interface CatalogConfig {
  runtime: RuntimeConfig
  databaseUrl: string
  supabaseUrl: string
  supabasePublishableKey: string
  serviceToken: string
  identityServiceUrl: string
  identityStaffServiceToken: string
}

export function readCatalogConfig(): CatalogConfig {
  const runtime = readRuntimeConfig('catalog', 3102)
  const databaseUrl = required('CATALOG_DATABASE_URL')
  const supabaseUrl = required('SUPABASE_URL')
  const supabasePublishableKey = required('SUPABASE_PUBLISHABLE_KEY')
  const serviceToken = required('CATALOG_SERVICE_TOKEN')
  const identityServiceUrl = required('IDENTITY_SERVICE_URL')
  const identityStaffServiceToken = required('IDENTITY_STAFF_SERVICE_TOKEN')

  validateUrl(databaseUrl, 'CATALOG_DATABASE_URL', ['postgres:', 'postgresql:'])
  validateUrl(
    supabaseUrl,
    'SUPABASE_URL',
    ['http:', 'https:'],
    runtime.environment === 'production',
  )
  if (serviceToken.length < 32) {
    throw new Error('CATALOG_SERVICE_TOKEN must be at least 32 characters')
  }
  validateIdentityServiceUrl(identityServiceUrl, runtime.environment === 'production')
  if (identityStaffServiceToken.length < 32 || identityStaffServiceToken === serviceToken) {
    throw new Error('IDENTITY_STAFF_SERVICE_TOKEN must be distinct and at least 32 characters')
  }

  return {
    runtime,
    databaseUrl,
    supabaseUrl: supabaseUrl.replace(/\/$/, ''),
    supabasePublishableKey,
    serviceToken,
    identityServiceUrl: new URL(identityServiceUrl).origin,
    identityStaffServiceToken,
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
    parsed.pathname !== '/' ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    (requireHttps && parsed.protocol !== 'https:')
  ) {
    throw new Error('IDENTITY_SERVICE_URL must be a private HTTP(S) origin')
  }
}

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} is required`)
  return value
}

function validateUrl(value: string, name: string, protocols: string[], requireHttps = false): void {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error(`${name} must be an absolute URL`)
  }
  const invalidSupabaseOrigin =
    name === 'SUPABASE_URL' &&
    (parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== '/')
  if (
    !protocols.includes(parsed.protocol) ||
    (requireHttps && parsed.protocol !== 'https:') ||
    invalidSupabaseOrigin
  ) {
    throw new Error(`${name} uses an unsupported URL`)
  }
}
