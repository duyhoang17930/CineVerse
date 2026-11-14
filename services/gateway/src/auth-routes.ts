import { randomBytes } from 'node:crypto'
import type { Express, NextFunction, Request, Response } from 'express'
import { parse as parseCookie, serialize } from 'cookie'
import { rateLimit } from 'express-rate-limit'
import { HttpError } from '@cineverse/http'
import {
  loginSchema,
  consentSchema,
  passwordUpdateSchema,
  profileUpdateSchema,
  recoverySchema,
  registerSchema,
  verifySchema,
} from '@cineverse/contracts'
import type { GatewayConfig } from './config.js'

export function registerAuthRoutes(app: Express, config: GatewayConfig): void {
  const authRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    // Session/CSRF/profile reads happen during normal navigation and must not
    // consume the small budget protecting login and account mutations.
    skip: (request) => request.method === 'GET' || request.method === 'HEAD',
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_request, response) => {
      response.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please try again later.',
          requestId: String(response.locals.requestId ?? ''),
        },
      })
    },
  })
  app.use(['/api/auth', '/api/account'], authRateLimit)
  app.use(
    ['/api/auth', '/api/account'],
    rateLimit({
      windowMs: 60_000,
      limit: 300,
      skip: (request) => request.method !== 'GET' && request.method !== 'HEAD',
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_request, response) => {
        response.status(429).json({
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests. Please try again later.',
            requestId: String(response.locals.requestId ?? ''),
          },
        })
      },
    }),
  )

  app.get('/api/auth/csrf', (request, response, next) => {
    const origin = request.header('origin')
    if (origin && !config.runtime.corsOrigins.includes(origin)) {
      next(new HttpError(403, 'ORIGIN_INVALID', 'The request origin is not allowed.'))
      return
    }

    const existing = parseCookie(request.headers.cookie ?? '')[config.csrfCookieName]
    const csrfToken =
      existing && /^[A-Za-z0-9_-]{43}$/.test(existing)
        ? existing
        : randomBytes(32).toString('base64url')
    if (csrfToken !== existing) {
      response.append(
        'Set-Cookie',
        serialize(config.csrfCookieName, csrfToken, {
          path: '/',
          httpOnly: false,
          secure: config.runtime.environment === 'production',
          sameSite: 'lax',
          maxAge: 12 * 60 * 60,
        }),
      )
    }
    response.setHeader('Cache-Control', 'no-store')
    response.setHeader('X-CSRF-Token', csrfToken)
    response.status(204).end()
  })

  app.post(
    '/api/auth/register',
    validate(registerSchema),
    proxy('/internal/identity/register', config),
  )
  app.post('/api/auth/login', validate(loginSchema), proxy('/internal/identity/login', config))
  app.post('/api/auth/logout', proxy('/internal/identity/logout', config))
  app.post('/api/auth/refresh', proxy('/internal/identity/refresh', config))
  app.post(
    '/api/auth/recovery',
    validate(recoverySchema),
    proxy('/internal/identity/recovery', config),
  )
  app.post('/api/auth/verify', validate(verifySchema), proxy('/internal/identity/verify', config))
  app.post(
    '/api/auth/password',
    validate(passwordUpdateSchema),
    proxy('/internal/identity/password', config),
  )
  app.get('/api/auth/session', proxy('/internal/identity/session', config))
  app.get('/api/account/profile', proxy('/internal/identity/profile', config))
  app.patch(
    '/api/account/profile',
    validate(profileUpdateSchema),
    proxy('/internal/identity/profile', config),
  )
  app.get('/api/account/membership', proxy('/internal/identity/membership', config))
  app.get('/api/account/consents', proxy('/internal/identity/consents', config))
  app.post(
    '/api/account/consents',
    validate(consentSchema),
    proxy('/internal/identity/consents', config),
  )
}

function validate<
  T extends { safeParse: (value: unknown) => { success: boolean; data?: unknown } },
>(schema: T) {
  return (request: Request, _response: Response, next: NextFunction) => {
    const parsed = schema.safeParse(request.body)
    if (!parsed.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', 'Check the submitted fields and try again.'))
      return
    }
    request.body = parsed.data
    next()
  }
}

function proxy(path: string, config: GatewayConfig) {
  return async (request: Request, response: Response, next: NextFunction) => {
    const headers = new Headers({
      'x-cineverse-service-token': config.internalServiceToken,
      'x-request-id': String(response.locals.requestId ?? ''),
    })
    for (const header of ['cookie', 'origin', 'x-csrf-token', 'idempotency-key'] as const) {
      const value = request.header(header)
      if (value) headers.set(header, value)
    }

    const hasBody = !['GET', 'HEAD'].includes(request.method)
    if (hasBody) headers.set('content-type', 'application/json')

    try {
      const upstream = await fetch(`${config.identityServiceUrl}${path}`, {
        method: request.method,
        headers,
        body: hasBody ? JSON.stringify(request.body ?? {}) : undefined,
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(5_000),
      })

      response.setHeader('Cache-Control', 'no-store')
      for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)

      if (upstream.status === 204) {
        response.status(204).end()
        return
      }

      const text = await upstream.text()
      let payload: unknown
      try {
        payload = text ? JSON.parse(text) : {}
      } catch {
        throw new HttpError(
          502,
          'UPSTREAM_INVALID',
          'The account service returned an invalid response.',
        )
      }
      response.status(upstream.status).json(payload)
    } catch (error) {
      if (error instanceof HttpError) {
        next(error)
        return
      }
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      next(
        new HttpError(
          timedOut ? 504 : 503,
          timedOut ? 'UPSTREAM_TIMEOUT' : 'IDENTITY_UNAVAILABLE',
          timedOut
            ? 'The account service timed out.'
            : 'The account service is temporarily unavailable.',
        ),
      )
    }
  }
}
