import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { PublicApiError } from '../../api/client'
import {
  readAdminSession,
  signInForAdmin,
  signOutFromAdmin,
  type AdminPermission,
  type AdminSession,
} from '../../api/admin'
import { apiMode } from '../../api/mode'
import { SupportWorkspace } from './SupportWorkspace'
import { CatalogWorkspace } from './CatalogWorkspace'
import { CatalogContentWorkspace } from './CatalogContentWorkspace'
import { CinemaVenueWorkspace } from './CinemaVenueWorkspace'
import { CinemaPlanningWorkspace } from './CinemaPlanningWorkspace'
import { RetailWorkspace } from './RetailWorkspace'
import { BookingOffersWorkspace } from './BookingOffersWorkspace'
import { PaymentsWorkspace } from './PaymentsWorkspace'
import { AdminDashboard } from './AdminDashboard'

type AccessState = 'loading' | 'anonymous' | 'denied' | 'ready' | 'error'

type AreaKey =
  | 'overview'
  | 'movies'
  | 'content'
  | 'venues'
  | 'schedules'
  | 'pricing'
  | 'offers'
  | 'retail'
  | 'payments'
  | 'support'

interface NavItem {
  key: AreaKey
  label: string
  href: string
  icon: ReactNode
  permissions: AdminPermission[]
}

const navGroups: Array<{ label: string; items: NavItem[] }> = [
  {
    label: 'Nội dung',
    items: [
      {
        key: 'movies',
        label: 'Phim',
        href: '/admin/catalog/movies',
        icon: <IconFilm />,
        permissions: ['catalog.content.read'],
      },
      {
        key: 'content',
        label: 'Bài viết & trang',
        href: '/admin/catalog/content',
        icon: <IconDoc />,
        permissions: ['catalog.content.read'],
      },
    ],
  },
  {
    label: 'Rạp chiếu',
    items: [
      {
        key: 'venues',
        label: 'Rạp & phòng chiếu',
        href: '/admin/cinema/venues',
        icon: <IconBuilding />,
        permissions: ['cinema.venues.read', 'cinema.venues.manage'],
      },
      {
        key: 'schedules',
        label: 'Lịch chiếu',
        href: '/admin/cinema/schedules',
        icon: <IconClock />,
        permissions: ['cinema.sessions.read'],
      },
      {
        key: 'pricing',
        label: 'Giá vé',
        href: '/admin/cinema/pricing',
        icon: <IconTag />,
        permissions: ['cinema.pricing.read', 'cinema.pricing.manage'],
      },
    ],
  },
  {
    label: 'Kinh doanh',
    items: [
      {
        key: 'offers',
        label: 'Ưu đãi & đơn vé',
        href: '/admin/booking/offers',
        icon: <IconTicket />,
        permissions: ['booking.offers.read', 'booking.offers.manage'],
      },
      {
        key: 'retail',
        label: 'Sản phẩm CineTag',
        href: '/admin/retail/products',
        icon: <IconBox />,
        permissions: ['retail.catalog.read'],
      },
    ],
  },
  {
    label: 'Vận hành',
    items: [
      {
        key: 'payments',
        label: 'Thanh toán',
        href: '/admin/payments/attempts',
        icon: <IconCard />,
        permissions: ['payments.reconciliation.read'],
      },
      {
        key: 'support',
        label: 'Hỗ trợ khách hàng',
        href: '/admin/support',
        icon: <IconChat />,
        permissions: ['support.cases.read'],
      },
    ],
  },
]

const allNavItems = navGroups.flatMap((group) => group.items)

interface RouteMatch {
  area: AreaKey
  supportCaseId?: string
  movieId?: string
  movieEdit?: boolean
  movieCreate?: boolean
  contentId?: string
  contentEdit?: boolean
  contentCreate?: boolean
  venueId?: string
  scheduleId?: string
  retailSlug?: string
  paymentAttemptId?: string
}

function matchRoute(pathname: string): RouteMatch {
  const path = pathname.replace(/\/+$/, '') || '/admin'
  const supportCaseId = path.match(/^\/admin\/support\/([0-9a-f-]+)$/i)?.[1]
  if (path === '/admin/support' || supportCaseId) return { area: 'support', supportCaseId }

  if (path === '/admin/catalog/movies/new') return { area: 'movies', movieCreate: true }
  const movie = path.match(/^\/admin\/catalog\/movies\/([0-9a-f-]+)(?:\/(edit))?$/i)
  if (path === '/admin/catalog/movies' || movie)
    return { area: 'movies', movieId: movie?.[1], movieEdit: movie?.[2] === 'edit' }

  if (path === '/admin/catalog/content/new') return { area: 'content', contentCreate: true }
  const content = path.match(/^\/admin\/catalog\/content\/([0-9a-f-]+)(?:\/(edit))?$/i)
  if (path === '/admin/catalog/content' || content)
    return { area: 'content', contentId: content?.[1], contentEdit: content?.[2] === 'edit' }

  const venueId = path.match(/^\/admin\/cinema\/venues\/([0-9a-f-]+)$/i)?.[1]
  if (path === '/admin/cinema/venues' || venueId) return { area: 'venues', venueId }

  const scheduleId = path.match(/^\/admin\/cinema\/schedules\/([0-9a-f-]+)$/i)?.[1]
  if (path === '/admin/cinema/schedules' || scheduleId) return { area: 'schedules', scheduleId }

  if (path === '/admin/cinema/pricing') return { area: 'pricing' }
  if (path === '/admin/booking/offers') return { area: 'offers' }

  const retailSlug = path.match(/^\/admin\/retail\/products\/([a-z0-9-]+)$/i)?.[1]
  if (path === '/admin/retail/products' || retailSlug) return { area: 'retail', retailSlug }

  const paymentAttemptId = path.match(/^\/admin\/payments\/attempts\/([0-9a-f-]+)$/i)?.[1]
  if (path === '/admin/payments/attempts' || paymentAttemptId)
    return { area: 'payments', paymentAttemptId }

  return { area: 'overview' }
}

export function AdminApp({ pathname }: { pathname: string }) {
  const [state, setState] = useState<AccessState>(apiMode ? 'loading' : 'error')
  const [session, setSession] = useState<AdminSession | null>(null)
  const [message, setMessage] = useState('')
  const [navOpen, setNavOpen] = useState(false)

  const loadSession = useCallback(async () => {
    try {
      const current = await readAdminSession()
      setSession(current)
      setState(current.permissions.length ? 'ready' : 'denied')
      setMessage('')
    } catch (error) {
      setSession(null)
      if (error instanceof PublicApiError && error.status === 401) {
        setState('anonymous')
        setMessage('')
      } else {
        setState('error')
        setMessage(
          error instanceof PublicApiError
            ? error.message
            : 'Không thể kiểm tra quyền truy cập. Vui lòng thử lại sau.',
        )
      }
    }
  }, [])

  useEffect(() => {
    if (!apiMode) return
    const onSessionExpired = () => {
      setSession(null)
      setState('anonymous')
      setMessage('Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.')
    }
    window.addEventListener('cineverse:admin-session-expired', onSessionExpired)
    void loadSession()
    return () => window.removeEventListener('cineverse:admin-session-expired', onSessionExpired)
  }, [loadSession])

  useEffect(() => {
    document.title = 'CineVerse – Trang quản trị'
  }, [])

  async function endSession() {
    try {
      await signOutFromAdmin()
      setSession(null)
      setState('anonymous')
      setMessage('')
    } catch (error) {
      setMessage(
        error instanceof PublicApiError
          ? error.message
          : 'Không thể đăng xuất. Vui lòng thử lại.',
      )
    }
  }

  if (!apiMode) {
    return (
      <AdminMessage
        eyebrow="Trang quản trị"
        title="Trang quản trị cần chế độ API"
        body="Đặt VITE_CINEVERSE_DATA_MODE=api và cấu hình Gateway trước khi mở trang quản trị."
      />
    )
  }
  if (state === 'loading') {
    return (
      <AdminMessage
        eyebrow="Trang quản trị"
        title="Đang kiểm tra quyền truy cập"
        body="CineVerse đang xác minh phiên đăng nhập và quyền hiện tại."
        busy
      />
    )
  }
  if (state === 'anonymous') return <AdminLogin onSignedIn={loadSession} notice={message} />
  if (state === 'denied') {
    return (
      <AdminMessage
        eyebrow="Truy cập bị hạn chế"
        title="Tài khoản này không có quyền quản trị"
        body="Hãy đăng nhập bằng tài khoản nhân viên CineVerse. Nếu bạn cần được cấp quyền, vui lòng liên hệ quản trị viên."
        notice={message}
        action={
          <button className="admin-button admin-button-secondary" onClick={() => void endSession()}>
            Đăng xuất
          </button>
        }
      />
    )
  }
  if (state === 'error' || !session) {
    return (
      <AdminMessage
        eyebrow="Trang quản trị"
        title="Trang quản trị tạm thời không khả dụng"
        body={message || 'Không thể kiểm tra quyền truy cập. Vui lòng thử lại sau.'}
        action={
          <button className="admin-button admin-button-primary" onClick={() => void loadSession()}>
            Thử lại
          </button>
        }
      />
    )
  }

  const permissions = session.permissions
  const can = (needed: AdminPermission[]) => needed.some((item) => permissions.includes(item))
  const route = matchRoute(pathname)
  const activeItem = allNavItems.find((item) => item.key === route.area)
  const allowed = route.area === 'overview' || (activeItem ? can(activeItem.permissions) : false)
  const canEditCatalog = permissions.includes('catalog.content.edit')

  let content: ReactNode
  if (!allowed) {
    content = (
      <div className="grid min-h-[50vh] place-items-center">
        <div className="max-w-md rounded-2xl border border-[#e3e7ef] bg-white p-8 text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-[.18em] text-[#f58020]">
            Truy cập bị hạn chế
          </p>
          <h1 className="mt-2 text-xl font-extrabold">Bạn không thể mở mục {activeItem?.label}</h1>
          <p className="mt-2 text-sm leading-6 text-[#6b7080]">
            Quyền hiện tại của bạn không bao gồm khu vực này.
          </p>
          <a className="admin-button admin-button-secondary mt-5" href="/admin">
            Về trang tổng quan
          </a>
        </div>
      </div>
    )
  } else {
    switch (route.area) {
      case 'support':
        content = <SupportWorkspace caseId={route.supportCaseId} permissions={permissions} />
        break
      case 'movies':
        content = (
          <CatalogWorkspace
            movieId={route.movieId}
            create={Boolean(route.movieCreate)}
            edit={Boolean(route.movieEdit)}
            canEdit={canEditCatalog}
            permissions={permissions}
          />
        )
        break
      case 'content':
        content = (
          <CatalogContentWorkspace
            contentId={route.contentId}
            create={Boolean(route.contentCreate)}
            edit={Boolean(route.contentEdit)}
            canEdit={canEditCatalog}
            permissions={permissions}
          />
        )
        break
      case 'venues':
        content = <CinemaVenueWorkspace venueId={route.venueId} permissions={permissions} />
        break
      case 'schedules':
      case 'pricing':
        content = (
          <CinemaPlanningWorkspace
            area={route.area}
            scheduleId={route.scheduleId}
            permissions={permissions}
          />
        )
        break
      case 'offers':
        content = <BookingOffersWorkspace permissions={permissions} />
        break
      case 'retail':
        content = <RetailWorkspace slug={route.retailSlug} permissions={permissions} />
        break
      case 'payments':
        content = <PaymentsWorkspace attemptId={route.paymentAttemptId} />
        break
      default:
        content = <AdminDashboard session={session} />
    }
  }

  const initials = (session.staff.displayName || 'Staff')
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="admin-shell min-h-screen bg-[#f4f6fa] text-[#1f2433]">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:shadow-lg"
      >
        Chuyển đến nội dung chính
      </a>
      <header className="sticky top-0 z-30 border-b border-[#e3e7ef] bg-white">
        <div className="flex h-16 items-center justify-between gap-4 px-4 md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="grid size-9 place-items-center rounded-lg text-[#034ea2] hover:bg-[#f1f6fd] lg:hidden"
              aria-label="Mở/đóng menu"
              aria-expanded={navOpen}
              onClick={() => setNavOpen((value) => !value)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 7h16M4 12h16M4 17h16"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <a
              href="/admin"
              className="flex items-center gap-3"
              aria-label="Trang chủ quản trị CineVerse"
            >
              <img
                src="/assets/reference/galaxy-cinema-dc3db847.png"
                alt="Galaxy Cinema"
                className="h-auto w-[92px]"
              />
              <span className="hidden h-7 w-px bg-[#e3e7ef] sm:block" />
              <span className="hidden text-[11px] font-extrabold uppercase tracking-[.2em] text-[#034ea2] sm:block">
                Trang quản trị
              </span>
            </a>
          </div>
          <div className="flex items-center gap-3">
            {import.meta.env.DEV && (
              <span className="hidden rounded-full border border-[#fbd5b0] bg-[#fff5eb] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#c25e0a] sm:inline">
                Môi trường phát triển
              </span>
            )}
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="hidden text-xs font-bold text-[#034ea2] hover:underline md:inline"
            >
              Xem trang web ↗
            </a>
            <div className="flex items-center gap-2.5 rounded-full border border-[#e3e7ef] py-1 pl-1 pr-3">
              <span className="grid size-7 place-items-center rounded-full bg-[#034ea2] text-[11px] font-extrabold text-white">
                {initials}
              </span>
              <span className="hidden max-w-40 truncate text-xs font-bold sm:inline">
                {session.staff.displayName || 'Tài khoản nhân viên'}
              </span>
            </div>
            <button
              className="admin-button admin-button-secondary admin-button-sm"
              onClick={() => void endSession()}
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1680px]">
        <aside
          className={`${navOpen ? 'block' : 'hidden'} fixed inset-x-0 top-16 z-20 max-h-[calc(100vh-64px)] overflow-y-auto border-b border-[#e3e7ef] bg-white p-4 shadow-lg lg:sticky lg:block lg:h-[calc(100vh-64px)] lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r lg:p-5 lg:shadow-none`}
        >
          <nav aria-label="Điều hướng quản trị" className="space-y-6">
            <NavLink
              item={{
                key: 'overview',
                label: 'Tổng quan',
                href: '/admin',
                icon: <IconGrid />,
                permissions: [],
              }}
              active={route.area === 'overview'}
            />
            {navGroups.map((group) => {
              const items = group.items.filter((item) => can(item.permissions))
              if (!items.length) return null
              return (
                <div key={group.label}>
                  <p className="mb-2 px-3 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#9aa1b1]">
                    {group.label}
                  </p>
                  <div className="space-y-0.5">
                    {items.map((item) => (
                      <NavLink key={item.key} item={item} active={route.area === item.key} />
                    ))}
                  </div>
                </div>
              )
            })}
          </nav>
          <div className="mt-8 rounded-xl bg-[#f1f6fd] p-4">
            <p className="text-xs font-extrabold text-[#034ea2]">
              {permissions.length} quyền đang hoạt động
            </p>
            <p className="mt-1 text-[11px] leading-5 text-[#5b6478]">
              Mọi thay đổi đều được kiểm tra quyền và ghi nhật ký bởi dịch vụ sở hữu dữ liệu.
            </p>
          </div>
        </aside>

        <main id="admin-main" className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
          {message && (
            <p className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {message}
            </p>
          )}
          {content}
        </main>
      </div>
    </div>
  )
}

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <a
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-bold transition ${active ? 'bg-[#eaf2fc] text-[#034ea2] before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-[#034ea2]' : 'text-[#4a5163] hover:bg-[#f4f6fa] hover:text-[#034ea2]'}`}
    >
      <span aria-hidden="true" className="grid size-5 place-items-center">
        {item.icon}
      </span>
      {item.label}
    </a>
  )
}

function AdminLogin({ onSignedIn, notice }: { onSignedIn: () => Promise<void>; notice?: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      await signInForAdmin(email, password)
      await onSignedIn()
    } catch (reason) {
      setError(
        reason instanceof PublicApiError
          ? reason.message
          : 'Không thể đăng nhập. Vui lòng thử lại.',
      )
    } finally {
      setPending(false)
    }
  }

  const inputClass =
    'mt-1.5 h-11 w-full rounded-lg border border-[#d5dbe6] px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15'

  return (
    <main className="grid min-h-screen bg-[#f4f6fa] text-[#1f2433] lg:grid-cols-[1.1fr_1fr]">
      <section className="app-download relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
        <img
          src="/assets/reference/galaxy-cinema-d6507e38.svg"
          alt="Galaxy Cinema"
          className="h-auto w-36"
        />
        <div className="relative max-w-md">
          <p className="text-[11px] font-extrabold uppercase tracking-[.22em] text-[#f58020]">
            Trang quản trị CineVerse
          </p>
          <h2 className="mt-3 text-4xl font-extrabold leading-tight text-white">
            Quản lý phim, suất chiếu và doanh thu tại một nơi.
          </h2>
          <p className="mt-4 text-sm leading-7 text-white/70">
            Quản lý danh mục phim, rạp và lịch chiếu, giá vé, ưu đãi, tồn kho CineTag, thanh toán và
            hỗ trợ khách hàng — mọi thay đổi đều được phân quyền và lưu lịch sử kiểm toán.
          </p>
        </div>
        <p className="text-xs text-white/50">Chỉ dành cho tài khoản nhân viên được cấp quyền.</p>
      </section>
      <section className="grid place-items-center px-5 py-12">
        <div className="w-full max-w-md rounded-2xl border border-[#e3e7ef] bg-white p-7 shadow-xl sm:p-9">
          <img
            src="/assets/reference/galaxy-cinema-dc3db847.png"
            alt="Galaxy Cinema"
            className="h-auto w-28"
          />
          <p className="mt-8 text-[11px] font-extrabold uppercase tracking-[.2em] text-[#f58020]">
            Đăng nhập bảo mật
          </p>
          <h1 className="mt-2 text-2xl font-extrabold">Đăng nhập trang quản trị</h1>
          <p className="mt-2 text-sm leading-6 text-[#6b7080]">
            Sử dụng tài khoản nhân viên CineVerse. Quyền truy cập được máy chủ kiểm tra sau khi đăng nhập.
          </p>
          {notice && (
            <p
              className="mt-4 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800"
              role="status"
            >
              {notice}
            </p>
          )}
          <form className="mt-7 space-y-4" onSubmit={submit}>
            <label className="block text-xs font-bold">
              Email
              <input
                className={inputClass}
                type="email"
                autoComplete="username"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className="block text-xs font-bold">
              Mật khẩu
              <input
                className={inputClass}
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
                {error}
              </p>
            )}
            <button
              className="admin-button admin-button-primary h-11 w-full"
              type="submit"
              disabled={pending}
            >
              {pending ? 'Đang đăng nhập…' : 'Đăng nhập'}
            </button>
          </form>
          <p className="mt-5 text-center text-[11px] leading-5 text-[#8a90a0]">
            Tài khoản đăng ký công khai không có quyền quản trị.
          </p>
        </div>
      </section>
    </main>
  )
}

function AdminMessage({
  eyebrow,
  title,
  body,
  busy = false,
  notice,
  action,
}: {
  eyebrow: string
  title: string
  body: string
  busy?: boolean
  notice?: string
  action?: ReactNode
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f6fa] px-5 py-12 text-[#1f2433]">
      <section
        className="w-full max-w-lg rounded-2xl border border-[#e3e7ef] bg-white p-8 text-center shadow-xl sm:p-10"
        aria-busy={busy}
      >
        <img
          src="/assets/reference/galaxy-cinema-dc3db847.png"
          alt="Galaxy Cinema"
          className="mx-auto h-auto w-28"
        />
        <p className="mt-6 text-[11px] font-extrabold uppercase tracking-[.2em] text-[#f58020]">
          {eyebrow}
        </p>
        <h1 className="mt-2 text-2xl font-extrabold">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-[#6b7080]" role={busy ? 'status' : undefined}>
          {body}
        </p>
        {notice && (
          <p
            className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-left text-sm text-red-700"
            role="alert"
          >
            {notice}
          </p>
        )}
        {action && <div className="mt-6">{action}</div>}
      </section>
    </main>
  )
}

/* Decorative stroke icons. */
function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}
function IconGrid() {
  return (
    <Svg>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </Svg>
  )
}
function IconFilm() {
  return (
    <Svg>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
    </Svg>
  )
}
function IconDoc() {
  return (
    <Svg>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h6" />
    </Svg>
  )
}
function IconBuilding() {
  return (
    <Svg>
      <path d="M4 21V7l8-4 8 4v14" />
      <path d="M9 21v-6h6v6M9 10h.01M15 10h.01" />
    </Svg>
  )
}
function IconClock() {
  return (
    <Svg>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Svg>
  )
}
function IconTag() {
  return (
    <Svg>
      <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
      <circle cx="7.5" cy="7.5" r="1.5" />
    </Svg>
  )
}
function IconTicket() {
  return (
    <Svg>
      <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
      <path d="M13 6v12" strokeDasharray="2 2" />
    </Svg>
  )
}
function IconBox() {
  return (
    <Svg>
      <path d="M21 8 12 3 3 8v8l9 5 9-5z" />
      <path d="M3 8l9 5 9-5M12 13v8" />
    </Svg>
  )
}
function IconCard() {
  return (
    <Svg>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20M6 15h4" />
    </Svg>
  )
}
function IconChat() {
  return (
    <Svg>
      <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
    </Svg>
  )
}
