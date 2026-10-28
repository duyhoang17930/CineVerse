import { bookingCatalog } from '../../fixtures/movies'
import { bookingVenues, concessions } from '../../fixtures/booking'

export const bookingMovies = bookingCatalog.map((movie) => ({
  slug: movie.slug,
  title: movie.title,
  poster: movie.artwork.poster,
}))
export const bookingCinemas = bookingVenues
export const days = ['27/10/2026', '28/10/2026', '29/10/2026', '30/10/2026']
export const times = ['13:15', '15:40', '18:20', '20:45', '22:30']
export const steps = ['selection', 'seats', 'concessions', 'payment'] as const
export type Step = (typeof steps)[number]
export type BookingDraft = {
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
export function readDraft(): BookingDraft | null {
  try {
    const value = JSON.parse(sessionStorage.getItem('cine-booking') || 'null')
    return value && Array.isArray(value.seats) && value.quantities ? value : null
  } catch {
    return null
  }
}
export function saveDraft(draft: BookingDraft) {
  sessionStorage.setItem('cine-booking', JSON.stringify(draft))
}
export function initialDraft(search: string): BookingDraft {
  const params = new URLSearchParams(search)
  const saved = readDraft()
  const base: BookingDraft = {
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
  }
  const draft = saved ? { ...saved } : base
  const changed = ['city', 'movie', 'cinema', 'day', 'time'].some(
    (key) => params.has(key) && params.get(key) !== draft[key as 'city'],
  )
  for (const key of ['city', 'movie', 'cinema', 'day', 'time'] as const)
    if (params.has(key)) draft[key] = params.get(key)!
  const venue = bookingCinemas.find((c) => c.slug === draft.cinema)
  if (venue) draft.city = venue.city
  if (changed) {
    draft.seats = []
    draft.quantities = {}
    draft.expires = 0
    draft.status = 'draft'
  }
  return draft
}
export function seatPrice(seat: string, time: string) {
  const base = time >= '22:00' ? 50000 : 90000
  return base + (/^[EFG]/.test(seat) ? 10000 : seat.startsWith('A') ? 20000 : 0)
}
export function totals(draft: BookingDraft) {
  const tickets = draft.seats.reduce((n, s) => n + seatPrice(s, draft.time), 0)
  const food = combos.reduce((n, c) => n + c.price * (draft.quantities[c.id] || 0), 0)
  const discount = draft.voucher === 'CINE20' ? Math.min(20000, tickets + food) : 0
  return { tickets, food, discount, total: tickets + food - discount }
}
