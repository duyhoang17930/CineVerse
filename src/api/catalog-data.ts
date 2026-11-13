import {
  publicApi,
  type CinemaVenueDto,
  type MovieDto,
  type Page,
  type ProductDto,
  type ScheduleDto,
} from './public-api'

async function collectPages<T>(readPage: (cursor?: string) => Promise<Page<T>>): Promise<T[]> {
  const rows: T[] = []
  let cursor: string | undefined
  do {
    const page = await readPage(cursor)
    rows.push(...page.data)
    cursor = page.page.nextCursor ?? undefined
  } while (cursor)
  return rows
}

const movieRequestsInFlight = new Map<string, Promise<MovieDto[]>>()
const contentRequestsInFlight = new Map<string, Promise<Record<string, unknown>[]>>()

export function listAllCatalogMovies(
  query: Record<string, string | number | undefined> = {},
): Promise<MovieDto[]> {
  const key = JSON.stringify(Object.entries(query).sort(([left], [right]) => left.localeCompare(right)))
  const active = movieRequestsInFlight.get(key)
  if (active) return active
  const request = collectPages((cursor) =>
    publicApi.catalog.listMovies({ ...query, limit: 50, ...(cursor ? { cursor } : {}) }),
  )
  movieRequestsInFlight.set(key, request)
  request.then(
    () => movieRequestsInFlight.delete(key),
    () => movieRequestsInFlight.delete(key),
  )
  return request
}

export function listAllCatalogContent(
  kind: 'article' | 'policy' | 'faq' | 'service',
  includeBody = false,
): Promise<Record<string, unknown>[]> {
  const key = kind + ':' + (includeBody ? 'body' : 'summary')
  const active = contentRequestsInFlight.get(key)
  if (active) return active
  const request = collectPages((cursor) =>
    publicApi.catalog.listContent({
      kind,
      ...(includeBody ? { includeBody: 'true' } : {}),
      limit: 50,
      ...(cursor ? { cursor } : {}),
    }),
  )
  contentRequestsInFlight.set(key, request)
  request.then(
    () => contentRequestsInFlight.delete(key),
    () => contentRequestsInFlight.delete(key),
  )
  return request
}

export async function listCatalogContentDetails(
  kind: 'article' | 'policy' | 'faq' | 'service',
  categories?: readonly string[],
): Promise<Record<string, unknown>[]> {
  const entries = await listAllCatalogContent(kind, true)
  return entries.filter((item) =>
    !categories || (typeof item.category === 'string' && categories.includes(item.category)),
  )
}

export function listAllSchedules(
  query: Record<string, string | number | undefined>,
): Promise<ScheduleDto[]> {
  return collectPages((cursor) =>
    publicApi.cinema.listSchedules({ ...query, limit: 50, ...(cursor ? { cursor } : {}) }),
  )
}

export function listAllVenues(): Promise<CinemaVenueDto[]> {
  return collectPages((cursor) =>
    publicApi.cinema.listVenues({ limit: 50, ...(cursor ? { cursor } : {}) }),
  )
}

export function searchAllCatalogMovies(query: Record<string, string | number | undefined>): Promise<MovieDto[]> {
  return collectPages((cursor) =>
    publicApi.catalog.searchMovies({ ...query, limit: 50, ...(cursor ? { cursor } : {}) }),
  )
}

export function listAllProducts(): Promise<ProductDto[]> {
  return collectPages((cursor) =>
    publicApi.retail.listProducts({ limit: 50, ...(cursor ? { cursor } : {}) }),
  )
}
