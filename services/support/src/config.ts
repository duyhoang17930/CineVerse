import { readRuntimeConfig, type RuntimeConfig } from '@cineverse/http'

export interface SupportConfig {
  runtime: RuntimeConfig
  databaseUrl: string
  serviceToken: string
  staffServiceToken: string
  dataHashSecret: string
  consentVersion?: string
  retentionDays: number
}

export function readSupportConfig(): SupportConfig {
  const runtime = readRuntimeConfig('support', 3107)
  const databaseUrl = required('SUPPORT_DATABASE_URL')
  const serviceToken = required('SUPPORT_SERVICE_TOKEN')
  const staffServiceToken = required('SUPPORT_STAFF_SERVICE_TOKEN')
  const dataHashSecret = required('SUPPORT_DATA_HASH_SECRET')
  const consentVersion = process.env.SUPPORT_CONSENT_VERSION?.trim() || undefined
  const configuredRetention = process.env.SUPPORT_RETENTION_DAYS?.trim()
  const retentionDays = configuredRetention ? Number(configuredRetention) : 180

  validateDatabaseUrl(databaseUrl)
  for (const [name, value] of [
    ['SUPPORT_SERVICE_TOKEN', serviceToken],
    ['SUPPORT_STAFF_SERVICE_TOKEN', staffServiceToken],
    ['SUPPORT_DATA_HASH_SECRET', dataHashSecret],
  ]) {
    if (value.length < 32) throw new Error(name + ' must be at least 32 characters')
  }
  if (serviceToken === staffServiceToken) {
    throw new Error('SUPPORT_STAFF_SERVICE_TOKEN must be different from SUPPORT_SERVICE_TOKEN')
  }
  if (consentVersion && !/^[A-Za-z0-9._:-]{1,80}$/.test(consentVersion)) {
    throw new Error('SUPPORT_CONSENT_VERSION uses unsupported characters')
  }
  if (!Number.isInteger(retentionDays) || retentionDays < 30 || retentionDays > 730) {
    throw new Error('SUPPORT_RETENTION_DAYS must be between 30 and 730')
  }
  if (runtime.environment === 'production' && !configuredRetention) {
    throw new Error('SUPPORT_RETENTION_DAYS must be explicitly set in production')
  }
  return {
    runtime,
    databaseUrl,
    serviceToken,
    staffServiceToken,
    dataHashSecret,
    ...(consentVersion ? { consentVersion } : {}),
    retentionDays,
  }
}

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(name + ' is required')
  return value
}

function validateDatabaseUrl(value: string): void {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error('SUPPORT_DATABASE_URL must be an absolute URL')
  }
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error('SUPPORT_DATABASE_URL must use the postgres protocol')
  }
}
