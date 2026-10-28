import type { CinemaSummary, Session } from '../domain/catalog'

// Each row is the cinema's visible 27 October schedule, with its own times.
const rows: readonly [string, string, string, readonly string[]][] = [
  ['hanoi-centre', 'Galaxy CineX Hanoi Centre', 'Hà Nội', ['22:00', '23:00']],
  ['cinex-thiso-mall-sala', 'Galaxy CineX Thiso Mall Sala', 'TP Hồ Chí Minh', ['23:00']],
  ['aeon-mall-thanh-khe', 'Galaxy CineX AEON Mall Thanh Khê', 'Đà Nẵng', ['22:15']],
  ['go-an-lac', 'Galaxy CineO GO! An Lạc', 'TP Hồ Chí Minh', ['21:30', '22:15']],
  ['go-ben-tre', 'Galaxy CineO GO! Bến Tre', 'Bến Tre', ['21:30', '22:15']],
  [
    'coop-quang-trung',
    'Galaxy CineO Coop Quang Trung',
    'TP Hồ Chí Minh',
    ['22:00', '22:45', '23:15'],
  ],
  ['vincom-dan-phuong', 'Galaxy CineO Vincom Đan Phượng', 'Hà Nội', ['22:15', '23:00']],
  ['gold-coast', 'Galaxy Cine+ Gold Coast Nha Trang', 'Khánh Hòa', ['22:15', '23:00']],
  ['parc-mall', 'Galaxy Cine+ Parc Mall', 'TP Hồ Chí Minh', ['22:00']],
  [
    'thiso-phan-huy-ich',
    'Galaxy Cine+ Thiso Mall Phan Huy Ích',
    'TP Hồ Chí Minh',
    ['22:00', '22:45', '23:15'],
  ],
  ['vincom-vinh', 'Galaxy Cine+ Vincom Vinh', 'Nghệ An', ['22:00', '23:00']],
  [
    'kinh-duong-vuong',
    'Galaxy Cinema Kinh Dương Vương',
    'TP Hồ Chí Minh',
    ['22:00', '22:30', '23:00'],
  ],
  ['tan-binh', 'Galaxy Cinema Tân Bình', 'TP Hồ Chí Minh', ['22:00', '22:30', '23:00']],
  ['trung-chanh', 'Galaxy Cinema Trung Chánh', 'TP Hồ Chí Minh', ['21:40', '22:30']],
  ['nguyen-van-qua', 'Galaxy Cinema Nguyễn Văn Quá', 'TP Hồ Chí Minh', ['21:40', '22:15']],
  ['nguyen-du', 'Galaxy Cinema Nguyễn Du', 'TP Hồ Chí Minh', ['22:00', '23:00']],
  [
    'coop-truong-chinh',
    'Galaxy Cinema Coop Trường Chinh',
    'TP Hồ Chí Minh',
    ['21:40', '22:00', '22:50'],
  ],
  ['mipec-long-bien', 'Galaxy Cinema Mipec Long Biên', 'Hà Nội', ['22:00', '22:45']],
  ['coop-da-nang', 'Galaxy Cinema Coop Đà Nẵng', 'Đà Nẵng', ['22:00', '22:30', '23:00', '23:30']],
  ['sense-ca-mau', 'Galaxy Cinema Sense City Cà Mau', 'Cà Mau', ['22:00']],
  ['city-hub-vinh', 'Galaxy Cinema City HUB Vinh', 'Nghệ An', ['22:00', '22:45']],
  ['hai-phong', 'Galaxy Cinema Hải Phòng', 'Hải Phòng', ['22:00', '22:30', '23:00', '23:15']],
  ['long-xuyen', 'Galaxy Cinema Long Xuyên', 'An Giang', ['22:00']],
  ['nha-trang-center', 'Galaxy Cinema Nha Trang Center', 'Khánh Hòa', ['22:00']],
  ['aeon-hue', 'Galaxy Cinema AEON Mall Huế', 'Thừa Thiên Huế', ['22:00']],
  ['sense-ben-tre', 'Galaxy Cinema Sense City Bến Tre', 'Bến Tre', ['22:15']],
  ['coop-huynh-tan-phat', 'Galaxy Cinema Coop Huỳnh Tấn Phát', 'TP Hồ Chí Minh', ['22:15']],
  ['coop-buon-ma-thuot', 'Galaxy Cinema Coop Buôn Ma Thuột', 'Đắk Lắk', ['22:15']],
  ['go-ba-ria', 'Galaxy Cinema GO! Bà Rịa', 'Bà Rịa - Vũng Tàu', ['22:15']],
  ['aeon-tan-an', 'Galaxy Cinema AEON Mall Tân An', 'Tây Ninh', ['22:15']],
  ['coopxtra-linh-trung', 'Galaxy Cinema Co.opXtra Linh Trung', 'TP Hồ Chí Minh', ['22:30']],
]
export const scheduleCinemas: readonly CinemaSummary[] = rows.map(([slug, name, city]) => ({
  slug,
  name,
  city,
}))
export const karaokeSessions: readonly Session[] = rows.flatMap(([cinemaId, , , times]) =>
  times.map((time) => ({
    id: `${cinemaId}-20261027-${time.replace(':', '')}`,
    movieId: 'an-mang-karaoke',
    cinemaId,
    date: '27/10/2026',
    time,
    format:
      cinemaId === 'hanoi-centre' && time === '22:00'
        ? 'Onyx x Dolby Atmos 2D Phụ Đề'
        : '2D Phụ Đề',
    auditoriumId: cinemaId === 'coop-da-nang' && time === '22:30' ? 'RAP 7' : null,
  })),
)
export const scheduleDates = [
  '27/10/2026',
  '28/10/2026',
  '29/10/2026',
  '30/10/2026',
  '31/10/2026',
  '01/11/2026',
]
