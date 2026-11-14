import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { NavigationContext, ToastContext, Icon, Link } from './components'
import { SiteLayout } from './SiteLayout'
import { PageLoader } from './components/PageLoader'

import { resolveRoute, layoutFor, routes } from './app/routes'

const PromotionsPage = lazy(() =>
  import('./features/promotion-pages').then((module) => ({ default: module.PromotionsPage })),
)
const PromotionDetailPage = lazy(() =>
  import('./features/promotion-pages').then((module) => ({ default: module.PromotionDetailPage })),
)
const ServicesPage = lazy(() =>
  import('./features/promotion-pages').then((module) => ({ default: module.ServicesPage })),
)
const HomePage = lazy(() =>
  import('./features/home-page').then((module) => ({ default: module.HomePage })),
)
const MovieListPage = lazy(() =>
  import('./features/movie-pages').then((module) => ({ default: module.MovieListPage })),
)
const MovieDetailPage = lazy(() =>
  import('./features/movie-pages').then((module) => ({ default: module.MovieDetailPage })),
)
const CinemaDetailPage = lazy(() =>
  import('./features/movie-pages').then((module) => ({ default: module.CinemaDetailPage })),
)
const U22Page = lazy(() =>
  import('./features/venue-pages').then((module) => ({ default: module.U22Page })),
)
const LibraryPage = lazy(() =>
  import('./features/catalog-pages').then((module) => ({ default: module.LibraryPage })),
)
const CineTagPage = lazy(() =>
  import('./features/shop-page').then((module) => ({ default: module.CineTagPage })),
)
const SpecialCinemaPage = lazy(() =>
  import('./features/venue-pages').then((module) => ({ default: module.SpecialCinemaPage })),
)
const SpecialCinemaDetailPage = lazy(() =>
  import('./features/venue-pages').then((module) => ({ default: module.SpecialCinemaDetailPage })),
)
const AmenityDetailPage = lazy(() =>
  import('./features/venue-pages').then((module) => ({ default: module.AmenityDetailPage })),
)
const EditorialListPage = lazy(() =>
  import('./features/catalog-pages').then((module) => ({ default: module.EditorialListPage })),
)
const PeopleDirectoryPage = lazy(() =>
  import('./features/catalog-pages').then((module) => ({ default: module.PeopleDirectoryPage })),
)
const ArticleDetailPage = lazy(() =>
  import('./features/content-pages').then((module) => ({ default: module.ArticleDetailPage })),
)
const MembershipPage = lazy(() =>
  import('./features/content-pages').then((module) => ({ default: module.MembershipPage })),
)
const PersonDetailPage = lazy(() =>
  import('./features/content-pages').then((module) => ({ default: module.PersonDetailPage })),
)
const StaticPage = lazy(() =>
  import('./features/content-pages').then((module) => ({ default: module.StaticPage })),
)
const SupportPage = lazy(() =>
  import('./features/content-pages').then((module) => ({ default: module.SupportPage })),
)
const CinemaDirectoryPage = lazy(() =>
  import('./features/support-pages').then((module) => ({ default: module.CinemaDirectoryPage })),
)
const FeedbackPage = lazy(() =>
  import('./features/support-pages').then((module) => ({ default: module.FeedbackPage })),
)
const SearchPage = lazy(() =>
  import('./features/support-pages').then((module) => ({ default: module.SearchPage })),
)
const CareersPage = lazy(() =>
  import('./features/careers-page').then((module) => ({ default: module.CareersPage })),
)
const AdminApp = lazy(() =>
  import('./features/admin/AdminApp').then((module) => ({ default: module.AdminApp })),
)
const BookingPage = lazy(() =>
  import('./features/booking/BookingPage').then((module) => ({ default: module.BookingPage })),
)
const PaymentPage = lazy(() =>
  import('./features/booking/PaymentPage').then((module) => ({ default: module.PaymentPage })),
)
const VnpayReturnPage = lazy(() =>
  import('./features/booking/VnpayReturnPage').then((module) => ({
    default: module.VnpayReturnPage,
  })),
)

type LocationState = { pathname: string; search: string }

function readLocation(): LocationState {
  return resolveRoute(window.location.pathname, window.location.search)
}

function NotFoundPage() {
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16 text-center">
      <div>
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-[#fff0e3] text-brand">
          <Icon name="film" size={28} />
        </span>
        <div className="mt-5 text-xs font-black uppercase tracking-[.2em] text-brand">
          404 · Chưa tìm thấy trang
        </div>
        <h1 className="mt-2 text-3xl font-black">Trang này đang lạc trong rạp</h1>
        <p className="mt-3 text-sm text-muted">Đường dẫn không tồn tại hoặc đã được thay đổi.</p>
        <Link
          to="/"
          className="mt-6 inline-flex h-11 items-center rounded-xl bg-brand px-5 text-xs font-black text-white"
        >
          VỀ TRANG CHỦ
        </Link>
      </div>
    </div>
  )
}

function ToastHost({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    if (!message) return
    const timeout = window.setTimeout(onClose, 3500)
    return () => window.clearTimeout(timeout)
  }, [message, onClose])
  if (!message) return null
  return (
    <div
      role="status"
      className="fixed bottom-5 left-1/2 z-[90] flex max-w-[calc(100%-28px)] -translate-x-1/2 items-center gap-3 rounded-2xl bg-[#202027] px-4 py-3 text-xs font-bold text-white shadow-2xl"
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand">
        <Icon name="check" size={14} />
      </span>
      <span>{message}</span>
      <button
        aria-label="Đóng thông báo"
        onClick={onClose}
        className="ml-2 text-white/60 hover:text-white"
      >
        <Icon name="close" size={15} />
      </button>
    </div>
  )
}

function RouteView({ location }: { location: LocationState }) {
  const path = location.pathname
  const query = new URLSearchParams(location.search)
  let page: ReactNode = <NotFoundPage />
  const standalone = layoutFor(path) !== 'cinema'

  if (path === '/admin' || path.startsWith('/admin/')) page = <AdminApp pathname={path} />
  else if (path === routes.home) page = <HomePage />
  else if (path === '/search') page = <SearchPage initialQuery={query.get('q') || ''} />
  else if (path === '/movies/now-showing') page = <MovieListPage kind="now" />
  else if (path === '/movies/coming-soon') page = <MovieListPage kind="coming" />
  else if (path === '/movies/imax') page = <MovieListPage kind="imax" />
  else if (path === '/movies/library') page = <LibraryPage />
  else if (path === '/movies/monthly') page = <EditorialListPage kind="monthly" />
  else if (path.startsWith('/movies/monthly/'))
    page = <ArticleDetailPage slug={path.slice('/movies/monthly/'.length)} />
  else if (path === '/cinemas') page = <CinemaDirectoryPage />
  else if (path.startsWith('/cinemas/'))
    page = <CinemaDetailPage slug={path.slice('/cinemas/'.length)} />
  else if (path === '/special-cinemas') page = <SpecialCinemaPage />
  else if (path.startsWith('/special-cinemas/'))
    page = <SpecialCinemaDetailPage slug={path.slice('/special-cinemas/'.length)} />
  else if (path.startsWith('/amenities/'))
    page = <AmenityDetailPage slug={path.slice('/amenities/'.length)} />
  else if (path === '/ticket-prices/u22') page = <U22Page />
  else if (path === '/ticket-prices/imax') page = <MovieListPage kind="imax" />
  else if (path === '/promotions') page = <PromotionsPage />
  else if (path.startsWith('/promotions/'))
    page = <PromotionDetailPage slug={path.slice('/promotions/'.length)} />
  else if (path === '/services') page = <ServicesPage />
  else if (path === '/events') page = <PromotionsPage />
  else if (path === '/reviews') page = <EditorialListPage kind="reviews" />
  else if (path.startsWith('/reviews/'))
    page = <ArticleDetailPage slug={path.slice('/reviews/'.length)} />
  else if (path === '/blog') page = <EditorialListPage kind="blog" />
  else if (path.startsWith('/blog/'))
    page = <ArticleDetailPage slug={path.slice('/blog/'.length)} />
  else if (path === '/people/actors') page = <PeopleDirectoryPage kind="actors" />
  else if (path.startsWith('/people/actors/'))
    page = <PersonDetailPage slug={path.slice('/people/actors/'.length)} />
  else if (path === '/people/directors') page = <PeopleDirectoryPage kind="directors" />
  else if (path.startsWith('/people/directors/'))
    page = <PersonDetailPage slug={path.slice('/people/directors/'.length)} />
  else if (path.startsWith('/cinetag/'))
    page = <CineTagPage category={path.slice('/cinetag/'.length)} />
  else if (path === '/membership' || path.startsWith('/membership/'))
    page = <MembershipPage tab={path.split('/')[2] || 'rules'} />
  else if (path === '/support' || path === '/help') page = <SupportPage />
  else if (path === '/feedback') page = <FeedbackPage />
  else if (path === '/about') page = <StaticPage kind="about" />
  else if (path === '/legal/terms') page = <StaticPage kind="terms" />
  else if (path === '/legal/operation') page = <StaticPage kind="operation" />
  else if (path === '/legal/privacy') page = <StaticPage kind="privacy" />
  else if (path === '/booking') page = <BookingPage search={location.search} />
  else if (path === '/payment/momo' || path === '/payment/preview') {
    page = <PaymentPage search={location.search} />
  } else if (path === '/payment/vnpay') {
    page = <VnpayReturnPage search={location.search} />
  } else if (path === '/careers') {
    page = <CareersPage />
  } else if (path.startsWith('/movies/'))
    page = <MovieDetailPage slug={path.slice('/movies/'.length)} />

  if (standalone || path === '/admin' || path.startsWith('/admin/')) return <>{page}</>
  return <SiteLayout path={path}>{page}</SiteLayout>
}

export function App() {
  const [location, setLocation] = useState(readLocation)
  const [toast, setToast] = useState('')
  const navigate = useCallback((to: string) => {
    const target = new URL(to, window.location.origin)
    window.history.pushState({}, '', target.pathname + target.search + target.hash)
    setLocation(readLocation())
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])
  const closeToast = useCallback(() => setToast(''), [])
  const showToast = useCallback((message: string) => setToast(message), [])

  useEffect(() => {
    const onPopState = () => setLocation(readLocation())
    const onToast = (event: Event) => setToast((event as CustomEvent<string>).detail)
    window.addEventListener('popstate', onPopState)
    window.addEventListener('cine-toast', onToast)
    return () => {
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener('cine-toast', onToast)
    }
  }, [])

  useEffect(() => {
    const titles: Record<string, string> = {
      '/': 'CineVerse Cinema',
      '/movies/now-showing': 'Phim đang chiếu | CineVerse',
      '/cinemas': 'Hệ thống rạp | CineVerse',
      '/special-cinemas': 'Rạp đặc biệt | CineVerse',
      '/promotions': 'Ưu đãi | CineVerse',
      '/booking': 'Đặt vé | CineVerse',
    }
    document.title = titles[location.pathname] || 'CineVerse Cinema'
  }, [location.pathname])

  const locationValue = useMemo(() => location, [location.pathname, location.search])
  return (
    <NavigationContext.Provider value={navigate}>
      <ToastContext.Provider value={showToast}>
        <Suspense fallback={<PageLoader />}>
          <RouteView location={locationValue} />
        </Suspense>
        <ToastHost message={toast} onClose={closeToast} />
      </ToastContext.Provider>
    </NavigationContext.Provider>
  )
}
