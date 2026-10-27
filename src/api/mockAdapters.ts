import {
  articles as articleFixtures,
  cinemas as cinemaFixtures,
  movies as movieFixtures,
  people as peopleFixtures,
  products as productFixtures,
  promotions as promotionFixtures,
} from '../data'
import type { Article, Cinema, Movie, Person, Product, Promotion } from '../types'

// Replace these adapters one domain at a time when the gateway contracts are available.
// Keeping the same async shape lets screens switch from fixtures to public API responses.
export const movieCatalog = {
  async list(): Promise<Movie[]> {
    return movieFixtures
  },
  async getBySlug(slug: string): Promise<Movie | null> {
    return movieFixtures.find((item) => item.slug === slug) ?? null
  },
}
export const cinemaCatalog = {
  async list(): Promise<Cinema[]> {
    return cinemaFixtures
  },
  async getBySlug(slug: string): Promise<Cinema | null> {
    return cinemaFixtures.find((item) => item.slug === slug) ?? null
  },
}
export const editorialCatalog = {
  async list(): Promise<Article[]> {
    return articleFixtures
  },
  async getBySlug(slug: string): Promise<Article | null> {
    return articleFixtures.find((item) => item.slug === slug) ?? null
  },
}
export const promotionCatalog = {
  async list(): Promise<Promotion[]> {
    return promotionFixtures
  },
}
export const peopleCatalog = {
  async list(): Promise<Person[]> {
    return peopleFixtures
  },
}
export const commerceCatalog = {
  async listProducts(): Promise<Product[]> {
    return productFixtures
  },
}

// Synchronous fixture snapshots are convenient for purely presentational components.
export const movies = movieFixtures
export const cinemas = cinemaFixtures
export const articles = articleFixtures
export const promotions = promotionFixtures
export const people = peopleFixtures
export const products = productFixtures
