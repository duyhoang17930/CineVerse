import {
  cinemaQuoteResponseSchema,
  cinemaSessionLayoutSchema,
  cinemaSessionSummarySchema,
  type CinemaSessionSummary,
} from '@cineverse/contracts'
import { createHash } from 'node:crypto'
import { HttpError, writeLog } from '@cineverse/http'
import type { BookingConfig } from './config.js'

export type CinemaSessionLayout = ReturnType<typeof cinemaSessionLayoutSchema.parse>
export type CinemaPriceQuote = ReturnType<typeof cinemaQuoteResponseSchema.parse>

export interface CinemaQuoteInput {
  sessionId: string
  locale: string
  tickets: Array<{ ticketClass: string; quantity: number }>
}

export async function getCinemaSessionLayout(
  config: BookingConfig,
  sessionId: string,
): Promise<CinemaSessionLayout> {
  let response: Response
  try {
    response = await fetch(
      config.cinemaServiceUrl +
        '/internal/v1/cinema/sessions/' +
        encodeURIComponent(sessionId) +
        '/layout',
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-CineVerse-Service-Token': config.cinemaServiceToken,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(3000),
      },
    )
  } catch {
    throw new HttpError(
      503,
      'CINEMA_UNAVAILABLE',
      'Session availability is temporarily unavailable.',
    )
  }

  if (response.status === 404) {
    throw new HttpError(404, 'SESSION_NOT_FOUND', 'The requested session was not found.')
  }
  if (response.status === 409) {
    throw new HttpError(409, 'SESSION_UNAVAILABLE', 'This session is not available for booking.')
  }
  if (!response.ok) {
    throw new HttpError(
      503,
      'CINEMA_UNAVAILABLE',
      'Session availability is temporarily unavailable.',
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new HttpError(
      503,
      'CINEMA_RESPONSE_INVALID',
      'Session availability is temporarily unavailable.',
    )
  }
  const data =
    payload && typeof payload === 'object' && 'data' in payload
      ? (payload as { data: unknown }).data
      : undefined
  const parsed = cinemaSessionLayoutSchema.safeParse(data)
  if (!parsed.success || parsed.data.sessionId !== sessionId) {
    throw new HttpError(
      503,
      'CINEMA_RESPONSE_INVALID',
      'Session availability is temporarily unavailable.',
    )
  }
  return parsed.data
}

/** Film, venue and time for listed orders. Orders stay readable when Cinema is unavailable. */
export async function getCinemaSessionSummaries(
  config: BookingConfig,
  sessionIds: string[],
): Promise<Map<string, CinemaSessionSummary>> {
  const ids = [...new Set(sessionIds)]
  if (!ids.length) return new Map()
  try {
    const response = await fetch(
      config.cinemaServiceUrl +
        '/internal/v1/cinema/session-summaries?ids=' +
        encodeURIComponent(ids.join(',')),
      {
        headers: {
          Accept: 'application/json',
          'X-CineVerse-Service-Token': config.cinemaServiceToken,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(3000),
      },
    )
    if (!response.ok) throw new Error('Cinema returned ' + response.status)
    const payload = (await response.json()) as { data?: unknown }
    const sessions = cinemaSessionSummarySchema.array().parse(payload.data)
    return new Map(sessions.map((session) => [session.id, session]))
  } catch {
    writeLog({ level: 'warn', event: 'booking.session_summaries_unavailable' })
    return new Map()
  }
}

export async function createCinemaPriceQuote(
  config: BookingConfig,
  ownerId: string,
  idempotencyKey: string,
  input: CinemaQuoteInput,
): Promise<CinemaPriceQuote> {
  const derivedKey =
    'booking-' +
    createHash('sha256')
      .update(ownerId + ':' + idempotencyKey)
      .digest('hex')
  const quote = await requestCinemaQuote(config, '/internal/v1/cinema/quotes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': derivedKey },
    body: JSON.stringify(input),
  })
  if (quote.sessionId !== input.sessionId) {
    throw new HttpError(
      503,
      'CINEMA_RESPONSE_INVALID',
      'The ticket price is temporarily unavailable.',
    )
  }
  return quote
}

export async function getCinemaPriceQuote(
  config: BookingConfig,
  quoteId: string,
  sessionId: string,
): Promise<CinemaPriceQuote> {
  const quote = await requestCinemaQuote(
    config,
    '/internal/v1/cinema/quotes/' + encodeURIComponent(quoteId),
    { method: 'GET' },
  )
  if (quote.id !== quoteId || quote.sessionId !== sessionId) {
    throw new HttpError(409, 'QUOTE_INVALID', 'The checkout price quote is no longer valid.')
  }
  return quote
}

async function requestCinemaQuote(
  config: BookingConfig,
  path: string,
  requestOptions: { method: 'GET' | 'POST'; headers?: Record<string, string>; body?: string },
): Promise<CinemaPriceQuote> {
  let response: Response
  try {
    response = await fetch(config.cinemaServiceUrl + path, {
      ...requestOptions,
      headers: {
        Accept: 'application/json',
        'X-CineVerse-Service-Token': config.cinemaServiceToken,
        ...requestOptions.headers,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    throw new HttpError(503, 'CINEMA_UNAVAILABLE', 'The ticket price is temporarily unavailable.')
  }

  if (response.status === 404) {
    throw new HttpError(404, 'CINEMA_QUOTE_NOT_FOUND', 'The ticket price quote was not found.')
  }
  if (response.status === 410) {
    throw new HttpError(409, 'QUOTE_EXPIRED', 'Request a new checkout quote.')
  }
  if (response.status === 409) {
    const upstreamCode = await readUpstreamCode(response)
    const code = upstreamCode === 'PRICE_UNAVAILABLE' ? upstreamCode : 'PRICE_UNAVAILABLE'
    throw new HttpError(409, code, 'An approved ticket price is not available for this selection.')
  }
  if (!response.ok) {
    throw new HttpError(503, 'CINEMA_UNAVAILABLE', 'The ticket price is temporarily unavailable.')
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new HttpError(
      503,
      'CINEMA_RESPONSE_INVALID',
      'The ticket price is temporarily unavailable.',
    )
  }
  const data =
    payload && typeof payload === 'object' && 'data' in payload
      ? (payload as { data: unknown }).data
      : undefined
  const parsed = cinemaQuoteResponseSchema.safeParse(data)
  if (!parsed.success) {
    throw new HttpError(
      503,
      'CINEMA_RESPONSE_INVALID',
      'The ticket price is temporarily unavailable.',
    )
  }
  return parsed.data
}

async function readUpstreamCode(response: Response): Promise<string | undefined> {
  try {
    const payload: unknown = await response.json()
    if (
      payload &&
      typeof payload === 'object' &&
      'error' in payload &&
      payload.error &&
      typeof payload.error === 'object' &&
      'code' in payload.error &&
      typeof payload.error.code === 'string'
    ) {
      return payload.error.code
    }
  } catch {
    return undefined
  }
  return undefined
}
