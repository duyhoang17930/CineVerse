import { nowShowing } from '../../fixtures/movies'
import { bookingVenues, concessions, sessions } from '../../fixtures/booking'
import type { CatalogPort, CinemaPort, ConcessionsPort, SchedulingPort } from '../ports/catalog'

export type MockScenario = 'ready' | 'empty' | 'error' | 'loading'

// Delay is explicit so consumers can exercise loading without a permanently hung promise.
export function createCinemaServices(scenario: MockScenario = 'ready', delayMs = 500) {
  async function respond<T>(value: T, empty: T): Promise<T> {
    if (scenario === 'loading') await new Promise((resolve) => setTimeout(resolve, delayMs))
    if (scenario === 'error') throw new Error('Không thể tải dữ liệu. Vui lòng thử lại.')
    return scenario === 'empty' ? empty : value
  }
  const catalog: CatalogPort = {
    list: () => respond(nowShowing, []),
    getBySlug: (slug) => respond(nowShowing.find((movie) => movie.slug === slug) ?? null, null),
  }
  const cinemas: CinemaPort = { list: () => respond(bookingVenues, []) }
  const scheduling: SchedulingPort = {
    list: (movieId, cinemaId, date) =>
      respond(
        sessions.filter(
          (session) =>
            session.movieId === movieId && session.cinemaId === cinemaId && session.date === date,
        ),
        [],
      ),
  }
  const food: ConcessionsPort = { list: () => respond(concessions, []) }
  return { catalog, cinemas, scheduling, concessions: food }
}
