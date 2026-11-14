export const routes = {
  home: '/',
  booking: '/booking',
  careers: '/careers',
} as const

export type LayoutOwner = 'cinema' | 'payment' | 'careers'

export function layoutFor(path: string): LayoutOwner {
  if (path === '/payment/momo' || path === '/payment/preview' || path === '/payment/vnpay')
    return 'payment'
  if (path === routes.careers) return 'careers'
  return 'cinema'
}

// Public URL aliases are authored independently of capture IDs and filenames.
const aliases: Record<string, string> = {
  '/binh-luan-phim': '/reviews',
  '/chinh-sach-bao-mat': '/legal/privacy',
  '/v2/gateway/pay': '/payment/momo',
  '/dien-vien': '/people/actors',
  '/dao-dien': '/people/directors',
  '/dien-anh': '/movies/library',
  '/tim-kiem': '/search',
  '/phim-imax': '/movies/imax',
  '/u22': '/ticket-prices/u22',
  '/gop-y': '/feedback',
  '/tai-khoan': '/membership/rules',
  '/sale-and-service': '/services',
  '/hoi-dap': '/support',
  '/khuyen-mai': '/promotions',
  '/rap-gia-ve/fb233b0f-edb4-4eb1-ade8-7f8b83ab2457': '/cinemas/nguyen-du',
  '/rap-gia-ve/galaxy-sala': '/cinemas/cinex-thiso-mall-sala',
  '/rap-gia-ve/galaxy-cinex-aeon-mall-thanh-khe': '/cinemas/aeon-mall-thanh-khe',
  // Retired promotion (no longer published): send old links to the current offers.
  '/khuyen-mai/mua-1-tang-1-bap-nuoc-tai-galaxy-cineo-coop-quang-trung': '/promotions',
  '/rap-gia-ve/premium-hall': '/special-cinemas',
  '/rap-gia-ve/premium-hall/galaxy-parc-mall': '/special-cinemas/parc-mall',
  '/rap-gia-ve/premium-hall/galaxy-aeon-mall-hue': '/special-cinemas/aeon-hue',
  '/rap-gia-ve/premium-hall/galaxy-ha-noi-center': '/special-cinemas/cinex-hanoi-centre',
  '/rap-gia-ve/premium-hall/galaxy-thiso-sala': '/special-cinemas/cinex-thiso-mall-sala',
  '/rap-gia-ve/premium-hall/galaxy-thiso-phan-huy-ich': '/special-cinemas/thiso-phan-huy-ich',
  '/rap-gia-ve/premium-hall/galaxy-gold-coast-nha-trang': '/special-cinemas/gold-coast-nha-trang',
  '/rap-gia-ve/premium-hall/galaxy-vincom-vinh': '/special-cinemas/vincom-vinh',
  '/phim-hay': '/movies/monthly',
  // October's article is archived; the monthly listing shows the current month.
  '/phim-hay/phim-hay-thang-102026-mua-chet-choc': '/movies/monthly',
  '/phim-sap-chieu': '/movies/coming-soon',
  '/quy-che-hoat-dong': '/legal/operation',
  '/movie-blog/shang-chi-and-the-ten-rings-sieu-anh-hung-chau-a-can-duoc-biet-den-nhieu-hon':
    '/blog/shang-chi-and-the-ten-rings-sieu-anh-hung-chau-a-can-duoc-biet-den-nhieu-hon',
  '/thoa-thuan-su-dung': '/legal/terms',
  '/movie-blog': '/blog',
  '/ve-chung-toi': '/about',
  '/phim-dang-chieu': '/movies/now-showing',
  '/binh-luan-phim/review-an-mang-karaoke-thanh-cong-bat-ngo-voi-hai-den':
    '/reviews/review-an-mang-karaoke-thanh-cong-bat-ngo-voi-hai-den',
  '/booking/an-mang-karaoke': '/booking?movie=an-mang-karaoke',
}

export function resolveRoute(path: string, search = ''): { pathname: string; search: string } {
  const clean = path.replace(/\/$/, '') || routes.home
  let target = aliases[clean] || clean
  if (!aliases[clean]) {
    const prefixes = [
      ['/product-category/', '/cinetag/'],
      ['/binh-luan-phim/', '/reviews/'],
      ['/movie-blog/', '/blog/'],
      ['/dien-vien/', '/people/actors/'],
      ['/dao-dien/', '/people/directors/'],
      ['/phim/', '/movies/'],
      ['/dat-ve/', '/movies/'],
      ['/rap-gia-ve/premium-hall/', '/amenities/'],
    ]
    for (const [from, to] of prefixes) {
      if (clean.startsWith(from)) {
        target = to + clean.slice(from.length)
        break
      }
    }
  }
  const url = new URL(target, 'https://cineverse.invalid')
  new URLSearchParams(search).forEach((value, key) => url.searchParams.set(key, value))
  return { pathname: url.pathname, search: url.search }
}
