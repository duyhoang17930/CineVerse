import { readRuntimeConfig, type RuntimeConfig } from '@cineverse/http'

export interface CinemaConfig {
  runtime: RuntimeConfig
  databaseUrl: string
  supabaseUrl: string
  supabasePublishableKey: string
  serviceToken: string
}

export function readCinemaConfig(): CinemaConfig {
  const runtime = readRuntimeConfig('cinema', 3103)
  const databaseUrl = required('CINEMA_DATABASE_URL')
  const supabaseUrl = required('SUPABASE_URL')
  const supabasePublishableKey = required('SUPABASE_PUBLISHABLE_KEY')
  const serviceToken = required('CINEMA_SERVICE_TOKEN')

  validateUrl(databaseUrl, 'CINEMA_DATABASE_URL', ['postgres:', 'postgresql:'])
  validateUrl(
    supabaseUrl,
    'SUPABASE_URL',
    ['http:', 'https:'],
    runtime.environment === 'production',
  )
  if (serviceToken.length < 32)
    throw new Error('CINEMA_SERVICE_TOKEN must be at least 32 characters')

  return {
    runtime,
    databaseUrl,
    supabaseUrl: supabaseUrl.replace(/\/$/, ''),
    supabasePublishableKey,
    serviceToken,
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
