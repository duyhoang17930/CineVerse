import type { MovieSummary, Session } from '../domain/catalog'
import type { CatalogPort, CinemaPort, SchedulingPort } from '../services/ports/catalog'
import { PublicApiError, publicApiRequest } from './client'

export interface Page<T> {
  data: T[]
  page: { limit: number; nextCursor: string | null }
}

export interface MovieDto extends MovieSummary {
  locale: string
  releaseDate?: string | null
  genres: Array<{ slug: string; name: string }>
  credits?: Array<{ displayName: string; role: string; characterName?: string | null }>
}

export type MovieCreditDto = {
  id?: string
  displayName: string
  role: string
  characterName?: string | null
}

export interface MovieDetailDto extends MovieDto {
  synopsis: string | null
  releaseDate: string | null
  durationMinutes: number | null
  releaseStatus: 'now_showing' | 'coming_soon' | 'ended'
  credits: MovieCreditDto[]
}

export interface CinemaVenueDto {
  slug: string
  name: string
  city: { slug: string; name: string }
}

export interface CinemaVenueDetailDto extends CinemaVenueDto {
  timezone: string
  address: string
  phone: string | null
  websiteUrl: string | null
  facilities: Array<Record<string, unknown>>
  contacts: Array<Record<string, unknown>>
  auditoriums: Array<Record<string, unknown>>
  gallery: Array<{ url: string; alt: string }>
}

export interface ScheduleDto extends Session {
  version: number
  cinemaName: string
  city: { slug: string; name: string }
  startsAt: string
  endsAt: string
  layoutVersion: number
}

export interface ConcessionOfferDto {
  code: string
  label: string
  amount: number
  currency: string
}

export interface SeatLayoutDto {
  sessionId: string
  sessionVersion: number
  layoutVersion: number
  layout: {
    groups: Array<{
      id: string
      row: string
      column: number
      places: string[]
      type: 'single' | 'vip' | 'couple' | 'triple'
      status: 'active' | 'blocked'
    }>
  }
}

export interface TicketQuoteDto {
  id: string
  sessionId: string
  sessionVersion: number
  priceVersions: Array<{ ruleId: string; version: number }>
  lines: Array<{
    ticketClass: string
    label: string
    quantity: number
    unitAmount: number
    unitFee: number
    totalAmount: number
    currency: string
  }>
  totalAmount: number
  currency: string
  expiresAt: string
}

export interface SeatHoldDto {
  id: string
  sessionId: string
  layoutVersion: number
  status: 'active' | 'released' | 'expired' | 'converted'
  seatIds: string[]
  expiresAt: string
}

export interface BookingOrderDto {
  id: string
  status: string
  totalAmount: number
  currency: string
  createdAt: string
  expiresAt: string
  seatIds: string[]
  lines: Array<Record<string, unknown>>
}

export interface BookingTicketDto {
  id: string
  sessionId: string
  status: string
  totalAmount: number
  currency: string
  createdAt: string
  expiresAt: string
  seatIds: string[]
  lines: Array<{ kind: string; label: string; quantity: number; totalAmount: number }>
  session: {
    movieId: string
    cinemaName: string
    date: string
    time: string
    format: string
    auditoriumId: string
  } | null
}

export interface ProductDto {
  id: string
  slug: string
  title: string
  description: string
  category: string
  imageUrl: string | null
  variants: Array<{
    id: string
    sku: string
    label: string
    price: number
    currency: string
    availableQuantity: number
    priceVersion: number
  }>
}

export interface RetailCartDto {
  id: string
  items: Array<{
    variantId: string
    sku: string
    productSlug: string
    productTitle: string
    variantLabel: string
    quantity: number
    unitAmount: number | null
    currency: string | null
    availableQuantity: number
    priceVersion: number | null
    available: boolean
  }>
}

export interface RetailOrderDto {
  id: string
  status: string
  totalAmount: number
  currency: string
  createdAt: string
  expiresAt: string
  lines: Array<{
    sku: string
    productSlug: string
    productTitle: string
    variantLabel: string
    quantity: number
    unitAmount: number
    totalAmount: number
    currency: string
  }>
}

/** Ticket orders belong to Booking, CineTag shop orders to Retail. */
export type PaymentOrderType = 'booking' | 'retail'

export interface PaymentAttemptDto {
  id: string
  orderId: string
  orderType: PaymentOrderType
  amount: number
  currency: string
  status: string
  provider: string
  createdAt: string
  expiresAt: string | null
}

export interface PaymentAttemptResponse {
  data: PaymentAttemptDto
  providerAvailable: boolean
  /** VNPay payment page for a pending attempt; null when it can no longer be paid. */
  paymentUrl?: string | null
}

export function createIdempotencyKey(): string {
  return crypto.randomUUID()
}

export const publicApi = {
  auth: {
    register: (input: { email: string; password: string; displayName?: string }) =>
      publicApiRequest<{
        user?: { id: string; email: string | null; displayName: string | null }
        status?: string
      }>('/api/auth/register', { method: 'POST', body: JSON.stringify(input) }),
    login: (input: { email: string; password: string }) =>
      publicApiRequest<{ user: { id: string; email: string | null; displayName: string | null } }>(
        '/api/auth/login',
        { method: 'POST', body: JSON.stringify(input) },
      ),
    logout: () => publicApiRequest<void>('/api/auth/logout', { method: 'POST', body: '{}' }),
    recover: (email: string) =>
      publicApiRequest<{ status: 'if_account_exists_email_sent' }>('/api/auth/recovery', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    verify: (input: { tokenHash: string; type: 'signup' | 'email' | 'recovery' }) =>
      publicApiRequest<{ user: { id: string; email: string | null; displayName: string | null } }>(
        '/api/auth/verify',
        { method: 'POST', body: JSON.stringify(input) },
      ),
    updatePassword: (password: string) =>
      publicApiRequest<void>('/api/auth/password', {
        method: 'POST',
        body: JSON.stringify({ password }),
      }),
    session: () =>
      publicApiRequest<{
        user: { id: string; email: string | null; displayName: string | null } | null
      }>('/api/auth/session'),
    profile: () =>
      publicApiRequest<{ profile: { id: string; displayName: string | null } }>(
        '/api/account/profile',
      ),
    updateProfile: (displayName: string) =>
      publicApiRequest<{ profile: { id: string; displayName: string | null } }>(
        '/api/account/profile',
        { method: 'PATCH', body: JSON.stringify({ displayName }) },
      ),
    membership: () =>
      publicApiRequest<{ membership: Record<string, unknown> }>('/api/account/membership'),
    consents: () =>
      publicApiRequest<{ consents: Array<Record<string, unknown>> }>('/api/account/consents'),
    recordConsent: (
      input: {
        purpose: 'terms' | 'privacy' | 'marketing'
        policyVersion: string
        accepted: boolean
      },
      idempotencyKey = createIdempotencyKey(),
    ) =>
      publicApiRequest<{ consent: Record<string, unknown> }>('/api/account/consents', {
        method: 'POST',
        headers: mutationHeaders(idempotencyKey),
        body: JSON.stringify(input),
      }),
  },
  catalog: {
    listMovies: (query: Record<string, string | number | undefined> = {}) =>
      publicApiRequest<Page<MovieDto>>('/api/v1/catalog/movies' + queryString(query)),
    searchMovies: (query: Record<string, string | number | undefined>) =>
      publicApiRequest<Page<MovieDto>>('/api/v1/catalog/search' + queryString(query)),
    getMovie: (slug: string, locale = 'vi') =>
      publicApiRequest<{ data: MovieDetailDto }>(
        `/api/v1/catalog/movies/${segment(slug)}${queryString({ locale })}`,
      ),
    getShelf: (slug: string, query: Record<string, string | number | undefined> = {}) =>
      publicApiRequest<{
        data: { slug: string; title: string; movies: MovieDto[] }
        page: Page<MovieDto>['page']
      }>(`/api/v1/catalog/shelves/${segment(slug)}${queryString(query)}`),
    listContent: (query: Record<string, string | number | undefined>) =>
      publicApiRequest<Page<Record<string, unknown>>>(
        '/api/v1/catalog/content' + queryString(query),
      ),
    getContent: (kind: 'article' | 'policy' | 'faq' | 'service', slug: string, locale = 'vi') =>
      publicApiRequest<{ data: Record<string, unknown> }>(
        `/api/v1/catalog/content/${kind}/${segment(slug)}${queryString({ locale })}`,
      ),
  },
  cinema: {
    listCities: (query: Record<string, string | number | undefined> = {}) =>
      publicApiRequest<Page<{ slug: string; name: string; countryCode: string }>>(
        '/api/v1/cinema/cities' + queryString(query),
      ),
    listVenues: (query: Record<string, string | number | undefined> = {}) =>
      publicApiRequest<Page<CinemaVenueDto>>('/api/v1/cinema/venues' + queryString(query)),
    getVenue: (slug: string, locale = 'vi') =>
      publicApiRequest<{ data: CinemaVenueDetailDto }>(
        `/api/v1/cinema/venues/${segment(slug)}${queryString({ locale })}`,
      ),
    listSchedules: (query: Record<string, string | number | undefined>) =>
      publicApiRequest<Page<ScheduleDto>>('/api/v1/cinema/schedules' + queryString(query)),
    /** Dates (YYYY-MM-DD, venue-local), venue slugs and movie slugs that still have bookable sessions. */
    getScheduleAvailability: (query: {
      movieSlug?: string
      venueSlug?: string
      citySlug?: string
      date?: string
    }) =>
      publicApiRequest<{ data: { dates: string[]; venues: string[]; movies: string[] } }>(
        '/api/v1/cinema/schedule-availability' + queryString(query),
      ),
    getSession: (id: string) =>
      publicApiRequest<{ data: ScheduleDto }>(`/api/v1/cinema/sessions/${segment(id)}`),
    getSeatLayout: (id: string) =>
      publicApiRequest<{ data: SeatLayoutDto }>(`/api/v1/cinema/sessions/${segment(id)}/layout`),
    createQuote: (
      input: {
        sessionId: string
        locale?: string
        tickets: Array<{ ticketClass: string; quantity: number }>
      },
      idempotencyKey = createIdempotencyKey(),
    ) =>
      publicApiRequest<{ data: TicketQuoteDto }>('/api/v1/cinema/quotes', {
        method: 'POST',
        headers: mutationHeaders(idempotencyKey),
        body: JSON.stringify({ locale: 'vi', ...input }),
      }),
    getQuote: (id: string) =>
      publicApiRequest<{ data: TicketQuoteDto }>(`/api/v1/cinema/quotes/${segment(id)}`),
  },
  booking: {
    listConcessions: (locale = 'vi') =>
      publicApiRequest<{ data: ConcessionOfferDto[] }>(
        '/api/v1/booking/concessions' + queryString({ locale }),
      ),
    getSeats: (sessionId: string) =>
      publicApiRequest<{ data: Record<string, unknown> }>(
        `/api/v1/booking/sessions/${segment(sessionId)}/seats`,
      ),
    createHold: (
      input: { sessionId: string; seatIds: string[] },
      idempotencyKey = createIdempotencyKey(),
    ) =>
      publicApiRequest<{ data: SeatHoldDto }>('/api/v1/booking/holds', {
        method: 'POST',
        headers: mutationHeaders(idempotencyKey),
        body: JSON.stringify(input),
      }),
    getHold: (id: string) =>
      publicApiRequest<{ data: SeatHoldDto }>(`/api/v1/booking/holds/${segment(id)}`),
    releaseHold: (id: string) =>
      publicApiRequest<{ data: SeatHoldDto }>(`/api/v1/booking/holds/${segment(id)}`, {
        method: 'DELETE',
      }),
    createCheckoutQuote: (
      input: Record<string, unknown>,
      idempotencyKey = createIdempotencyKey(),
    ) =>
      publicApiRequest<{ data: Record<string, unknown> }>('/api/v1/booking/checkout/quotes', {
        method: 'POST',
        headers: mutationHeaders(idempotencyKey),
        body: JSON.stringify(input),
      }),
    getCheckoutQuote: (id: string) =>
      publicApiRequest<{ data: Record<string, unknown> }>(
        `/api/v1/booking/checkout/quotes/${segment(id)}`,
      ),
    createOrder: (quoteId: string, idempotencyKey = createIdempotencyKey()) =>
      publicApiRequest<{ data: BookingOrderDto }>('/api/v1/booking/orders', {
        method: 'POST',
        headers: mutationHeaders(idempotencyKey),
        body: JSON.stringify({ quoteId }),
      }),
    listOrders: (query: { cursor?: string; limit?: number } = {}) =>
      publicApiRequest<Page<BookingTicketDto>>('/api/v1/booking/orders' + queryString(query)),
    getOrder: (id: string) =>
      publicApiRequest<{ data: BookingOrderDto }>(`/api/v1/booking/orders/${segment(id)}`),
    cancelOrder: (id: string) =>
      publicApiRequest<{ data: BookingOrderDto }>(`/api/v1/booking/orders/${segment(id)}/cancel`, {
        method: 'POST',
        body: '{}',
      }),
  },
  retail: {
    listProducts: (query: Record<string, string | number | undefined> = {}) =>
      publicApiRequest<Page<ProductDto>>('/api/v1/retail/products' + queryString(query)),
    getProduct: (slug: string) =>
      publicApiRequest<{ data: ProductDto }>(`/api/v1/retail/products/${segment(slug)}`),
    getCart: () => publicApiRequest<{ data: RetailCartDto }>('/api/v1/retail/cart'),
    setCartItem: (variantId: string, quantity: number) =>
      publicApiRequest<{ data: RetailCartDto }>(`/api/v1/retail/cart/items/${segment(variantId)}`, {
        method: 'PUT',
        body: JSON.stringify({ quantity }),
      }),
    removeCartItem: (variantId: string) =>
      publicApiRequest<{ data: RetailCartDto }>(`/api/v1/retail/cart/items/${segment(variantId)}`, {
        method: 'DELETE',
      }),
    createOrder: (idempotencyKey = createIdempotencyKey()) =>
      publicApiRequest<{ data: RetailOrderDto }>('/api/v1/retail/orders', {
        method: 'POST',
        headers: mutationHeaders(idempotencyKey),
        body: '{}',
      }),
    getOrder: (id: string) =>
      publicApiRequest<{ data: RetailOrderDto }>(`/api/v1/retail/orders/${segment(id)}`),
    listOrders: (query: { cursor?: string; limit?: number } = {}) =>
      publicApiRequest<Page<RetailOrderDto>>('/api/v1/retail/orders' + queryString(query)),
    cancelOrder: (id: string) =>
      publicApiRequest<{ data: RetailOrderDto }>(`/api/v1/retail/orders/${segment(id)}/cancel`, {
        method: 'POST',
        body: '{}',
      }),
  },
  payments: {
    createAttempt: (
      orderId: string,
      idempotencyKey = createIdempotencyKey(),
      orderType: PaymentOrderType = 'booking',
    ) =>
      publicApiRequest<PaymentAttemptResponse>('/api/v1/payments/attempts', {
        method: 'POST',
        headers: mutationHeaders(idempotencyKey),
        body: JSON.stringify({ orderId, orderType }),
      }),
    getAttempt: (id: string) =>
      publicApiRequest<PaymentAttemptResponse>(`/api/v1/payments/attempts/${segment(id)}`),
    /** Verifies the signed query VNPay appends to the return URL and applies the result. */
    vnpayReturn: (search: string) => {
      const params = new URLSearchParams()
      for (const [key, value] of new URLSearchParams(search)) {
        if (key.startsWith('vnp_')) params.append(key, value)
      }
      return publicApiRequest<{
        data: PaymentAttemptDto
        provider: { responseCode: string; transactionNo: string | null }
      }>('/api/v1/payments/vnpay/return?' + params.toString())
    },
  },
  support: {
    submitCase: (
      input: {
        name: string
        email: string
        phone?: string
        message: string
        consentAccepted: true
        website?: string
      },
      idempotencyKey = createIdempotencyKey(),
    ) =>
      publicApiRequest<{ data: { status: 'received'; reference?: string } }>(
        '/api/v1/support/cases',
        {
          method: 'POST',
          headers: mutationHeaders(idempotencyKey),
          body: JSON.stringify(input),
        },
      ),
  },
}

/** Read-only ports are ready for page-by-page UI cutover without leaking service hosts. */
export function createPublicApiReadPorts(): {
  catalog: CatalogPort
  cinemas: CinemaPort
  scheduling: SchedulingPort
} {
  const catalog: CatalogPort = {
    async list() {
      const response = await publicApi.catalog.listMovies()
      return response.data.map(toMovieSummary)
    },
    async getBySlug(slug) {
      try {
        const response = await publicApi.catalog.getMovie(slug)
        return toMovieSummary(response.data)
      } catch (error) {
        if (error instanceof PublicApiError && error.status === 404) return null
        throw error
      }
    },
  }
  const cinemas: CinemaPort = {
    async list() {
      const response = await publicApi.cinema.listVenues()
      return response.data.map((venue) => ({
        slug: venue.slug,
        name: venue.name,
        city: venue.city.name,
      }))
    },
  }
  const scheduling: SchedulingPort = {
    async list(movieId, cinemaId, date) {
      const response = await publicApi.cinema.listSchedules({
        movieSlug: movieId,
        venueSlug: cinemaId,
        date: toIsoDate(date),
      })
      return response.data.map((session) => ({
        id: session.id,
        movieId: session.movieId,
        cinemaId: session.cinemaId,
        date: session.date,
        time: session.time,
        format: session.format,
        auditoriumId: session.auditoriumId,
      }))
    },
  }
  return { catalog, cinemas, scheduling }
}

function toMovieSummary(movie: MovieDto): MovieSummary {
  return {
    slug: movie.slug,
    title: movie.title,
    artwork: movie.artwork,
    ...(movie.sourceMedia ? { sourceMedia: movie.sourceMedia } : {}),
    ...(movie.trailerUrl === undefined ? {} : { trailerUrl: movie.trailerUrl }),
    ...(movie.score === undefined ? {} : { score: movie.score }),
    ...(movie.age === undefined ? {} : { age: movie.age }),
  }
}

function mutationHeaders(idempotencyKey: string): HeadersInit {
  return { 'Idempotency-Key': idempotencyKey }
}

function queryString(query: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value))
  }
  const encoded = params.toString()
  return encoded ? '?' + encoded : ''
}

function segment(value: string): string {
  return encodeURIComponent(value)
}

function toIsoDate(value: string): string {
  const legacy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
  return legacy ? `${legacy[3]}-${legacy[2]}-${legacy[1]}` : value
}
