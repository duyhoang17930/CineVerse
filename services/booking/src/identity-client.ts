import type { TicketEmail } from '@cineverse/contracts'
import { HttpError } from '@cineverse/http'
import type { BookingConfig } from './config.js'

export async function getAvailableStars(config: BookingConfig, userId: string): Promise<bigint> {
  const payload = await requestIdentity(
    config,
    '/internal/v1/identity/stars/' + encodeURIComponent(userId),
    { method: 'GET' },
  )
  const data = readData(payload)
  if (
    !data ||
    typeof data !== 'object' ||
    !('userId' in data) ||
    data.userId !== userId ||
    !('availableStars' in data) ||
    typeof data.availableStars !== 'string' ||
    !/^\d+$/.test(data.availableStars)
  ) {
    throw new HttpError(
      503,
      'IDENTITY_RESPONSE_INVALID',
      'Member benefits are temporarily unavailable.',
    )
  }
  return BigInt(data.availableStars)
}

export async function reserveIdentityStars(
  config: BookingConfig,
  input: { userId: string; orderId: string; points: number },
): Promise<void> {
  await requestIdentity(config, '/internal/v1/identity/stars/reservations', {
    method: 'POST',
    idempotencyKey: input.orderId + ':reserve',
    body: input,
  })
}

export async function releaseIdentityStars(
  config: BookingConfig,
  input: { userId: string; orderId: string },
): Promise<void> {
  await requestIdentity(
    config,
    '/internal/v1/identity/stars/reservations/' + encodeURIComponent(input.orderId) + '/release',
    {
      method: 'POST',
      idempotencyKey: input.orderId + ':release',
      body: { userId: input.userId },
    },
  )
}

export async function captureIdentityStars(
  config: BookingConfig,
  input: { userId: string; orderId: string },
): Promise<void> {
  await requestIdentity(
    config,
    '/internal/v1/identity/stars/reservations/' + encodeURIComponent(input.orderId) + '/capture',
    {
      method: 'POST',
      idempotencyKey: input.orderId + ':capture',
      body: { userId: input.userId },
    },
  )
}

/** Identity credits each order once, so retries are safe. */
export async function earnIdentityStars(
  config: BookingConfig,
  input: { userId: string; orderId: string; points: number },
): Promise<void> {
  await requestIdentity(config, '/internal/v1/identity/stars/earnings', {
    method: 'POST',
    body: input,
  })
}

/** Identity owns the account address and the mail server, so it sends the message. */
export async function sendIdentityTicketEmail(
  config: BookingConfig,
  ticket: TicketEmail,
): Promise<void> {
  await requestIdentity(config, '/internal/v1/identity/ticket-emails', {
    method: 'POST',
    body: ticket,
    timeoutMs: 40_000,
  })
}

async function requestIdentity(
  config: BookingConfig,
  path: string,
  options: { method: 'GET' | 'POST'; idempotencyKey?: string; body?: unknown; timeoutMs?: number },
): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(config.identityServiceUrl + path, {
      method: options.method,
      headers: {
        Accept: 'application/json',
        'X-CineVerse-Service-Token': config.identityStarsServiceToken,
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      cache: 'no-store',
      signal: AbortSignal.timeout(options.timeoutMs ?? 3000),
    })
  } catch {
    throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'Member benefits are temporarily unavailable.')
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    if (!response.ok) {
      throw new HttpError(
        503,
        'IDENTITY_UNAVAILABLE',
        'Member benefits are temporarily unavailable.',
      )
    }
    throw new HttpError(
      503,
      'IDENTITY_RESPONSE_INVALID',
      'Member benefits are temporarily unavailable.',
    )
  }
  if (!response.ok) {
    const upstreamCode = readErrorCode(payload)
    throw new HttpError(
      response.status >= 500 ? 503 : response.status,
      upstreamCode ?? 'IDENTITY_REQUEST_FAILED',
      'Member benefits are temporarily unavailable.',
    )
  }
  return payload
}

function readData(payload: unknown): unknown {
  return payload && typeof payload === 'object' && 'data' in payload
    ? (payload as { data: unknown }).data
    : undefined
}

function readErrorCode(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object' || !('error' in payload)) return undefined
  const error = (payload as { error?: unknown }).error
  if (!error || typeof error !== 'object' || !('code' in error)) return undefined
  return typeof (error as { code?: unknown }).code === 'string'
    ? (error as { code: string }).code
    : undefined
}
