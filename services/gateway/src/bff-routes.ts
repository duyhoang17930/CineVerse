import { timingSafeEqual } from 'node:crypto'
import { parse as parseCookie } from 'cookie'
import { rateLimit } from 'express-rate-limit'
import {
  catalogContentListQuerySchema,
  catalogListQuerySchema,
  catalogSearchQuerySchema,
  catalogSlugParamsSchema,
  cinemaQuoteRequestSchema,
  cinemaScheduleQuerySchema,
  cinemaVenueListQuerySchema,
  createOrderRequestSchema,
  seatHoldRequestSchema,
  checkoutQuoteRequestSchema,
} from '@cineverse/contracts'
import { HttpError, writeLog } from '@cineverse/http'
import type { Express, Request, Response } from 'express'
import { z } from 'zod'
import type { GatewayConfig } from './config.js'

type ServiceName = keyof GatewayConfig['services']

export function registerBffRoutes(app: Express, config: GatewayConfig): void {
  const apiLimit = rateLimit({
    windowMs: 60_000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_request, response) => rateLimited(response),
  })
  const supportLimit = rateLimit({
    windowMs: 10 * 60_000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_request, response) => rateLimited(response),
  })
  app.use('/api/v1', apiLimit)
  app.use('/api/v1/support/cases', supportLimit)

  app.get('/api/v1/catalog/movies', async (request, response) => {
    const query = parseQuery(catalogListQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'catalog',
      '/internal/v1/catalog/movies' + encodeQuery(query),
    )
  })
  app.get('/api/v1/catalog/search', async (request, response) => {
    const query = parseQuery(catalogSearchQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'catalog',
      '/internal/v1/catalog/search' + encodeQuery(query),
    )
  })
  app.get('/api/v1/catalog/movies/:slug', async (request, response) => {
    const slug = parseSlug(request.params.slug)
    const query = parseQuery(catalogListQuerySchema.pick({ locale: true }), request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'catalog',
      `/internal/v1/catalog/movies/${encodeURIComponent(slug)}${encodeQuery(query)}`,
    )
  })
  app.get('/api/v1/catalog/shelves/:slug', async (request, response) => {
    const slug = parseSlug(request.params.slug)
    const query = parseQuery(
      catalogListQuerySchema.pick({ locale: true, limit: true, cursor: true }),
      request,
    )
    await proxyDomainRequest(
      request,
      response,
      config,
      'catalog',
      `/internal/v1/catalog/shelves/${encodeURIComponent(slug)}${encodeQuery(query)}`,
    )
  })
  app.get('/api/v1/catalog/content', async (request, response) => {
    const query = parseQuery(catalogContentListQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'catalog',
      '/internal/v1/catalog/content' + encodeQuery(query),
    )
  })
  app.get('/api/v1/catalog/content/:kind/:slug', async (request, response) => {
    const kind = parseValue(z.enum(['article', 'policy', 'faq', 'service']), request.params.kind)
    const slug = parseSlug(request.params.slug)
    const query = parseQuery(catalogContentListQuerySchema.pick({ locale: true }), request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'catalog',
      `/internal/v1/catalog/content/${kind}/${encodeURIComponent(slug)}${encodeQuery(query)}`,
    )
  })

  app.get('/api/v1/cinema/cities', async (request, response) => {
    const query = parseQuery(
      cinemaVenueListQuerySchema.pick({ limit: true, cursor: true }),
      request,
    )
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      '/internal/v1/cinema/cities' + encodeQuery(query),
    )
  })
  app.get('/api/v1/cinema/venues', async (request, response) => {
    const query = parseQuery(cinemaVenueListQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      '/internal/v1/cinema/venues' + encodeQuery(query),
    )
  })
  app.get('/api/v1/cinema/venues/:slug', async (request, response) => {
    const slug = parseSlug(request.params.slug)
    const query = parseQuery(catalogListQuerySchema.pick({ locale: true }), request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      `/internal/v1/cinema/venues/${encodeURIComponent(slug)}${encodeQuery(query)}`,
    )
  })
  app.get('/api/v1/cinema/schedules', async (request, response) => {
    const query = parseQuery(cinemaScheduleQuerySchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      '/internal/v1/cinema/schedules' + encodeQuery(query),
    )
  })
  app.get('/api/v1/cinema/sessions/:id', async (request, response) => {
    const sessionId = parseUuid(request.params.id, 'session')
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      `/internal/v1/cinema/sessions/${sessionId}`,
    )
  })
  app.get('/api/v1/cinema/sessions/:id/layout', async (request, response) => {
    const sessionId = parseUuid(request.params.id, 'session')
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      `/internal/v1/cinema/sessions/${sessionId}/layout`,
    )
  })
  app.post('/api/v1/cinema/quotes', async (request, response) => {
    const body = parseBody(cinemaQuoteRequestSchema, request)
    await proxyDomainRequest(request, response, config, 'cinema', '/internal/v1/cinema/quotes', {
      method: 'POST',
      body,
      idempotency: true,
    })
  })
  app.get('/api/v1/cinema/quotes/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'quote')
    await proxyDomainRequest(
      request,
      response,
      config,
      'cinema',
      `/internal/v1/cinema/quotes/${id}`,
    )
  })

  app.get('/api/v1/booking/sessions/:id/seats', async (request, response) => {
    const id = parseUuid(request.params.id, 'session')
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      `/internal/v1/booking/sessions/${id}/seats`,
      {
        actorRequired: true,
      },
    )
  })
  app.post('/api/v1/booking/holds', async (request, response) => {
    const body = parseBody(seatHoldRequestSchema, request)
    await proxyDomainRequest(request, response, config, 'booking', '/internal/v1/booking/holds', {
      method: 'POST',
      body,
      actorRequired: true,
      idempotency: true,
    })
  })
  app.get('/api/v1/booking/holds/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'hold')
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      `/internal/v1/booking/holds/${id}`,
      {
        actorRequired: true,
      },
    )
  })
  app.delete('/api/v1/booking/holds/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'hold')
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      `/internal/v1/booking/holds/${id}`,
      {
        method: 'DELETE',
        actorRequired: true,
      },
    )
  })
  app.post('/api/v1/booking/checkout/quotes', async (request, response) => {
    const body = parseBody(checkoutQuoteRequestSchema, request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      '/internal/v1/booking/checkout/quotes',
      { method: 'POST', body, actorRequired: true, idempotency: true },
    )
  })
  app.get('/api/v1/booking/checkout/quotes/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'quote')
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      `/internal/v1/booking/checkout/quotes/${id}`,
      { actorRequired: true },
    )
  })
  app.post('/api/v1/booking/orders', async (request, response) => {
    const body = parseBody(createOrderRequestSchema, request)
    await proxyDomainRequest(request, response, config, 'booking', '/internal/v1/booking/orders', {
      method: 'POST',
      body,
      actorRequired: true,
      idempotency: true,
    })
  })
  app.get('/api/v1/booking/orders/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'order')
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      `/internal/v1/booking/orders/${id}`,
      {
        actorRequired: true,
      },
    )
  })
  app.post('/api/v1/booking/orders/:id/cancel', async (request, response) => {
    const id = parseUuid(request.params.id, 'order')
    assertEmptyBody(request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'booking',
      `/internal/v1/booking/orders/${id}/cancel`,
      { method: 'POST', body: {}, actorRequired: true },
    )
  })

  app.get('/api/v1/retail/products', async (request, response) => {
    const query = z
      .object({
        search: z.string().trim().min(1).max(120).optional(),
        cursor: z
          .string()
          .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
          .optional(),
        limit: z.coerce.number().int().min(1).max(50).default(20),
      })
      .strict()
    const normalizedQuery = parseValue(
      query,
      readQuery(request),
      'QUERY_INVALID',
      'Check the query parameters.',
    )
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      '/internal/v1/retail/products' + encodeQuery(normalizedQuery),
    )
  })
  app.get('/api/v1/retail/products/:slug', async (request, response) => {
    const slug = parseSlug(request.params.slug)
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      `/internal/v1/retail/products/${encodeURIComponent(slug)}`,
    )
  })
  app.get('/api/v1/retail/cart', async (request, response) => {
    await proxyDomainRequest(request, response, config, 'retail', '/internal/v1/retail/cart', {
      actorRequired: true,
    })
  })
  app.put('/api/v1/retail/cart/items/:variantId', async (request, response) => {
    const id = parseUuid(request.params.variantId, 'variant')
    const body = parseBody(z.object({ quantity: z.number().int().min(1).max(8) }).strict(), request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      `/internal/v1/retail/cart/items/${id}`,
      { method: 'PUT', body, actorRequired: true },
    )
  })
  app.delete('/api/v1/retail/cart/items/:variantId', async (request, response) => {
    const id = parseUuid(request.params.variantId, 'variant')
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      `/internal/v1/retail/cart/items/${id}`,
      { method: 'DELETE', actorRequired: true },
    )
  })
  app.post('/api/v1/retail/orders', async (request, response) => {
    assertEmptyBody(request)
    await proxyDomainRequest(request, response, config, 'retail', '/internal/v1/retail/orders', {
      method: 'POST',
      body: {},
      actorRequired: true,
      idempotency: true,
    })
  })
  app.get('/api/v1/retail/orders/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'order')
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      `/internal/v1/retail/orders/${id}`,
      {
        actorRequired: true,
      },
    )
  })
  app.post('/api/v1/retail/orders/:id/cancel', async (request, response) => {
    const id = parseUuid(request.params.id, 'order')
    assertEmptyBody(request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'retail',
      `/internal/v1/retail/orders/${id}/cancel`,
      { method: 'POST', body: {}, actorRequired: true },
    )
  })

  app.post('/api/v1/payments/attempts', async (request, response) => {
    const body = parseBody(z.object({ orderId: z.string().uuid() }).strict(), request)
    await proxyDomainRequest(
      request,
      response,
      config,
      'payments',
      '/internal/v1/payments/attempts',
      { method: 'POST', body, actorRequired: true, idempotency: true },
    )
  })
  app.get('/api/v1/payments/attempts/:id', async (request, response) => {
    const id = parseUuid(request.params.id, 'payment attempt')
    await proxyDomainRequest(
      request,
      response,
      config,
      'payments',
      `/internal/v1/payments/attempts/${id}`,
      { actorRequired: true },
    )
  })

  app.post('/api/v1/support/cases', async (request, response) => {
    const body = parseBody(
      z
        .object({
          name: z.string().trim().min(1).max(100),
          email: z.string().trim().email().max(254),
          phone: z
            .string()
            .trim()
            .regex(/^\+?[0-9 ()-]{7,19}$/)
            .optional(),
          message: z.string().trim().min(10).max(3000),
          consentAccepted: z.literal(true),
          website: z.string().max(200).optional(),
        })
        .strict(),
      request,
    )
    await proxyDomainRequest(request, response, config, 'support', '/internal/v1/support/cases', {
      method: 'POST',
      body,
      idempotency: true,
    })
  })
}

interface ProxyOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  actorRequired?: boolean
  idempotency?: boolean
}

async function proxyDomainRequest(
  request: Request,
  response: Response,
  config: GatewayConfig,
  service: ServiceName,
  path: string,
  options: ProxyOptions = {},
): Promise<void> {
  const method = options.method ?? 'GET'
  const isMutation = method !== 'GET'
  try {
    if (isMutation) assertBrowserMutation(request, config)
    const actor = options.actorRequired ? await resolveActor(request, response, config) : undefined
    const target = config.services[service]
    const headers = new Headers({
      Accept: 'application/json',
      'X-CineVerse-Service-Token': target.token,
      'X-Request-Id': String(response.locals.requestId ?? ''),
    })
    if (actor) headers.set('X-CineVerse-Actor-Id', actor)
    if (options.idempotency) {
      const key = request.header('idempotency-key')
      if (!key || key.length < 16 || key.length > 128 || !/^[-A-Za-z0-9_.:]+$/.test(key)) {
        throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
      }
      headers.set('Idempotency-Key', key)
    }
    if (method === 'GET') {
      const etag = request.header('if-none-match')
      if (etag) headers.set('If-None-Match', etag)
    } else {
      headers.set('Content-Type', 'application/json')
    }

    let upstream: globalThis.Response
    try {
      upstream = await fetch(target.url + path, {
        method,
        headers,
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(5000),
      })
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      throw new HttpError(
        timedOut ? 504 : 503,
        timedOut ? 'UPSTREAM_TIMEOUT' : 'SERVICE_UNAVAILABLE',
        timedOut ? 'The service request timed out.' : 'The service is temporarily unavailable.',
      )
    }

    response.setHeader(
      'Cache-Control',
      isMutation || options.actorRequired ? 'no-store' : 'no-cache',
    )
    for (const name of ['etag', 'x-catalog-revision', 'x-cinema-revision', 'vary']) {
      const value = upstream.headers.get(name)
      if (value) response.setHeader(name, value)
    }
    if (!isMutation && !options.actorRequired) {
      const cacheControl = upstream.headers.get('cache-control')
      if (cacheControl) response.setHeader('Cache-Control', cacheControl)
    }
    if (upstream.status === 304) {
      response.status(304).end()
      return
    }
    if (upstream.status === 204) {
      response.status(204).end()
      return
    }
    const text = await upstream.text()
    let payload: unknown
    try {
      payload = text ? JSON.parse(text) : {}
    } catch {
      throw new HttpError(502, 'UPSTREAM_INVALID', 'The service returned an invalid response.')
    }
    response.status(upstream.status).json(payload)
  } catch (error) {
    if (error instanceof HttpError) {
      response.setHeader('Cache-Control', 'no-store')
      response.status(error.status).json({
        error: { code: error.code, message: error.message, requestId: response.locals.requestId },
      })
      return
    }
    writeLog({
      level: 'error',
      event: 'gateway.proxy_failed',
      service,
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    response.status(503).json({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'The service is temporarily unavailable.',
        requestId: response.locals.requestId,
      },
    })
  }
}

async function resolveActor(
  request: Request,
  response: Response,
  config: GatewayConfig,
): Promise<string> {
  const cookies = parseCookie(request.headers.cookie ?? '')
  if (!cookies[config.sessionCookieName]) {
    throw new HttpError(401, 'SESSION_REQUIRED', 'Please sign in to continue.')
  }
  let upstream: globalThis.Response
  try {
    upstream = await fetch(`${config.identityServiceUrl}/internal/identity/session`, {
      headers: {
        Accept: 'application/json',
        'X-CineVerse-Service-Token': config.internalServiceToken,
        Cookie: request.headers.cookie ?? '',
      },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    throw new HttpError(
      503,
      'IDENTITY_UNAVAILABLE',
      'Account verification is temporarily unavailable.',
    )
  }
  for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
  let payload: unknown
  try {
    payload = await upstream.json()
  } catch {
    throw new HttpError(
      503,
      'IDENTITY_RESPONSE_INVALID',
      'Account verification is temporarily unavailable.',
    )
  }
  const user =
    payload && typeof payload === 'object' && 'user' in payload
      ? (payload as { user?: unknown }).user
      : undefined
  const parsed = z.object({ id: z.string().uuid() }).passthrough().safeParse(user)
  if (!upstream.ok || !parsed.success) {
    if (upstream.status >= 500) {
      throw new HttpError(
        503,
        'IDENTITY_UNAVAILABLE',
        'Account verification is temporarily unavailable.',
      )
    }
    throw new HttpError(401, 'SESSION_REQUIRED', 'Please sign in to continue.')
  }
  return parsed.data.id
}

function assertBrowserMutation(request: Request, config: GatewayConfig): void {
  const origin = request.header('origin')
  if (!origin || !config.runtime.corsOrigins.includes(origin)) {
    throw new HttpError(403, 'ORIGIN_INVALID', 'The request origin is not allowed.')
  }
  const cookies = parseCookie(request.headers.cookie ?? '')
  const expected = Buffer.from(cookies[config.csrfCookieName] ?? '')
  const actual = Buffer.from(request.header('x-csrf-token') ?? '')
  if (!expected.length || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw new HttpError(403, 'CSRF_INVALID', 'Refresh the page and try again.')
  }
}

function parseQuery<T extends z.ZodType>(schema: T, request: Request): z.infer<T> {
  const parsed = schema.safeParse(readQuery(request))
  if (!parsed.success) throw new HttpError(400, 'QUERY_INVALID', 'Check the query parameters.')
  return parsed.data
}

function parseBody<T extends z.ZodType>(schema: T, request: Request): z.infer<T> {
  return parseValue(schema, request.body, 'REQUEST_INVALID', 'Check the submitted fields.')
}

function parseSlug(value: string): string {
  return parseValue(
    catalogSlugParamsSchema,
    { slug: value },
    'INVALID_SLUG',
    'A valid slug is required.',
  ).slug
}

function parseValue<T extends z.ZodType>(
  schema: T,
  value: unknown,
  code = 'REQUEST_INVALID',
  message = 'Check the submitted fields.',
): z.infer<T> {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw new HttpError(400, code, message)
  return parsed.data
}

function readQuery(request: Request): Record<string, string> {
  return Object.fromEntries(
    new URL(request.originalUrl, 'http://gateway.local').searchParams.entries(),
  )
}

function encodeQuery(query: Record<string, unknown>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) params.set(key, String(value))
  }
  const encoded = params.toString()
  return encoded ? '?' + encoded : ''
}

function parseUuid(value: string, label: string): string {
  const parsed = z.string().uuid().safeParse(value)
  if (!parsed.success)
    throw new HttpError(400, 'INVALID_ID', 'A valid ' + label + ' ID is required.')
  return parsed.data
}

function assertEmptyBody(request: Request): void {
  if (
    request.body !== undefined &&
    (!request.body || typeof request.body !== 'object' || Object.keys(request.body).length > 0)
  ) {
    throw new HttpError(400, 'REQUEST_INVALID', 'This request takes no fields.')
  }
}

function rateLimited(response: Response): void {
  response.status(429).json({
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please try again later.',
      requestId: String(response.locals.requestId ?? ''),
    },
  })
}
