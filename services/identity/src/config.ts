import { readRuntimeConfig, type RuntimeConfig } from '@cineverse/http'

export interface IdentityConfig {
  runtime: RuntimeConfig
  supabaseUrl: string
  supabasePublishableKey: string
  sessionCookieKey: Uint8Array
  internalServiceToken: string
  starsServiceToken: string
  staffServiceToken: string
  siteUrl: string
  identityDatabaseUrl: string
  consentPolicyVersions: Record<'terms' | 'privacy' | 'marketing', string | undefined>
  sessionCookieName: string
  csrfCookieName: string
}

export function readIdentityConfig(): IdentityConfig {
  const runtime = readRuntimeConfig('identity', 3101)
  const supabaseUrl = required('SUPABASE_URL')
  const supabasePublishableKey = required('SUPABASE_PUBLISHABLE_KEY')
  const sessionCookieSecret = required('SESSION_COOKIE_SECRET')
  const internalServiceToken = required('INTERNAL_SERVICE_TOKEN')
  const starsServiceToken = required('IDENTITY_STARS_SERVICE_TOKEN')
  const staffServiceToken = required('IDENTITY_STAFF_SERVICE_TOKEN')
  const identityDatabaseUrl = required('IDENTITY_DATABASE_URL')
  const siteUrl = readSiteUrl()

  validateSupabaseUrl(supabaseUrl, runtime.environment === 'production')
  validateUrl(identityDatabaseUrl, 'IDENTITY_DATABASE_URL', false, ['postgres:', 'postgresql:'])

  if (internalServiceToken.length < 32) {
    throw new Error('INTERNAL_SERVICE_TOKEN must be at least 32 characters')
  }
  if (starsServiceToken.length < 32) {
    throw new Error('IDENTITY_STARS_SERVICE_TOKEN must be at least 32 characters')
  }
  if (staffServiceToken.length < 32) {
    throw new Error('IDENTITY_STAFF_SERVICE_TOKEN must be at least 32 characters')
  }
  if (new Set([internalServiceToken, starsServiceToken, staffServiceToken]).size !== 3) {
    throw new Error('Identity service tokens must be distinct')
  }
  if (!runtime.corsOrigins.includes(siteUrl)) {
    throw new Error('SITE_URL must also appear in CORS_ORIGINS')
  }

  const sessionCookieKey = Buffer.from(sessionCookieSecret, 'base64')
  if (
    sessionCookieKey.length !== 32 ||
    sessionCookieKey.toString('base64') !== sessionCookieSecret
  ) {
    throw new Error('SESSION_COOKIE_SECRET must be base64 for exactly 32 random bytes')
  }

  const cookiePrefix = runtime.environment === 'production' ? '__Host-' : ''
  return {
    runtime,
    supabaseUrl: supabaseUrl.replace(/\/$/, ''),
    supabasePublishableKey,
    sessionCookieKey,
    internalServiceToken,
    starsServiceToken,
    staffServiceToken,
    siteUrl,
    identityDatabaseUrl,
    consentPolicyVersions: {
      terms: optional('CONSENT_TERMS_VERSION'),
      privacy: optional('CONSENT_PRIVACY_VERSION'),
      marketing: optional('CONSENT_MARKETING_VERSION'),
    },
    sessionCookieName: `${cookiePrefix}cv-session`,
    csrfCookieName: `${cookiePrefix}cv-csrf`,
  }
}

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} is required`)
  return value
}

function optional(name: string): string | undefined {
  const value = process.env[name]?.trim()
  return value || undefined
}

function readSiteUrl(): string {
  const siteUrl = required('SITE_URL')
  let parsed: URL
  try {
    parsed = new URL(siteUrl)
  } catch {
    throw new Error('SITE_URL must be an absolute HTTP(S) origin')
  }
  if (
    !['http:', 'https:'].includes(parsed.protocol) ||
    parsed.origin !== siteUrl ||
    parsed.username ||
    parsed.password
  ) {
    throw new Error('SITE_URL must be an absolute HTTP(S) origin without credentials or a path')
  }
  return parsed.origin
}

function validateUrl(
  value: string,
  name: string,
  requireHttps: boolean,
  protocols: string[] = ['http:', 'https:'],
): void {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error(`${name} must be an absolute URL`)
  }
  if (!protocols.includes(parsed.protocol) || (requireHttps && parsed.protocol !== 'https:')) {
    throw new Error(`${name} uses an unsupported URL protocol`)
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
