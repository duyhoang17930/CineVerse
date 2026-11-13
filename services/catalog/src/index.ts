import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config as loadDotEnv } from 'dotenv'
import { createServicePool } from '@cineverse/database'
import { createServiceApp, listen, writeLog } from '@cineverse/http'
import { readCatalogConfig } from './config.js'
import { registerCatalogOverviewRoutes } from './overview.js'
import { registerCatalogRoutes } from './routes.js'
import { registerCatalogSourceMediaRoutes } from './staff-media.js'

loadDotEnv({ path: resolve(fileURLToPath(new URL('../../../.env', import.meta.url))) })

try {
  const config = readCatalogConfig()
  const pool = createServicePool('catalog', {
    connectionString: config.databaseUrl,
    environment: config.runtime.environment,
  })
  const app = createServiceApp({
    config: config.runtime,
    readinessCheck: async () => {
      await pool.query('select 1')
    },
    registerRoutes: (serviceApp) => {
      registerCatalogRoutes(serviceApp, pool, config)
      registerCatalogOverviewRoutes(serviceApp, pool, config)
      registerCatalogSourceMediaRoutes(serviceApp, pool, config)
    },
  })

  listen(app, config.runtime, () => pool.end())
} catch (error) {
  writeLog({
    level: 'error',
    event: 'service.start_failed',
    service: 'catalog',
    errorType: error instanceof Error ? error.name : 'UnknownError',
  })
  process.exitCode = 1
}
