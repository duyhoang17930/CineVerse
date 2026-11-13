import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config as loadDotEnv } from 'dotenv'
import { createServicePool } from '@cineverse/database'
import { createServiceApp, listen, writeLog } from '@cineverse/http'
import { readPaymentsConfig } from './config.js'
import { registerPaymentsOverviewRoutes } from './overview.js'
import { registerPaymentsRoutes } from './routes.js'

loadDotEnv({ path: resolve(fileURLToPath(new URL('../../../.env', import.meta.url))) })

try {
  const config = readPaymentsConfig()
  const pool = createServicePool('payments', {
    connectionString: config.databaseUrl,
    environment: config.runtime.environment,
  })
  const app = createServiceApp({
    config: config.runtime,
    readinessCheck: async () => {
      await pool.query('select 1')
    },
    registerRoutes: (serviceApp) => {
      registerPaymentsRoutes(serviceApp, pool, config)
      registerPaymentsOverviewRoutes(serviceApp, pool, config)
    },
  })
  listen(app, config.runtime, () => pool.end())
} catch (error) {
  writeLog({
    level: 'error',
    event: 'service.start_failed',
    service: 'payments',
    errorType: error instanceof Error ? error.name : 'UnknownError',
  })
  process.exitCode = 1
}
