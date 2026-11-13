export type Artwork = {
  poster: string | null
  landscape: string | null
  hero: string | null
}

// Unknown facts stay absent; shelf metadata must not invent detail-page facts.
export interface MovieSummary {
  slug: string
  title: string
  artwork: Artwork
  sourceMedia?: Array<{
    kind: 'poster' | 'landscape' | 'trailer' | 'cover' | 'still'
    url: string
    sourcePageUrl: string | null
    rightsStatus: 'reference_only' | 'licensed' | 'rejected'
    position?: number
  }>
  trailerUrl?: string | null
  score?: number
  age?: 'P' | 'K' | 'T13' | 'T16' | 'T18'
}

export interface CinemaSummary {
  slug: string
  name: string
  city: string
}

export interface Session {
  id: string
  movieId: string
  cinemaId: string
  date: string
  time: string
  format: string
  auditoriumId: string | null
}

export interface Concession {
  id: string
  name: string
  description: string
  price: number
  image: string
  recommendedTickets?: number
}

export interface TicketQuote {
  sessionId: string
  seatIds: readonly string[]
  ticketType: string
  price: number
}
