import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config as loadDotEnv } from 'dotenv'
import { createServicePool } from '@cineverse/database'
import { createServiceApp, listen, writeLog } from '@cineverse/http'
import { readSupportConfig } from './config.js'
import { registerSupportOverviewRoutes } from './overview.js'
import { registerSupportRoutes } from './routes.js'
import { startSupportRetentionWorker } from './worker.js'

loadDotEnv({ path: resolve(fileURLToPath(new URL('../../../.env', import.meta.url))) })

try {
  const config = readSupportConfig()
  const pool = createServicePool('support', {
    connectionString: config.databaseUrl,
    environment: config.runtime.environment,
  })
  const stopWorker = startSupportRetentionWorker(pool)
  const app = createServiceApp({
    config: config.runtime,
    readinessCheck: async () => {
      await pool.query('select 1')
    },
    registerRoutes: (serviceApp) => {
      registerSupportRoutes(serviceApp, pool, config)
      registerSupportOverviewRoutes(serviceApp, pool, config)
    },
  })
  listen(app, config.runtime, async () => {
    await stopWorker()
    await pool.end()
  })
} catch (error) {
  writeLog({
    level: 'error',
    event: 'service.start_failed',
    service: 'support',
    errorType: error instanceof Error ? error.name : 'UnknownError',
  })
  process.exitCode = 1
}
