import { randomUUID } from 'node:crypto'
import express, { type Express, type Request, type Response } from 'express'
import helmet from 'helmet'
import type { RuntimeConfig } from './config.js'
import { errorHandler, HttpError, writeLog } from './errors.js'

export interface ServiceOptions {
  config: RuntimeConfig
  publicGateway?: boolean
  readinessCheck?: () => Promise<void>
  registerRoutes?: (app: Express) => void
}

export function createServiceApp({
  config,
  publicGateway = false,
  readinessCheck = async () => {},
  registerRoutes,
}: ServiceOptions): Express {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', config.trustProxyHops)
  app.use(helmet())
  app.use((request, response, next) => {
    const requestId = randomUUID()
    const started = performance.now()
    response.locals.requestId = requestId
    response.setHeader('X-Request-Id', requestId)

    response.on('finish', () => {
      const route = request.route?.path
      writeLog({
        level: 'info',
        event: 'http.request',
        service: config.serviceName,
        requestId,
        method: request.method,
        route: typeof route === 'string' ? request.baseUrl + route : 'unmatched',
        status: response.statusCode,
        durationMs: Math.round(performance.now() - started),
      })
    })
    if (publicGateway && applyCors(request, response, config.corsOrigins)) return
    next()
  })
  app.use(express.json({ limit: '100kb', strict: true }))

  app.get('/health/live', (_request, response) => {
    response.json({ status: 'ok', service: config.serviceName })
  })
  app.get('/health/ready', async (_request, response) => {
    try {
      await readinessCheck()
      response.json({ status: 'ready', service: config.serviceName })
    } catch {
      response.status(503).json({ status: 'not_ready', service: config.serviceName })
    }
  })

  registerRoutes?.(app)
  app.use((_request, _response, next) => {
    next(new HttpError(404, 'NOT_FOUND', 'The requested resource was not found.'))
  })
  app.use(errorHandler)
  return app
}

function applyCors(request: Request, response: Response, allowedOrigins: string[]): boolean {
  const origin = request.header('origin')
  if (!origin || !allowedOrigins.includes(origin)) return false

  response.setHeader('Access-Control-Allow-Origin', origin)
  response.setHeader('Access-Control-Allow-Credentials', 'true')
  response.vary('Origin')

  if (request.method === 'OPTIONS') {
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
    response.setHeader(
      'Access-Control-Allow-Headers',
      'Accept, Content-Type, Authorization, Idempotency-Key, If-None-Match, X-CSRF-Token, X-Catalog-Media-Metadata, X-Retail-Image-Metadata',
    )
    response.setHeader(
      'Access-Control-Expose-Headers',
      'ETag, X-Catalog-Revision, X-Cinema-Revision, X-CSRF-Token, Idempotent-Replay, X-Request-Id',
    )
    response.status(204).end()
    return true
  }
  response.setHeader(
    'Access-Control-Expose-Headers',
    'ETag, X-Catalog-Revision, X-Cinema-Revision, X-CSRF-Token, Idempotent-Replay, X-Request-Id',
  )
  return false
}
