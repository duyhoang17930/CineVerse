import { publicApi, type MovieDetailDto } from './public-api'

export type CatalogPerson = {
  slug: string
  name: string
  role: 'cast' | 'director'
  movies: Array<{ slug: string; title: string; poster: string | null }>
}

export function personSlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export async function listCatalogPeople(role: 'cast' | 'director'): Promise<CatalogPerson[]> {
  const movies: Array<{ slug: string; title: string; artwork?: { poster: string | null } }> = []
  let cursor: string | undefined
  do {
    const page = await publicApi.catalog.listMovies({ limit: 50, ...(cursor ? { cursor } : {}) })
    movies.push(...page.data)
    cursor = page.page.nextCursor ?? undefined
  } while (cursor)

  let nextDetail = 0
  const details: MovieDetailDto[] = []
  const readDetails = async () => {
    while (nextDetail < movies.length) {
      const movie = movies[nextDetail++]!
      const result = await publicApi.catalog.getMovie(movie.slug)
      details.push(result.data)
    }
  }
  await Promise.all(Array.from({ length: Math.min(8, movies.length) }, readDetails))
  const people = new Map<string, CatalogPerson>()
  for (const movie of details) {
    for (const credit of movie.credits) {
      const name = typeof credit.displayName === 'string' ? credit.displayName : ''
      if (!name || credit.role !== role) continue
      const slug = personSlug(name)
      if (!slug) continue
      const person = people.get(slug) ?? { slug, name, role, movies: [] }
      person.movies.push({ slug: movie.slug, title: movie.title, poster: movie.artwork.poster })
      people.set(slug, person)
    }
  }
  return [...people.values()].sort((left, right) => left.name.localeCompare(right.name, 'vi'))
}
