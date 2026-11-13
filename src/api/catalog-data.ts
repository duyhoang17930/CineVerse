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

export function listAllCatalogMovies(
  query: Record<string, string | number | undefined> = {},
): Promise<MovieDto[]> {
  return collectPages((cursor) =>
    publicApi.catalog.listMovies({ ...query, limit: 50, ...(cursor ? { cursor } : {}) }),
  )
}

export function listAllCatalogContent(
  kind: 'article' | 'policy' | 'faq' | 'service',
): Promise<Record<string, unknown>[]> {
  return collectPages((cursor) =>
    publicApi.catalog.listContent({ kind, limit: 50, ...(cursor ? { cursor } : {}) }),
  )
}

export async function listCatalogContentDetails(
  kind: 'article' | 'policy' | 'faq' | 'service',
  categories?: readonly string[],
): Promise<Record<string, unknown>[]> {
  const summaries = await listAllCatalogContent(kind)
  const selected = summaries.filter((item) =>
    !categories || (typeof item.category === 'string' && categories.includes(item.category)),
  )
  const details: Record<string, unknown>[] = []
  const batchSize = 8
  for (let offset = 0; offset < selected.length; offset += batchSize) {
    const batch = selected.slice(offset, offset + batchSize)
    const loaded = await Promise.all(
      batch.map((item) =>
        publicApi.catalog.getContent(kind, String(item.slug)).then(({ data }) => data),
      ),
    )
    details.push(...loaded)
  }
  return details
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
