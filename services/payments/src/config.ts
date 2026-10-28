import { readRuntimeConfig, type RuntimeConfig } from '@cineverse/http'

export interface PaymentsConfig {
  runtime: RuntimeConfig
  databaseUrl: string
  serviceToken: string
  bookingServiceUrl: string
  bookingServiceToken: string
}

export function readPaymentsConfig(): PaymentsConfig {
  const runtime = readRuntimeConfig('payments', 3105)
  const databaseUrl = required('PAYMENTS_DATABASE_URL')
  const serviceToken = required('PAYMENTS_SERVICE_TOKEN')
  const bookingServiceUrl = required('BOOKING_SERVICE_URL')
  const bookingServiceToken = required('BOOKING_SERVICE_TOKEN')

  validateUrl(databaseUrl, 'PAYMENTS_DATABASE_URL', ['postgres:', 'postgresql:'], true)
  validateUrl(
    bookingServiceUrl,
    'BOOKING_SERVICE_URL',
    runtime.environment === 'production' ? ['https:'] : ['http:', 'https:'],
    false,
  )
  for (const [name, value] of [
    ['PAYMENTS_SERVICE_TOKEN', serviceToken],
    ['BOOKING_SERVICE_TOKEN', bookingServiceToken],
  ]) {
    if (value.length < 32) throw new Error(name + ' must be at least 32 characters')
  }

  return {
    runtime,
    databaseUrl,
    serviceToken,
    bookingServiceUrl: bookingServiceUrl.replace(/\/+$/, ''),
    bookingServiceToken,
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
  allowCredentials: boolean,
): void {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error(name + ' must be an absolute URL')
  }
  if (
    !protocols.includes(parsed.protocol) ||
    (!allowCredentials && (parsed.username || parsed.password)) ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error(name + ' uses an unsupported URL')
  }
}
