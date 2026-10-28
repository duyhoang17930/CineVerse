import type { CinemaSummary, Concession, MovieSummary, Session } from '../../domain/catalog'

export interface CatalogPort {
  list(): Promise<readonly MovieSummary[]>
  getBySlug(slug: string): Promise<MovieSummary | null>
}
export interface CinemaPort {
  list(): Promise<readonly CinemaSummary[]>
}
export interface SchedulingPort {
  list(movieId: string, cinemaId: string, date: string): Promise<readonly Session[]>
}
export interface ConcessionsPort {
  list(): Promise<readonly Concession[]>
}
