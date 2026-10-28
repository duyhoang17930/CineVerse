import { Pool } from 'pg'
export { withStaffCommand, type StaffCommandContext } from './staff-command.js'
export type { Pool } from 'pg'
export type { PoolClient } from 'pg'

const databaseSchema = {
  identity: 'identity',
  catalog: 'catalog',
  cinema: 'cinema',
  booking: 'booking',
  payments: 'payments',
  retail: 'retail',
  support: 'support',
} as const

export type DatabaseService = keyof typeof databaseSchema

const databaseEnvironment = {
  identity: 'IDENTITY_DATABASE_URL',
  catalog: 'CATALOG_DATABASE_URL',
  cinema: 'CINEMA_DATABASE_URL',
  booking: 'BOOKING_DATABASE_URL',
  payments: 'PAYMENTS_DATABASE_URL',
  retail: 'RETAIL_DATABASE_URL',
  support: 'SUPPORT_DATABASE_URL',
} satisfies Record<DatabaseService, string>

export interface ServicePoolOptions {
  connectionString?: string
  environment?: 'development' | 'test' | 'production'
  maxConnections?: number
}

export function createServicePool(
  service: DatabaseService,
  options: ServicePoolOptions = {},
): Pool {
  const environmentVariable = databaseEnvironment[service]
  const connectionString = options.connectionString ?? process.env[environmentVariable]
  if (!connectionString) throw new Error(`Missing ${environmentVariable}`)

  let parsed: URL
  try {
    parsed = new URL(connectionString)
  } catch {
    throw new Error(`${environmentVariable} must be a PostgreSQL connection URL`)
  }
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error(`${environmentVariable} must use the postgres protocol`)
  }

  const environment = options.environment ?? readEnvironment()
  const pool = new Pool({
    connectionString,
    application_name: `cineverse-${service}`,
    max: options.maxConnections ?? 8,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    options: `-c search_path=${databaseSchema[service]},pg_temp`,
    ssl: environment === 'production' ? { rejectUnauthorized: true } : undefined,
  })

  pool.on('error', (error: Error) => {
    process.stderr.write(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'error',
        event: 'database.pool_error',
        service,
        errorType: error.name,
      }) + '\n',
    )
  })

  return pool
}

function readEnvironment(): 'development' | 'test' | 'production' {
  const environment = process.env.NODE_ENV ?? 'development'
  if (environment === 'development' || environment === 'test' || environment === 'production') {
    return environment
  }
  throw new Error('NODE_ENV must be development, test, or production')
}
