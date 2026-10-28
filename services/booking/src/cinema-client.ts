import { cinemaSessionLayoutSchema } from '@cineverse/contracts'
import { HttpError } from '@cineverse/http'
import type { BookingConfig } from './config.js'

export type CinemaSessionLayout = ReturnType<typeof cinemaSessionLayoutSchema.parse>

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
