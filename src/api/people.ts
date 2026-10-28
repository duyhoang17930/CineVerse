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
  const movies = await publicApi.catalog.listMovies({ limit: 20 })
  const details = await Promise.all(
    movies.data.map((movie) => publicApi.catalog.getMovie(movie.slug)),
  )
  const people = new Map<string, CatalogPerson>()
  for (const response of details) {
    const movie = response.data as MovieDetailDto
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
