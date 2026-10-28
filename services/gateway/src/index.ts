import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config as loadDotEnv } from 'dotenv'
import { createServiceApp, listen, writeLog } from '@cineverse/http'
import { readGatewayConfig } from './config.js'
import { registerAuthRoutes } from './auth-routes.js'
import { registerBffRoutes } from './bff-routes.js'

loadDotEnv({ path: resolve(fileURLToPath(new URL('../../../.env', import.meta.url))) })

try {
  const config = readGatewayConfig()
  const app = createServiceApp({
    config: config.runtime,
    publicGateway: true,
    readinessCheck: async () => {
      const dependencies = [
        config.identityServiceUrl,
        ...Object.values(config.services).map((service) => service.url),
      ]
      await Promise.all(
        dependencies.map(async (url) => {
          const response = await fetch(`${url}/health/ready`, {
            signal: AbortSignal.timeout(2_000),
            cache: 'no-store',
          })
          if (!response.ok) throw new Error('A gateway dependency is not ready')
        }),
      )
    },
    registerRoutes: (serviceApp) => {
      registerAuthRoutes(serviceApp, config)
      registerBffRoutes(serviceApp, config)
    },
  })

  listen(app, config.runtime)
} catch (error) {
  writeLog({
    level: 'error',
    event: 'service.start_failed',
    service: 'gateway',
    errorType: error instanceof Error ? error.name : 'UnknownError',
  })
  process.exitCode = 1
}
