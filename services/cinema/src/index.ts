import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config as loadDotEnv } from 'dotenv'
import { createServicePool } from '@cineverse/database'
import { createServiceApp, listen, writeLog } from '@cineverse/http'
import { readCinemaConfig } from './config.js'
import { registerCinemaRoutes } from './routes.js'

loadDotEnv({ path: resolve(fileURLToPath(new URL('../../../.env', import.meta.url))) })

try {
  const config = readCinemaConfig()
  const pool = createServicePool('cinema', {
    connectionString: config.databaseUrl,
    environment: config.runtime.environment,
  })
  const app = createServiceApp({
    config: config.runtime,
    readinessCheck: async () => {
      await pool.query('select 1')
    },
    registerRoutes: (serviceApp) => registerCinemaRoutes(serviceApp, pool, config),
  })

  listen(app, config.runtime, () => pool.end())
} catch (error) {
  writeLog({
    level: 'error',
    event: 'service.start_failed',
    service: 'cinema',
    errorType: error instanceof Error ? error.name : 'UnknownError',
  })
  process.exitCode = 1
}
