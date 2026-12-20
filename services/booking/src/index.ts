import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config as loadDotEnv } from 'dotenv'
import { createServicePool } from '@cineverse/database'
import { createServiceApp, listen, writeLog } from '@cineverse/http'
import { readBookingConfig } from './config.js'
import { registerBookingRoutes } from './routes.js'
import { startHoldExpiryWorker } from './worker.js'
import { startStarsOutboxWorker } from './stars-worker.js'
import { startTicketEmailWorker } from './ticket-email-worker.js'

loadDotEnv({ path: resolve(fileURLToPath(new URL('../../../.env', import.meta.url))) })

try {
  const config = readBookingConfig()
  const pool = createServicePool('booking', {
    connectionString: config.databaseUrl,
    environment: config.runtime.environment,
  })
  const stopExpiryWorker = startHoldExpiryWorker(pool)
  const stopStarsWorker = startStarsOutboxWorker(pool, config)
  const stopTicketEmailWorker = startTicketEmailWorker(pool, config)
  const app = createServiceApp({
    config: config.runtime,
    readinessCheck: async () => {
      await pool.query('select 1')
    },
    registerRoutes: (serviceApp) => registerBookingRoutes(serviceApp, pool, config),
  })

  listen(app, config.runtime, async () => {
    await stopExpiryWorker()
    await stopStarsWorker()
    await stopTicketEmailWorker()
    await pool.end()
  })
} catch (error) {
  writeLog({
    level: 'error',
    event: 'service.start_failed',
    service: 'booking',
    errorType: error instanceof Error ? error.name : 'UnknownError',
  })
  process.exitCode = 1
}
