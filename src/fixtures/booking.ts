import { artwork as a } from '../assets/catalog'
import type { CinemaSummary, Concession, Session, TicketQuote } from '../domain/catalog'

export const bookingVenues: readonly CinemaSummary[] = [
  { slug: 'aeon-mall-thanh-khe', name: 'CineVerse CineX AEON Mall Thanh Khê', city: 'Đà Nẵng' },
  { slug: 'coop-da-nang', name: 'CineVerse Cinema Coop Đà Nẵng', city: 'Đà Nẵng' },
]

// Only these captured sessions are verified; unknown auditorium identities stay null.
export const sessions: readonly Session[] = [
  {
    id: 'aeon-20261027-2215',
    movieId: 'an-mang-karaoke',
    cinemaId: 'aeon-mall-thanh-khe',
    date: '27/10/2026',
    time: '22:15',
    format: '2D Phụ Đề',
    auditoriumId: null,
  },
  {
    id: 'coop-20261027-2200',
    movieId: 'an-mang-karaoke',
    cinemaId: 'coop-da-nang',
    date: '27/10/2026',
    time: '22:00',
    format: '2D Phụ Đề',
    auditoriumId: null,
  },
  {
    id: 'coop-20261027-2230',
    movieId: 'an-mang-karaoke',
    cinemaId: 'coop-da-nang',
    date: '27/10/2026',
    time: '22:30',
    format: '2D Phụ Đề',
    auditoriumId: 'RAP 7',
  },
  {
    id: 'coop-20261027-2300',
    movieId: 'an-mang-karaoke',
    cinemaId: 'coop-da-nang',
    date: '27/10/2026',
    time: '23:00',
    format: '2D Phụ Đề',
    auditoriumId: null,
  },
  {
    id: 'coop-20261027-2330',
    movieId: 'an-mang-karaoke',
    cinemaId: 'coop-da-nang',
    date: '27/10/2026',
    time: '23:30',
    format: '2D Phụ Đề',
    auditoriumId: null,
  },
]

export const capturedTicket: TicketQuote = {
  sessionId: 'coop-20261027-2230',
  seatIds: ['H7'],
  ticketType: 'Ve 2D Sau 22h',
  price: 50000,
}

export const concessions: readonly Concession[] = [
  {
    id: 'combo-1-big',
    name: 'Combo 1 Big',
    description: '“Thỏa mãn cơn thèm” với 1 phần bắp rang bơ thơm ngon và 1 Pepsi mát lạnh!',
    price: 90000,
    image: a.combo1,
    recommendedTickets: 1,
  },
  {
    id: 'combo-1-big-extra',
    name: 'Combo 1 Big Extra',
    description:
      '“Thỏa mãn cơn thèm” với 1 phần bắp rang bơ thơm ngon, 1 Pepsi mát lạnh và 1 gói snack tuỳ chọn!',
    price: 110000,
    image: a.combo1Extra,
  },
  {
    id: 'combo-2-big-extra',
    name: 'Combo 2 Big Extra',
    description:
      'Nhân đôi sự sảng khoái! Combo gồm 1 bắp rang bơ lớn, 2 Pepsi cỡ lớn + 1 snack tuỳ chọn – tiết kiệm hơn 33,000!',
    price: 129000,
    image: a.combo2Extra,
  },
  {
    id: 'combo-2-big',
    name: 'Combo 2 Big',
    description:
      'Nhân đôi sự sảng khoái! Combo gồm 1 bắp rang bơ lớn, 2 Pepsi cỡ lớn – tiết kiệm hơn 28,000!',
    price: 109000,
    image: a.combo2,
  },
  {
    id: 'combo-3',
    name: 'Combo 3',
    description:
      'Chia sẻ niềm vui với bạn bè! Combo 3 gồm 2 bắp rang bơ, 3 Pepsi mát lạnh – tiết kiệm hơn 52,000!',
    price: 149000,
    image: a.combo3,
  },
  {
    id: 'combo-4',
    name: 'Combo 4',
    description:
      'Thêm bạn, thêm vui! Combo 4 mang đến 3 bắp rang bơ, 4 Pepsi mát lạnh – tiết kiệm hơn 95,000!',
    price: 229000,
    image: a.combo4,
  },
  {
    id: 'combo-1-ovaltine',
    name: 'Combo 1 Ovaltine',
    description: '1 Bắp ngọt + 1 Ovaltine 22oz',
    price: 95000,
    image: a.comboOvaltine,
  },
]
