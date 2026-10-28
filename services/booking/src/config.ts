import { readRuntimeConfig, type RuntimeConfig } from '@cineverse/http'

export interface BookingConfig {
  runtime: RuntimeConfig
  databaseUrl: string
  serviceToken: string
  cinemaServiceUrl: string
  cinemaServiceToken: string
  holdTtlSeconds: number
}

export function readBookingConfig(): BookingConfig {
  const runtime = readRuntimeConfig('booking', 3104)
  const databaseUrl = required('BOOKING_DATABASE_URL')
  const serviceToken = required('BOOKING_SERVICE_TOKEN')
  const cinemaServiceUrl = required('CINEMA_SERVICE_URL')
  const cinemaServiceToken = required('CINEMA_SERVICE_TOKEN')
  const configuredTtl = process.env.HOLD_TTL_SECONDS?.trim()

  validateUrl(databaseUrl, 'BOOKING_DATABASE_URL', ['postgres:', 'postgresql:'], {
    allowCredentials: true,
    allowSearch: true,
    allowPath: true,
  })
  validateUrl(
    cinemaServiceUrl,
    'CINEMA_SERVICE_URL',
    runtime.environment === 'production' ? ['https:'] : ['http:', 'https:'],
    {},
  )
  for (const [name, value] of [
    ['BOOKING_SERVICE_TOKEN', serviceToken],
    ['CINEMA_SERVICE_TOKEN', cinemaServiceToken],
  ]) {
    if (value.length < 32) throw new Error(name + ' must be at least 32 characters')
  }

  const holdTtlSeconds = configuredTtl ? Number(configuredTtl) : 300
  if (!Number.isInteger(holdTtlSeconds) || holdTtlSeconds < 30 || holdTtlSeconds > 900) {
    throw new Error('HOLD_TTL_SECONDS must be an integer between 30 and 900')
  }
  if (runtime.environment === 'production' && !configuredTtl) {
    throw new Error('HOLD_TTL_SECONDS must be explicitly set in production')
  }

  return {
    runtime,
    databaseUrl,
    serviceToken,
    cinemaServiceUrl: cinemaServiceUrl.replace(/\/+$/, ''),
    cinemaServiceToken,
    holdTtlSeconds,
  }
}

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(name + ' is required')
  return value
}

function validateUrl(
  value: string,
  name: string,
  protocols: string[],
  options: { allowCredentials?: boolean; allowSearch?: boolean; allowPath?: boolean },
): void {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error(name + ' must be an absolute URL')
  }
  if (
    !protocols.includes(parsed.protocol) ||
    (!options.allowCredentials && (parsed.username || parsed.password)) ||
    (!options.allowSearch && parsed.search) ||
    parsed.hash ||
    (!options.allowPath && parsed.pathname !== '/')
  ) {
    throw new Error(name + ' uses an unsupported URL')
  }
}
