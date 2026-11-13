import type { Request, Response } from 'express'
import { HttpError, writeLog } from '@cineverse/http'
import { z } from 'zod'
import type { GatewayConfig } from './config.js'
import { assertBrowserMutation, resolveActor } from './bff-routes.js'

export type OwnerStaffService = 'catalog' | 'cinema' | 'booking' | 'retail' | 'payments'

const serviceLabels: Record<OwnerStaffService, string> = {
  catalog: 'Catalog',
  cinema: 'Cinema',
  booking: 'Booking',
  retail: 'Retail',
  payments: 'Payments',
}

/**
 * Forwards one admin request to an owner service's staff API.
 *
 * The Gateway resolves the staff actor from the Identity session, enforces Origin/CSRF for
 * writes, forwards the Idempotency-Key for retryable commands, and validates the owner
 * response against a strict schema before it reaches the browser.
 */
export async function proxyOwnerStaffRequest(
  request: Request,
  response: Response,
  config: GatewayConfig,
  options: {
    service: OwnerStaffService
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
    path: string
    body?: unknown
    idempotency?: boolean
    schema: z.ZodType
  },
): Promise<void> {
  const label = serviceLabels[options.service]
  const code = options.service.toUpperCase()
  try {
    const method = options.method ?? 'GET'
    if (method !== 'GET') assertBrowserMutation(request, config)
    const actorId = await resolveActor(request, response, config)
    const target = config.services[options.service]
    const headers = new Headers({
      Accept: 'application/json',
      'X-CineVerse-Service-Token': target.token,
      'X-CineVerse-Staff-Id': actorId,
      'X-Request-Id': String(response.locals.requestId ?? ''),
      Cookie: request.headers.cookie ?? '',
    })
    if (options.body !== undefined) headers.set('Content-Type', 'application/json')
    if (options.idempotency) {
      const key = request.header('idempotency-key')
      if (!key || key.length < 16 || key.length > 128 || !/^[-A-Za-z0-9_.:]+$/.test(key)) {
        throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key is required.')
      }
      headers.set('Idempotency-Key', key)
    }

    let upstream: globalThis.Response
    try {
      upstream = await fetch(target.url + options.path, {
        method,
        headers,
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(8_000),
      })
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      throw new HttpError(
        timedOut ? 504 : 503,
        timedOut ? `${code}_TIMEOUT` : `${code}_UNAVAILABLE`,
        timedOut ? `The ${label} request timed out.` : `${label} is temporarily unavailable.`,
      )
    }

    response.setHeader('Cache-Control', 'no-store')
    if (upstream.headers.get('idempotent-replay') === 'true') {
      response.setHeader('Idempotent-Replay', 'true')
    }
    for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
    let payload: unknown
    try {
      const text = await upstream.text()
      payload = text ? JSON.parse(text) : {}
    } catch {
      throw new HttpError(502, `${code}_RESPONSE_INVALID`, `${label} returned an invalid response.`)
    }

    if (!upstream.ok) {
      const error = z
        .object({
          error: z
            .object({
              code: z.string().max(80),
              message: z.string().max(300),
              requestId: z.string().max(100).optional(),
            })
            .passthrough(),
        })
        .passthrough()
        .safeParse(payload)
      if (!error.success) {
        throw new HttpError(
          502,
          `${code}_RESPONSE_INVALID`,
          `${label} returned an invalid response.`,
        )
      }
      response.status(upstream.status).json({
        error: {
          code: error.data.error.code,
          message: error.data.error.message,
          requestId: error.data.error.requestId ?? response.locals.requestId,
        },
      })
      return
    }

    const result = options.schema.safeParse(payload)
    if (!result.success) {
      writeLog({
        level: 'error',
        event: 'gateway.owner_admin_response_invalid',
        service: options.service,
        issues: result.error.issues
          .slice(0, 5)
          .map((issue) => issue.path.join('.'))
          .join(','),
      })
      throw new HttpError(502, `${code}_RESPONSE_INVALID`, `${label} returned an invalid response.`)
    }
    response.status(upstream.status).json(result.data)
  } catch (error) {
    response.setHeader('Cache-Control', 'no-store')
    if (error instanceof HttpError) {
      response.status(error.status).json({
        error: { code: error.code, message: error.message, requestId: response.locals.requestId },
      })
      return
    }
    writeLog({
      level: 'error',
      event: 'gateway.owner_admin_proxy_failed',
      service: options.service,
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    response.status(503).json({
      error: {
        code: `${code}_UNAVAILABLE`,
        message: `${label} is temporarily unavailable.`,
        requestId: response.locals.requestId,
      },
    })
  }
}

/** Parses a strict JSON body or rejects it with a stable validation error. */
export function parseAdminBody<T extends z.ZodType>(schema: T, request: Request): z.infer<T> {
  const parsed = schema.safeParse(request.body)
  if (!parsed.success) {
    const first = parsed.error.issues[0]
    const field = first?.path.join('.') || 'request'
    throw new HttpError(400, 'REQUEST_INVALID', `Check the submitted fields (${field}).`)
  }
  return parsed.data
}

export function parseAdminQuery<T extends z.ZodType>(schema: T, request: Request): z.infer<T> {
  const query = Object.fromEntries(
    new URL(request.originalUrl, 'http://gateway.local').searchParams.entries(),
  )
  const parsed = schema.safeParse(query)
  if (!parsed.success) throw new HttpError(400, 'QUERY_INVALID', 'Check the query parameters.')
  return parsed.data
}

export function parseAdminId(value: unknown, label: string): string {
  const parsed = z.string().uuid().safeParse(value)
  if (!parsed.success) throw new HttpError(400, 'INVALID_ID', `A valid ${label} ID is required.`)
  return parsed.data
}

export function encodeAdminQuery(query: Record<string, unknown>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const encoded = params.toString()
  return encoded ? '?' + encoded : ''
}

/** Express 5 forwards rejected async handlers; this keeps route files compact. */
export type AdminRouteHandler = (request: Request, response: Response) => Promise<void>
