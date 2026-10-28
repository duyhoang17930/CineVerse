import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config as loadDotEnv } from 'dotenv'
import { createServicePool } from '@cineverse/database'
import { createServiceApp, listen, writeLog } from '@cineverse/http'
import { Router } from 'express'
import { readIdentityConfig } from './config.js'
import { registerIdentityRoutes } from './routes.js'

loadDotEnv({ path: resolve(fileURLToPath(new URL('../../../.env', import.meta.url))) })

try {
  const config = readIdentityConfig()
  const pool = createServicePool('identity', {
    connectionString: config.identityDatabaseUrl,
    environment: config.runtime.environment,
  })
  const routes = Router()
  registerIdentityRoutes(routes, config, pool)

  const app = createServiceApp({
    config: config.runtime,
    readinessCheck: async () => {
      await pool.query('select 1')
    },
    registerRoutes: (serviceApp) => serviceApp.use(routes),
  })

  listen(app, config.runtime, () => pool.end())
} catch (error) {
  writeLog({
    level: 'error',
    event: 'service.start_failed',
    service: 'identity',
    errorType: error instanceof Error ? error.name : 'UnknownError',
  })
  process.exitCode = 1
}
