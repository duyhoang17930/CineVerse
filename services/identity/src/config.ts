import { readRuntimeConfig, type RuntimeConfig } from '@cineverse/http'

export interface IdentityConfig {
  runtime: RuntimeConfig
  sessionCookieKey: Uint8Array
  internalServiceToken: string
  starsServiceToken: string
  staffServiceToken: string
  siteUrl: string
  identityDatabaseUrl: string
  emailConfirmationRequired: boolean
  smtpUrl?: string
  authEmailFrom: string
  consentPolicyVersions: Record<'terms' | 'privacy' | 'marketing', string | undefined>
  sessionCookieName: string
  csrfCookieName: string
}

export function readIdentityConfig(): IdentityConfig {
  const runtime = readRuntimeConfig('identity', 3101)
  const sessionCookieSecret = required('SESSION_COOKIE_SECRET')
  const internalServiceToken = required('INTERNAL_SERVICE_TOKEN')
  const starsServiceToken = required('IDENTITY_STARS_SERVICE_TOKEN')
  const staffServiceToken = required('IDENTITY_STAFF_SERVICE_TOKEN')
  const identityDatabaseUrl = required('IDENTITY_DATABASE_URL')
  const siteUrl = readSiteUrl()
  const emailConfirmationRequired = readBoolean('EMAIL_CONFIRMATION_REQUIRED', false)
  const smtpUrl = optional('SMTP_URL')
  const authEmailFrom = optional('AUTH_EMAIL_FROM') ?? 'CineVerse <no-reply@localhost>'

  validateUrl(identityDatabaseUrl, 'IDENTITY_DATABASE_URL', false, ['postgres:', 'postgresql:'])
  if (smtpUrl) validateUrl(smtpUrl, 'SMTP_URL', false, ['smtp:', 'smtps:'])
  if (runtime.environment === 'production' && (!emailConfirmationRequired || !smtpUrl)) {
    throw new Error('Production requires EMAIL_CONFIRMATION_REQUIRED=true and SMTP_URL')
  }
  if (runtime.environment === 'production' && new URL(smtpUrl!).protocol !== 'smtps:') {
    throw new Error('Production SMTP_URL must use smtps: for encrypted email delivery')
  }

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
    sessionCookieKey,
    internalServiceToken,
    starsServiceToken,
    staffServiceToken,
    siteUrl,
    identityDatabaseUrl,
    emailConfirmationRequired,
    smtpUrl,
    authEmailFrom,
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

function readBoolean(name: string, fallback: boolean): boolean {
  const value = optional(name)
  if (!value) return fallback
  if (value === 'true') return true
  if (value === 'false') return false
  throw new Error(`${name} must be true or false`)
}
