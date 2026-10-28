import type { MovieSummary } from '../domain/catalog'

// Reviewed shelf records, not a serialized document. Omitted age means no badge in capture.
const records: readonly [string, string, number, string | null, MovieSummary['age']?][] = [
  [
    'bts-arirang',
    "BTS World Tour 'Arirang' In São Paulo: Live Viewing",
    9,
    'bts-world-tour-arirang-in-sao-paulo-live-viewing-8c50d736.webp',
    'T13',
  ],
  ['clayface', 'Clayface', 8.7, 'clayface-3c429ed1.webp', 'T18'],
  ['chi-chi-em-em-3', 'Chị Chị Em Em 3', 8.7, 'chi-chi-em-em-3-ba09a553.webp', 'T18'],
  [
    'ramayana',
    'Ramayana: Khởi Nguồn Một Huyền Thoại',
    10,
    'ramayana-rise-of-a-legend-76021d13.webp',
  ],
  ['don-hang-ma-am', 'Đơn Hàng Ma Ám', 7, 'paket-santet-8415a907.webp'],
  ['thien-duong-tam-toi', 'Thiên Đường Tăm Tối', 8, 'paradise-lost-04e240e4.webp'],
  ['chuyen-di-nho-doi', 'Chuyến Đi Nhờ Đời', 7.6, 'chuyen-di-nho-doi-43a83951.webp'],
  ['godzilla-minus-zero', 'Godzilla Trừ Không', 9.6, 'godzilla-minus-zero-255a23e8.webp'],
  ['bo-sua-bay', 'Bò Sữa Bay', 8.2, 'bo-sua-bay-e9640e22.jpg'],
  ['the-cat-in-the-hat', 'Chàng Mèo Mang Mũ', 7.7, 'the-cat-in-the-hat-8de04389.webp'],
  ['ngay-con-con-me', 'Ngày Con Còn Mẹ', 9.3, 'ngay-con-con-me-83123e56.webp'],
  ['ebenezer', 'Ebenezer Phép Màu Đêm Giáng Sinh', 8.5, 'ebenezer-87275acd.webp'],
  [
    'the-hunger-games',
    'Đấu Trường Sinh Tử: Bình Minh Ngày Chiêu Quân',
    10,
    'the-hunger-games-sunrise-on-the-reaping-5d6dd757.jpg',
  ],
  ['trai-giam-hanh-phuc', 'Trại Giam Hạnh Phúc', 9.3, 'trai-giam-hanh-phuc-ea0c93a0.webp'],
  ['me-min', 'Mẹ Mìn', 8.7, 'me-min-da00b6bc.webp', 'T18'],
  ['hexed', 'Hexed: Thế Giới Phép Thuật', 8.5, 'hexed-2cbaec72.jpg'],
  ['focker-in-law', 'Gặp Gỡ Thông Gia: Dâu Mới Trình Làng', 8.3, 'focker-in-law-422b1448.webp'],
  ['violent-night-2', 'Đêm Hung Tàn 2', 9.2, 'violent-night-2-63047bf6.webp'],
  ['con-mat-thu-ba', 'Con Mắt Thứ Ba', 8.2, 'con-mat-thu-ba-a294abd3.webp'],
  ['avengers-doomsday', 'Avengers: Ngày Tận Thế', 9.7, 'avengers-doomsday-3e30373d.jpg'],
  ['dune-part-three', 'Dune: Hành Tinh Cát - Phần 3', 8.7, 'dune-3-35171227.webp'],
  ['huyet-thong', 'Huyết Thống', 8.7, 'huyet-thong-e172544d.jpg'],
  ['nguoi-me-xau', 'Người Mẹ Xấu', 8.2, 'nguoi-me-xau-bdfdde93.webp'],
  ['angry-birds-3', 'Phim Angry Birds 3', 9.5, 'the-angry-birds-movie-3-2bb5ca34.webp'],
  ['tren-con-duong-moi', 'Trên Con Đường Mới', 8.5, 'tren-con-duong-moi-1c75c2dd.webp'],
  ['ice-age', 'Kỷ Băng Hà: Điểm Bùng Nổ', 8.7, 'ice-age-boiling-point-acc510d6.webp'],
  ['loan-the', 'Loạn Thế', 8.6, 'loan-the-53e3d861.webp'],
  ['gatto', 'Gatto: Cuộc Phiêu Lưu Của Mèo Nero', 10, 'gatto-7fe2802a.jpg'],
]
export const upcoming: readonly MovieSummary[] = records.map(
  ([slug, title, score, image, age]) => ({
    slug,
    title,
    score,
    age,
    artwork: { poster: image ? '/assets/reference/' + image : null, landscape: null, hero: null },
  }),
)
export const imaxMovies: readonly MovieSummary[] = [
  {
    slug: 'street-fighter',
    title: 'Street Fighter',
    score: 9,
    age: 'T16',
    artwork: {
      poster: '/assets/reference/street-fighter-aadde4ec.webp',
      landscape: null,
      hero: null,
    },
  },
  ...(
    ['the-cat-in-the-hat', 'godzilla-minus-zero', 'avengers-doomsday', 'dune-part-three'] as const
  ).map((slug, i) => ({
    ...upcoming.find((movie) => movie.slug === slug)!,
    title: ['The Cat In The Hat', 'Godzilla Minus Zero', 'Avengers: Doomsday', 'Dune: Part Three'][
      i
    ],
  })),
]
