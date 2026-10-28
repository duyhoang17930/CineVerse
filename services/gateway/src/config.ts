import { readRuntimeConfig, type RuntimeConfig } from '@cineverse/http'

export interface GatewayConfig {
  runtime: RuntimeConfig
  identityServiceUrl: string
  internalServiceToken: string
  csrfCookieName: string
}

export function readGatewayConfig(): GatewayConfig {
  const runtime = readRuntimeConfig('gateway', 3000, true)
  const identityServiceUrl = required('IDENTITY_SERVICE_URL')
  const internalServiceToken = required('INTERNAL_SERVICE_TOKEN')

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

  const cookiePrefix = runtime.environment === 'production' ? '__Host-' : ''
  return {
    runtime,
    identityServiceUrl: parsed.origin,
    internalServiceToken,
    csrfCookieName: `${cookiePrefix}cv-csrf`,
  }
}

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} is required`)
  return value
}
