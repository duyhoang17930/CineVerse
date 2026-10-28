import type { Express } from 'express'
import { readRuntimeConfig } from './config.js'
import { createServiceApp } from './app.js'
import type { RuntimeConfig } from './config.js'
import { writeLog } from './errors.js'

export function listen(
  app: Express,
  config: RuntimeConfig,
  shutdownHook: () => Promise<void> = async () => {},
): void {
  const server = app.listen(config.port, '0.0.0.0', () => {
    writeLog({
      level: 'info',
      event: 'service.started',
      service: config.serviceName,
      port: config.port,
      environment: config.environment,
    })
  })

  let closing = false
  const shutdown = (signal: NodeJS.Signals) => {
    if (closing) return
    closing = true
    writeLog({
      level: 'info',
      event: 'service.shutdown_started',
      service: config.serviceName,
      signal,
    })
    const timeout = setTimeout(() => {
      writeLog({
        level: 'error',
        event: 'service.shutdown_timeout',
        service: config.serviceName,
      })
      server.closeAllConnections()
      process.exitCode = 1
    }, 10_000)
    timeout.unref()
    server.close(async (error) => {
      clearTimeout(timeout)
      try {
        await shutdownHook()
      } catch (shutdownError) {
        writeLog({
          level: 'error',
          event: 'service.shutdown_resource_failed',
          service: config.serviceName,
          errorType: shutdownError instanceof Error ? shutdownError.name : 'UnknownError',
        })
        process.exitCode = 1
      }
      if (error) {
        writeLog({
          level: 'error',
          event: 'service.shutdown_failed',
          service: config.serviceName,
        })
        process.exitCode = 1
      } else {
        writeLog({ level: 'info', event: 'service.stopped', service: config.serviceName })
      }
    })
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

export function startService(
  serviceName: string,
  defaultPort: number,
  publicGateway = false,
): void {
  try {
    const config = readRuntimeConfig(serviceName, defaultPort, publicGateway)
    listen(createServiceApp({ config, publicGateway }), config)
  } catch (error) {
    writeLog({
      level: 'error',
      event: 'service.start_failed',
      service: serviceName,
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    process.exitCode = 1
  }
}
