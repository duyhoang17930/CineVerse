import type { Article, Cinema, Movie, Person, Product, Promotion } from '../types'

// UI-facing ports. Real adapters should implement these from published gateway contracts.
// The current workspace has no service schema or public route map, so the UI uses fixtures.
export interface MovieCatalogPort {
  list(): Promise<Movie[]>
  getBySlug(slug: string): Promise<Movie | null>
}

export interface CinemaCatalogPort {
  list(): Promise<Cinema[]>
  getBySlug(slug: string): Promise<Cinema | null>
}

export interface EditorialPort {
  list(): Promise<Article[]>
  getBySlug(slug: string): Promise<Article | null>
}

export interface PromotionPort {
  list(): Promise<Promotion[]>
}

export interface PeoplePort {
  list(): Promise<Person[]>
}

export interface CommercePort {
  listProducts(): Promise<Product[]>
}
