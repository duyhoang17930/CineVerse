import { artwork as a } from '../assets/catalog'
import type { MovieSummary } from '../domain/catalog'

// Hand reviewed against the home and now-showing captures (27 October 2026).
export const nowShowing: readonly MovieSummary[] = [
  {
    slug: 'an-mang-karaoke',
    title: 'Án Mạng Karaoke',
    score: 7.8,
    age: 'T16',
    artwork: { poster: a.karaokePoster, landscape: a.karaokeLandscape, hero: null },
  },
  {
    slug: 'coi-nguyen',
    title: 'Cõi Nguyền',
    score: 7.2,
    age: 'T18',
    artwork: { poster: a.cursePoster, landscape: a.curseLandscape, hero: null },
  },
  {
    slug: 'ngu-mieu-pha-an',
    title: 'Ngự Miêu Phá Án',
    score: 9,
    artwork: { poster: a.royalCatPoster, landscape: null, hero: null },
  },
  {
    slug: 'hybe-cheering-party',
    title: 'Hybe Cheering Party',
    score: 9.2,
    age: 'T13',
    artwork: { poster: a.hybePoster, landscape: null, hero: a.hybeHero },
  },
  {
    slug: 'enhypen-world-tour',
    title: "ENHYPEN World Tour 'Blood Saga'",
    score: 9.5,
    age: 'T13',
    artwork: { poster: a.enhypenPoster, landscape: null, hero: null },
  },
  {
    slug: 'txt-world-tour',
    title: "TXT World Tour 'Act : Tomorrow'",
    score: 9.6,
    age: 'K',
    artwork: { poster: a.txtPoster, landscape: null, hero: null },
  },
  {
    slug: 'seventeen-world-tour',
    title: 'SEVENTEEN World Tour [New_]',
    score: 9.7,
    age: 'T13',
    artwork: { poster: a.seventeenPoster, landscape: null, hero: null },
  },
  {
    slug: 'oan-linh-doi-mang',
    title: 'Oán Linh Đòi Mạng',
    score: 7.2,
    age: 'T18',
    artwork: { poster: a.laddalandPoster, landscape: null, hero: null },
  },
  {
    slug: 'bambi-lanh-dia-san-moi',
    title: 'Bambi: Lãnh Địa Săn Mồi',
    score: 8.3,
    age: 'T16',
    artwork: { poster: a.bambiPoster, landscape: null, hero: null },
  },
  {
    slug: 'gia-dinh-diep-vien-ma-trang',
    title: 'Gia Đình x Điệp Viên Mã: Trắng',
    score: 9.6,
    age: 'T13',
    artwork: { poster: a.spyFamilyPoster, landscape: null, hero: null },
  },
  {
    slug: 'shaun-the-sheep',
    title: 'Shaun The Sheep: "Quái Lạ" Ghé Nhà',
    score: 9.6,
    artwork: { poster: a.shaunPoster, landscape: null, hero: null },
  },
  {
    slug: 'bi-mat-bi-chon-vui',
    title: 'Bí Mật Bị Chôn Vùi',
    score: 8.3,
    age: 'T18',
    artwork: { poster: a.buriedSecretsPoster, landscape: null, hero: null },
  },
  {
    slug: 'street-fighter',
    title: 'Street Fighter',
    score: 9,
    age: 'T16',
    artwork: { poster: a.streetFighterPoster, landscape: null, hero: null },
  },
  {
    slug: 'quy-an-tang-4-ho-tinh',
    title: 'Quỷ Ăn Tạng 4: Hổ Tinh',
    score: 7.2,
    age: 'T18',
    artwork: { poster: a.deathWhispererPoster, landscape: null, hero: null },
  },
  {
    slug: 'an-mang-xem-hoan-hao',
    title: 'Án Mạng Xém Hoàn Hảo',
    score: 8.2,
    age: 'T18',
    artwork: { poster: a.almostMurderPoster, landscape: null, hero: null },
  },
  {
    slug: 'trai-buon-nguoi',
    title: 'Trại Buôn Người',
    score: 9.6,
    age: 'T18',
    artwork: { poster: a.traffickingPoster, landscape: null, hero: null },
  },
]

export const homeMovies = nowShowing.slice(0, 8)
// Additional titles visible in the booking carousel; no inferred dates or credits.
export const bookingCatalog: readonly MovieSummary[] = [
  ...nowShowing.slice(0, 2),
  {
    slug: 'bts-arirang',
    title: "BTS World Tour 'Arirang' In São Paulo: Live Viewing",
    artwork: { poster: a.btsPoster, landscape: null, hero: null },
  },
  {
    slug: 'chi-chi-em-em-3',
    title: 'Chị Chị Em Em 3',
    artwork: { poster: a.sistersPoster, landscape: null, hero: null },
  },
  {
    slug: 'clayface',
    title: 'Clayface',
    artwork: { poster: a.clayfacePoster, landscape: null, hero: null },
  },
  ...nowShowing.slice(2),
]

export const homeBanners = [
  { src: a.cineGHero, alt: 'CineG' },
  { src: a.hybeHero, alt: 'Hybe Cheering Party' },
]
