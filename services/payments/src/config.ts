import { readRuntimeConfig, type RuntimeConfig } from '@cineverse/http'

export interface PaymentsConfig {
  runtime: RuntimeConfig
  databaseUrl: string
  serviceToken: string
  bookingServiceUrl: string
  bookingServiceToken: string
  retailServiceUrl: string
  retailServiceToken: string
  identityServiceUrl: string
  identityStaffServiceToken: string
  /** VNPay sandbox/production settings; null when the merchant credentials are not configured. */
  vnpay: VnpayConfig | null
}

export interface VnpayConfig {
  tmnCode: string
  hashSecret: string
  paymentUrl: string
  returnUrl: string
  version: string
  locale: 'vn' | 'en'
}

export function readPaymentsConfig(): PaymentsConfig {
  const runtime = readRuntimeConfig('payments', 3105)
  const databaseUrl = required('PAYMENTS_DATABASE_URL')
  const serviceToken = required('PAYMENTS_SERVICE_TOKEN')
  const bookingServiceUrl = required('BOOKING_SERVICE_URL')
  const bookingServiceToken = required('BOOKING_SERVICE_TOKEN')
  const retailServiceUrl = required('RETAIL_SERVICE_URL')
  const retailServiceToken = required('RETAIL_SERVICE_TOKEN')
  const identityServiceUrl = required('IDENTITY_SERVICE_URL')
  const identityStaffServiceToken = required('IDENTITY_STAFF_SERVICE_TOKEN')

  validateUrl(databaseUrl, 'PAYMENTS_DATABASE_URL', ['postgres:', 'postgresql:'], true)
  validateUrl(
    bookingServiceUrl,
    'BOOKING_SERVICE_URL',
    runtime.environment === 'production' ? ['https:'] : ['http:', 'https:'],
    false,
  )
  validateUrl(
    retailServiceUrl,
    'RETAIL_SERVICE_URL',
    runtime.environment === 'production' ? ['https:'] : ['http:', 'https:'],
    false,
  )
  validateUrl(
    identityServiceUrl,
    'IDENTITY_SERVICE_URL',
    runtime.environment === 'production' ? ['https:'] : ['http:', 'https:'],
    false,
  )
  if (new URL(identityServiceUrl).pathname !== '/') {
    throw new Error('IDENTITY_SERVICE_URL must be an origin without a path')
  }
  for (const [name, value] of [
    ['PAYMENTS_SERVICE_TOKEN', serviceToken],
    ['BOOKING_SERVICE_TOKEN', bookingServiceToken],
    ['RETAIL_SERVICE_TOKEN', retailServiceToken],
    ['IDENTITY_STAFF_SERVICE_TOKEN', identityStaffServiceToken],
  ]) {
    if (value.length < 32) throw new Error(name + ' must be at least 32 characters')
  }
  if (identityStaffServiceToken === serviceToken) {
    throw new Error('IDENTITY_STAFF_SERVICE_TOKEN must be distinct from PAYMENTS_SERVICE_TOKEN')
  }

  return {
    runtime,
    databaseUrl,
    serviceToken,
    bookingServiceUrl: bookingServiceUrl.replace(/\/+$/, ''),
    bookingServiceToken,
    retailServiceUrl: retailServiceUrl.replace(/\/+$/, ''),
    retailServiceToken,
    identityServiceUrl: new URL(identityServiceUrl).origin,
    identityStaffServiceToken,
    vnpay: readVnpayConfig(runtime),
  }
}

function readVnpayConfig(runtime: RuntimeConfig): VnpayConfig | null {
  const tmnCode = process.env.VNPAY_TMN_CODE?.trim() ?? ''
  const hashSecret = process.env.VNPAY_HASH_SECRET?.trim() ?? ''
  if (!tmnCode && !hashSecret) return null
  if (!tmnCode || !hashSecret) {
    throw new Error('VNPAY_TMN_CODE and VNPAY_HASH_SECRET must be set together')
  }
  if (!/^[A-Za-z0-9]{1,20}$/.test(tmnCode)) throw new Error('VNPAY_TMN_CODE is invalid')
  if (hashSecret.length < 16) throw new Error('VNPAY_HASH_SECRET is too short')
  const paymentUrl = required('VNPAY_PAYMENT_URL')
  const returnUrl = required('VNPAY_RETURN_URL')
  const secure = runtime.environment === 'production' ? ['https:'] : ['http:', 'https:']
  validateUrl(paymentUrl, 'VNPAY_PAYMENT_URL', ['https:'], false)
  validateUrl(returnUrl, 'VNPAY_RETURN_URL', secure, false)
  const locale = process.env.VNPAY_LOCALE?.trim() || 'vn'
  if (locale !== 'vn' && locale !== 'en') throw new Error('VNPAY_LOCALE must be vn or en')
  return {
    tmnCode,
    hashSecret,
    paymentUrl,
    returnUrl,
    version: process.env.VNPAY_VERSION?.trim() || '2.1.0',
    locale,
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
