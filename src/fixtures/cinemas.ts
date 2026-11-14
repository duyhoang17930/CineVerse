export type CinemaDetail = {
  slug: string
  name: string
  city: string
  address: string
  gallery: string[]
  movies: string[]
  scoreOverrides?: Record<string, number>
  prices: string[]
}
export const cinemaDetails: CinemaDetail[] = [
  {
    slug: 'nguyen-du',
    name: 'CineVerse Cinema Nguyễn Du',
    city: 'TP Hồ Chí Minh',
    address: '116 Nguyễn Du, Phường Bến Thành, TP.HCM',
    gallery: [
      'https-cdn-galaxycine-vn-media-2023-10-23-galaxy-nguyen-du-1--ab2b7f13.jpg',
      'nguyen-du-gallery-30.webp',
      'nguyen-du-gallery-27.jpg',
      'nguyen-du-gallery-28.webp',
    ],
    movies: ['an-mang-karaoke', 'coi-nguyen', 'oan-linh-doi-mang', 'quy-an-tang-4-ho-tinh'],
    prices: ['image-47b8b543.webp'],
  },
  {
    slug: 'cinex-thiso-mall-sala',
    name: 'CineVerse CineX Thiso Mall Sala',
    city: 'TP Hồ Chí Minh',
    address: 'Tầng 3, TTTM Thiso Mall Sala - Số 10 Đường Mai Chí Thọ, Phường An Khánh, TP.HCM',
    gallery: [
      'sala-gallery-29.jpg',
      'sala-gallery-30.webp',
      'sala-gallery-31.webp',
      'sala-gallery-27.webp',
      'sala-gallery-28.webp',
    ],
    movies: [
      'street-fighter',
      'quy-an-tang-4-ho-tinh',
      'trai-buon-nguoi',
      'an-mang-karaoke',
      'coi-nguyen',
    ],
    scoreOverrides: { 'coi-nguyen': 7.1 },
    prices: ['image-8e3aca45.webp', 'image-8112ced4.webp'],
  },
  {
    slug: 'aeon-mall-thanh-khe',
    name: 'CineVerse CineX AEON Mall Thanh Khê',
    city: 'Đà Nẵng',
    address:
      'Tầng 4, Trung tâm thương mại Aeon Mall Thanh Khê - 46 đường Điện Biên Phủ, Thanh Khê, Đà Nẵng',
    gallery: [
      'thanh-khe-gallery-29.webp',
      'thanh-khe-gallery-30.webp',
      'thanh-khe-gallery-27.webp',
      'thanh-khe-gallery-28.jpg',
    ],
    movies: ['street-fighter', 'an-mang-karaoke', 'trai-buon-nguoi', 'quy-an-tang-4-ho-tinh'],
    prices: ['image-6327d8b7.jpg', 'image-2ece3a18.jpg'],
  },
]
