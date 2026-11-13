import type { Express, Request, Response } from 'express'
import {
  adminCatalogOverviewSchema,
  adminPaymentsOverviewSchema,
  adminSupportOverviewSchema,
} from '@cineverse/contracts'
import { HttpError, writeLog } from '@cineverse/http'
import { z } from 'zod'
import type { GatewayConfig } from './config.js'
import { proxyOwnerStaffRequest } from './admin-proxy.js'
import { resolveActor } from './bff-routes.js'

/** Registers the overview admin Gateway routes. Owned by the overview admin workstream. */
export function registerOverviewAdminRoutes(app: Express, config: GatewayConfig): void {
  app.get('/api/v1/admin/overview/catalog', async (request, response) => {
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'catalog',
      path: '/internal/v1/catalog/staff/overview',
      schema: adminCatalogOverviewSchema,
    })
  })

  app.get('/api/v1/admin/overview/payments', async (request, response) => {
    await proxyOwnerStaffRequest(request, response, config, {
      service: 'payments',
      path: '/internal/v1/payments/staff/overview',
      schema: adminPaymentsOverviewSchema,
    })
  })

  app.get('/api/v1/admin/overview/support', async (request, response) => {
    await proxySupportOverview(request, response, config)
  })
}

/**
 * Support staff routes need the separate staff service token in addition to the service token,
 * so they cannot go through `proxyOwnerStaffRequest`. Read-only; response is strictly validated.
 */
async function proxySupportOverview(
  request: Request,
  response: Response,
  config: GatewayConfig,
): Promise<void> {
  response.setHeader('Cache-Control', 'no-store')
  try {
    const actorId = await resolveActor(request, response, config)
    const target = config.services.support
    let upstream: globalThis.Response
    try {
      upstream = await fetch(target.url + '/internal/v1/support/staff/overview', {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-CineVerse-Service-Token': target.token,
          'X-CineVerse-Staff-Token': config.supportStaffServiceToken,
          'X-CineVerse-Staff-Id': actorId,
          'X-Request-Id': String(response.locals.requestId ?? ''),
          Cookie: request.headers.cookie ?? '',
        },
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(5_000),
      })
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'TimeoutError'
      throw new HttpError(
        timedOut ? 504 : 503,
        timedOut ? 'SUPPORT_TIMEOUT' : 'SUPPORT_UNAVAILABLE',
        timedOut ? 'The support request timed out.' : 'Support is temporarily unavailable.',
      )
    }

    for (const cookie of upstream.headers.getSetCookie()) response.append('Set-Cookie', cookie)
    let payload: unknown
    try {
      const text = await upstream.text()
      payload = text ? JSON.parse(text) : {}
    } catch {
      throw new HttpError(502, 'SUPPORT_RESPONSE_INVALID', 'Support returned an invalid response.')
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
        throw new HttpError(502, 'SUPPORT_RESPONSE_INVALID', 'Support returned an invalid response.')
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

    const result = adminSupportOverviewSchema.safeParse(payload)
    if (!result.success) {
      writeLog({
        level: 'error',
        event: 'gateway.owner_admin_response_invalid',
        service: 'support',
        issues: result.error.issues
          .slice(0, 5)
          .map((issue) => issue.path.join('.'))
          .join(','),
      })
      throw new HttpError(502, 'SUPPORT_RESPONSE_INVALID', 'Support returned an invalid response.')
    }
    response.status(200).json(result.data)
  } catch (error) {
    if (error instanceof HttpError) {
      response.status(error.status).json({
        error: { code: error.code, message: error.message, requestId: response.locals.requestId },
      })
      return
    }
    writeLog({
      level: 'error',
      event: 'gateway.owner_admin_proxy_failed',
      service: 'support',
      errorType: error instanceof Error ? error.name : 'UnknownError',
    })
    response.status(503).json({
      error: {
        code: 'SUPPORT_UNAVAILABLE',
        message: 'Support is temporarily unavailable.',
        requestId: response.locals.requestId,
      },
    })
  }
}
