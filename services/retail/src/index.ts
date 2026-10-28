import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config as loadDotEnv } from 'dotenv'
import { createServicePool } from '@cineverse/database'
import { createServiceApp, listen, writeLog } from '@cineverse/http'
import { readRetailConfig } from './config.js'
import { registerRetailRoutes } from './routes.js'
import { startRetailExpiryWorker } from './worker.js'

loadDotEnv({ path: resolve(fileURLToPath(new URL('../../../.env', import.meta.url))) })

try {
  const config = readRetailConfig()
  const pool = createServicePool('retail', {
    connectionString: config.databaseUrl,
    environment: config.runtime.environment,
  })
  const stopWorker = startRetailExpiryWorker(pool)
  const app = createServiceApp({
    config: config.runtime,
    readinessCheck: async () => {
      await pool.query('select 1')
    },
    registerRoutes: (serviceApp) => registerRetailRoutes(serviceApp, pool, config),
  })
  listen(app, config.runtime, async () => {
    await stopWorker()
    await pool.end()
  })
} catch (error) {
  writeLog({
    level: 'error',
    event: 'service.start_failed',
    service: 'retail',
    errorType: error instanceof Error ? error.name : 'UnknownError',
  })
  process.exitCode = 1
}
