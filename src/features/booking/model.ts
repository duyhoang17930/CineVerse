import { paymentMethods } from '../../fixtures/payment'
import { auditoriumSeats, lateSingleQuote } from '../../fixtures/auditorium'
import { bookingCatalog } from '../../fixtures/movies'
import { concessions } from '../../fixtures/booking'
import { karaokeSessions, scheduleCinemas } from '../../fixtures/schedules'

export const bookingMovies = bookingCatalog.map((movie) => ({
  slug: movie.slug,
  title: movie.title,
  poster: movie.artwork.poster,
}))
export const bookingCinemas = scheduleCinemas
export const days = ['27/10/2026', '28/10/2026', '29/10/2026']
export const steps = ['selection', 'seats', 'concessions', 'payment'] as const
export type Step = (typeof steps)[number]
export type BookingDraft = {
  version: 1
  city: string
  movie: string
  cinema: string
  day: string
  time: string
  seats: string[]
  quantities: Record<string, number>
  voucher: string
  payment: string
  expires: number
  status: 'draft' | 'pending' | 'cancelled'
}
export const combos = concessions
export const money = (amount: number) => amount.toLocaleString('vi-VN') + ' ₫'
export const emptyDraft = (): BookingDraft => ({
  version: 1,
  city: '',
  movie: '',
  cinema: '',
  day: days[0],
  time: '',
  seats: [],
  quantities: {},
  voucher: '',
  payment: 'MoMo',
  expires: 0,
  status: 'draft',
})
export function selectedSession(draft: BookingDraft) {
  return karaokeSessions.find(
    (s) =>
      s.movieId === draft.movie &&
      s.cinemaId === draft.cinema &&
      s.date === draft.day &&
      s.time === draft.time &&
      bookingCinemas.some((c) => c.slug === s.cinemaId && c.city === draft.city),
  )
}
export function readDraft(): BookingDraft | null {
  try {
    const v: unknown = JSON.parse(sessionStorage.getItem('cine-booking') || 'null')
    if (!v || typeof v !== 'object') return null
    const d = v as BookingDraft
    if (
      d.version !== 1 ||
      !paymentMethods.some((p) => p.id === d.payment) ||
      !['city', 'movie', 'cinema', 'day', 'time', 'voucher', 'payment', 'status'].every(
        (k) => typeof (v as Record<string, unknown>)[k] === 'string',
      )
    )
      return null
    if (
      !Array.isArray(d.seats) ||
      d.seats.length > 8 ||
      !d.seats.every(
        (s) => typeof s === 'string' && auditoriumSeats.some((seat) => seat.id === s && !seat.sold),
      ) ||
      new Set(d.seats).size !== d.seats.length
    )
      return null
    if (
      !d.quantities ||
      typeof d.quantities !== 'object' ||
      Array.isArray(d.quantities) ||
      !Object.entries(d.quantities).every(
        ([id, n]) => combos.some((c) => c.id === id) && Number.isInteger(n) && n >= 0 && n <= 10,
      )
    )
      return null
    if (
      !Number.isFinite(d.expires) ||
      d.expires < 0 ||
      !['draft', 'pending', 'cancelled'].includes(d.status)
    )
      return null
    if (d.movie && !bookingMovies.some((m) => m.slug === d.movie)) return null
    if (d.city && !bookingCinemas.some((c) => c.city === d.city)) return null
    if (d.cinema && !bookingCinemas.some((c) => c.slug === d.cinema && c.city === d.city))
      return null
    if (d.time && !selectedSession(d)) return null
    if (d.seats.length && (!selectedSession(d) || !d.expires)) return null
    return d
  } catch {
    return null
  }
}
export function saveDraft(draft: BookingDraft) {
  try {
    sessionStorage.setItem('cine-booking', JSON.stringify(draft))
  } catch {
    /* A blocked storage backend must not prevent in-memory booking. */
  }
}
export type BookingAction =
  { type: 'patch' | 'select'; patch: Partial<BookingDraft> } | { type: 'expire' }
export function bookingReducer(draft: BookingDraft, action: BookingAction): BookingDraft {
  if (action.type === 'expire')
    return {
      ...draft,
      time: '',
      seats: [],
      quantities: {},
      voucher: '',
      expires: 0,
      status: 'draft',
    }
  if (action.type === 'patch') return { ...draft, ...action.patch }
  const patch = action.patch
  if (Object.entries(patch).every(([key, value]) => draft[key as keyof BookingDraft] === value))
    return draft
  const next = {
    ...draft,
    ...patch,
    seats: [],
    quantities: {},
    voucher: '',
    expires: 0,
    status: 'draft' as const,
  }
  if (patch.city !== undefined && patch.city !== draft.city) {
    next.movie = ''
    next.cinema = ''
    next.time = ''
  } else if (patch.movie !== undefined && patch.movie !== draft.movie) {
    next.cinema = ''
    next.time = ''
  } else if (patch.day !== undefined && patch.day !== draft.day) {
    next.time = ''
  } else if (
    patch.cinema !== undefined &&
    patch.cinema !== draft.cinema &&
    patch.time === undefined
  ) {
    next.time = ''
  }
  return next
}
export function initialDraft(search: string): BookingDraft {
  const params = new URLSearchParams(search)
  const saved = readDraft() || emptyDraft()
  const incoming: Partial<BookingDraft> = {}
  for (const key of ['city', 'movie', 'cinema', 'day', 'time'] as const)
    if (params.has(key)) incoming[key] = params.get(key)!
  if (!Object.keys(incoming).length) return saved
  const changed = Object.entries(incoming).some(([key, value]) => saved[key as 'city'] !== value)
  const draft = { ...saved, ...incoming }
  const venue = bookingCinemas.find((c) => c.slug === draft.cinema)
  if (venue) draft.city = venue.city
  if (!bookingMovies.some((m) => m.slug === draft.movie)) draft.movie = ''
  if (!bookingCinemas.some((c) => c.city === draft.city)) draft.city = ''
  if (!venue || venue.city !== draft.city) draft.cinema = ''
  if (!days.includes(draft.day)) draft.day = days[0]
  if (!selectedSession(draft)) draft.time = ''
  return changed
    ? { ...draft, seats: [], quantities: {}, voucher: '', expires: 0, status: 'draft' }
    : draft
}
export function seatPrice(seat: string, time: string) {
  return auditoriumSeats.some((s) => s.id === seat && !s.sold) &&
    ['22:00', '22:30', '23:00', '23:30'].includes(time)
    ? lateSingleQuote.price
    : 0
}
export function totals(draft: BookingDraft) {
  const tickets = draft.seats.reduce((n, s) => n + seatPrice(s, draft.time), 0)
  const food = combos.reduce((n, c) => n + c.price * (draft.quantities[c.id] || 0), 0)
  const discount = draft.voucher === 'CINE20' ? Math.min(20000, tickets + food) : 0
  return { tickets, food, discount, total: tickets + food - discount }
}
