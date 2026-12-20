import { HttpError } from '@cineverse/http'
import { z } from 'zod'
import type { BookingConfig } from './config.js'

const movieSchema = z.object({ data: z.object({ title: z.string().min(1) }) })

/** The film's Vietnamese title, or null when it is no longer published. */
export async function getMovieTitle(config: BookingConfig, slug: string): Promise<string | null> {
  let response: Response
  try {
    response = await fetch(
      config.catalogServiceUrl +
        '/internal/v1/catalog/movies/' +
        encodeURIComponent(slug) +
        '?locale=vi',
      {
        headers: {
          Accept: 'application/json',
          'X-CineVerse-Service-Token': config.catalogServiceToken,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(3000),
      },
    )
  } catch {
    throw new HttpError(503, 'CATALOG_UNAVAILABLE', 'Film details are temporarily unavailable.')
  }
  if (response.status === 404) return null
  if (!response.ok) {
    throw new HttpError(503, 'CATALOG_UNAVAILABLE', 'Film details are temporarily unavailable.')
  }
  return movieSchema.parse(await response.json()).data.title
}
