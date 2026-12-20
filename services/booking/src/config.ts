import { readRuntimeConfig, type RuntimeConfig } from '@cineverse/http'

export interface BookingConfig {
  runtime: RuntimeConfig
  databaseUrl: string
  serviceToken: string
  cinemaServiceUrl: string
  cinemaServiceToken: string
  catalogServiceUrl: string
  catalogServiceToken: string
  identityServiceUrl: string
  identityStaffServiceToken: string
  identityStarsServiceToken: string
  starsMinorPerPoint?: number
  starsCurrency?: string
  starsEarnPercent: number
  holdTtlSeconds: number
}

export function readBookingConfig(): BookingConfig {
  const runtime = readRuntimeConfig('booking', 3104)
  const databaseUrl = required('BOOKING_DATABASE_URL')
  const serviceToken = required('BOOKING_SERVICE_TOKEN')
  const cinemaServiceUrl = required('CINEMA_SERVICE_URL')
  const cinemaServiceToken = required('CINEMA_SERVICE_TOKEN')
  const catalogServiceUrl = required('CATALOG_SERVICE_URL')
  const catalogServiceToken = required('CATALOG_SERVICE_TOKEN')
  const identityServiceUrl = required('IDENTITY_SERVICE_URL')
  const identityStaffServiceToken = required('IDENTITY_STAFF_SERVICE_TOKEN')
  const identityStarsServiceToken = required('IDENTITY_STARS_SERVICE_TOKEN')
  const configuredStarsRate = process.env.BOOKING_STARS_MINOR_PER_POINT?.trim()
  const configuredStarsCurrency = process.env.BOOKING_STARS_CURRENCY?.trim() || undefined
  const configuredEarnPercent = process.env.BOOKING_STARS_EARN_PERCENT?.trim()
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
  validateUrl(
    catalogServiceUrl,
    'CATALOG_SERVICE_URL',
    runtime.environment === 'production' ? ['https:'] : ['http:', 'https:'],
    {},
  )
  validateUrl(
    identityServiceUrl,
    'IDENTITY_SERVICE_URL',
    runtime.environment === 'production' ? ['https:'] : ['http:', 'https:'],
    {},
  )
  for (const [name, value] of [
    ['BOOKING_SERVICE_TOKEN', serviceToken],
    ['CINEMA_SERVICE_TOKEN', cinemaServiceToken],
    ['CATALOG_SERVICE_TOKEN', catalogServiceToken],
    ['IDENTITY_STAFF_SERVICE_TOKEN', identityStaffServiceToken],
    ['IDENTITY_STARS_SERVICE_TOKEN', identityStarsServiceToken],
  ]) {
    if (value.length < 32) throw new Error(name + ' must be at least 32 characters')
  }

  const starsMinorPerPoint = configuredStarsRate ? Number(configuredStarsRate) : undefined
  if (
    starsMinorPerPoint !== undefined &&
    (!Number.isSafeInteger(starsMinorPerPoint) || starsMinorPerPoint < 1)
  ) {
    throw new Error('BOOKING_STARS_MINOR_PER_POINT must be a positive safe integer')
  }
  if (
    (starsMinorPerPoint === undefined) !== (configuredStarsCurrency === undefined) ||
    (configuredStarsCurrency !== undefined && !/^[A-Z]{3}$/.test(configuredStarsCurrency))
  ) {
    throw new Error(
      'BOOKING_STARS_CURRENCY must be an ISO currency code when a Stars rate is configured',
    )
  }

  const starsEarnPercent = configuredEarnPercent ? Number(configuredEarnPercent) : 0
  if (!Number.isInteger(starsEarnPercent) || starsEarnPercent < 0 || starsEarnPercent > 100) {
    throw new Error('BOOKING_STARS_EARN_PERCENT must be an integer between 0 and 100')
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
    catalogServiceUrl: catalogServiceUrl.replace(/\/+$/, ''),
    catalogServiceToken,
    identityServiceUrl: identityServiceUrl.replace(/\/+$/, ''),
    identityStaffServiceToken,
    identityStarsServiceToken,
    ...(starsMinorPerPoint === undefined ? {} : { starsMinorPerPoint }),
    ...(configuredStarsCurrency === undefined ? {} : { starsCurrency: configuredStarsCurrency }),
    starsEarnPercent,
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
