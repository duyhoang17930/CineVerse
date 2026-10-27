import { assetFor, cinemas } from '../../data'
import { reference } from '../reference'

export const bookingMovies = reference(44).cards.map((card) => ({
  slug: card.path.split('/').pop()!,
  title: card.title,
  poster: card.image,
}))
export const bookingCinemas = [
  ...cinemas,
  {
    ...cinemas[2],
    slug: 'coop-da-nang',
    name: 'Galaxy Coop Đà Nẵng',
    city: 'Đà Nẵng',
    address: 'Tầng 3, Co.opmart, 478 Điện Biên Phủ, Đà Nẵng',
  },
]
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
export const combos = [
  { id: 'combo-1-big', name: 'Combo 1 Big', description: '1 bắp lớn + 1 nước lớn', price: 90000 },
  {
    id: 'combo-1-big-extra',
    name: 'Combo 1 Big Extra',
    description: '1 bắp lớn + 1 nước lớn + 1 snack',
    price: 110000,
  },
  { id: 'combo-2-big', name: 'Combo 2 Big', description: '1 bắp lớn + 2 nước lớn', price: 109000 },
  {
    id: 'combo-2-big-extra',
    name: 'Combo 2 Big Extra',
    description: '1 bắp lớn + 2 nước lớn + 1 snack',
    price: 129000,
  },
  { id: 'combo-3', name: 'Combo 3', description: '1 bắp vừa + 2 nước', price: 99000 },
  { id: 'combo-4', name: 'Combo 4', description: '1 bắp lớn + 2 nước + snack', price: 149000 },
].map((item) => ({ ...item, image: assetFor(item.id) }))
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
  const snapshot = Number(params.get('snapshot') || 0)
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
  if (snapshot >= 46 && snapshot <= 54) {
    if (snapshot >= 47) base.city = 'Đà Nẵng'
    if (snapshot >= 50) {
      base.movie = 'an-mang-karaoke'
      base.cinema = 'coop-da-nang'
      base.time = '22:30'
    }
    if (snapshot >= 51) {
      base.expires = Date.now() + 600000
      base.seats = ['H7']
    }
    if (snapshot >= 52) base.quantities = { 'combo-1-big': 1 }
    return base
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
