import { Brand } from '../components/Brand'
import { useEffect, useState, type FormEvent } from 'react'
import { Button, Icon, Link, useNavigate, useToast } from '../components'
import { Dialog } from '../components/Dialog'

const groups = [
  {
    title: 'Phim',
    to: '/movies/now-showing',
    links: [
      ['Đang chiếu', '/movies/now-showing'],
      ['Sắp chiếu', '/movies/coming-soon'],
      ['Phim IMAX', '/movies/imax'],
    ],
  },
  {
    title: 'CineTag#',
    to: '/cinetag/movie-verse',
    links: [
      ['Movie-verse', '/cinetag/movie-verse'],
      ['Fan Wibu', '/cinetag/fan-wibu'],
      ['Inner Child', '/cinetag/inner-child'],
      ['#Yolo', '/cinetag/yolo'],
      ['Hè Đa Sắc', '/cinetag/he-da-sac'],
    ],
  },
  {
    title: 'Góc điện ảnh',
    to: '/blog',
    links: [
      ['Thư viện điện ảnh', '/movies/library'],
      ['Diễn viên', '/people/actors'],
      ['Đạo diễn', '/people/directors'],
      ['Bình luận phim', '/reviews'],
      ['Blog điện ảnh', '/blog'],
      ['Phim hay tháng', '/movies/monthly'],
    ],
  },
  {
    title: 'Sự kiện',
    to: '/promotions',
    links: [
      ['Ưu đãi', '/promotions'],
      ['Thành viên', '/membership/rules'],
    ],
  },
  {
    title: 'Rạp/Giá vé',
    to: '/cinemas',
    links: [
      ['Hệ thống rạp', '/cinemas'],
      ['Giá vé U22', '/ticket-prices/u22'],
      ['Phim IMAX', '/ticket-prices/imax'],
      ['Sale & Service', '/services'],
    ],
  },
  {
    title: 'Rạp đặc biệt',
    to: '/special-cinemas',
    links: [
      ['Rạp đặc biệt', '/special-cinemas'],
      ['Galaxy Parc Mall', '/amenities/parc-mall'],
      ['Boulevard Lounge', '/amenities/boulevard-lounge'],
      ['Cine de Play', '/amenities/cine-de-play'],
      ['Cinemunch Eatery', '/amenities/cinemunch-eatery'],
      ['Didim Playground', '/amenities/didim-playground'],
    ],
  },
]
type AuthMode = 'login' | 'register' | 'reset'

function AuthDialog({
  mode: initialMode,
  close,
  signedIn,
}: {
  mode: AuthMode
  close: () => void
  signedIn: () => void
}) {
  const [mode, setMode] = useState(initialMode)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (mode === 'register' && form.get('password') !== form.get('confirm')) {
      setError('Mật khẩu xác nhận chưa khớp.')
      return
    }
    if (mode === 'reset') {
      setSent(true)
      return
    }
    sessionStorage.setItem('cineverse-demo-member', 'true')
    signedIn()
    close()
  }
  return (
    <Dialog
      title={
        mode === 'login'
          ? 'Đăng nhập'
          : mode === 'register'
            ? 'Đăng ký thành viên'
            : 'Quên mật khẩu'
      }
      onClose={close}
    >
      {sent ? (
        <div role="status" className="space-y-4">
          <p>Yêu cầu khôi phục đã được ghi nhận trong phiên dùng thử.</p>
          <Button
            onClick={() => {
              setSent(false)
              setMode('login')
            }}
          >
            Quay lại đăng nhập
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {mode === 'register' && (
            <>
              <label className="ui-label">
                Họ và tên
                <input className="ui-input" name="name" required autoComplete="name" />
              </label>
              <label className="ui-label">
                Số điện thoại
                <input
                  className="ui-input"
                  name="phone"
                  type="tel"
                  required
                  pattern="[0-9+ ]{9,15}"
                  autoComplete="tel"
                />
              </label>
              <label className="ui-label">
                Ngày sinh
                <input className="ui-input" name="birthday" type="date" required />
              </label>
            </>
          )}
          <label className="ui-label">
            Email
            <input
              className="ui-input"
              type="email"
              name="email"
              required
              autoComplete="email"
              autoFocus
            />
          </label>
          {mode !== 'reset' && (
            <label className="ui-label">
              Mật khẩu
              <input
                className="ui-input"
                name="password"
                type="password"
                minLength={6}
                required
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              />
            </label>
          )}
          {mode === 'register' && (
            <>
              <label className="ui-label">
                Xác nhận mật khẩu
                <input
                  className="ui-input"
                  name="confirm"
                  type="password"
                  minLength={6}
                  required
                  autoComplete="new-password"
                />
              </label>
              <label className="flex gap-2 text-xs">
                <input type="checkbox" required />
                Tôi đồng ý Điều khoản dịch vụ và Chính sách bảo mật.
              </label>
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full">
            {mode === 'login' ? 'Đăng nhập' : mode === 'register' ? 'Đăng ký' : 'Gửi yêu cầu'}
          </Button>
          <p className="text-xs text-muted">
            Tài khoản dùng thử chỉ có hiệu lực trong phiên giao diện này.
          </p>
          <div className="flex justify-between text-sm text-[#034ea2]">
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'register' ? 'login' : 'register')
                setError('')
              }}
            >
              {mode === 'register' ? 'Đã có tài khoản? Đăng nhập' : 'Đăng ký thành viên'}
            </button>
            {mode === 'login' && (
              <button type="button" onClick={() => setMode('reset')}>
                Quên mật khẩu?
              </button>
            )}
          </div>
        </form>
      )}
    </Dialog>
  )
}

export function Header({ path }: { path: string }) {
  const [mobile, setMobile] = useState(false)
  const [auth, setAuth] = useState<AuthMode | null>(null)
  const [member, setMember] = useState(
    () => sessionStorage.getItem('cineverse-demo-member') === 'true',
  )
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const toast = useToast()
  useEffect(() => {
    const login = () => setAuth('login')
    const register = () => setAuth('register')
    window.addEventListener('cine-login', login)
    window.addEventListener('cine-register', register)
    return () => {
      window.removeEventListener('cine-login', login)
      window.removeEventListener('cine-register', register)
    }
  }, [])
  useEffect(() => setMobile(false), [path])
  function search(event: FormEvent) {
    event.preventDefault()
    navigate('/search?q=' + encodeURIComponent(query.trim()))
    setMobile(false)
  }
  return (
    <header className="site-header relative z-40 border-b border-gray-100 bg-white text-[#34445d]">
      <div className="container-page flex min-h-20 items-center gap-4 py-4 lg:min-h-[114px]">
        <Brand />
        <Link
          to="/booking"
          className="ticket-button hidden shrink-0 xl:ml-12 bg-brand px-5 py-2.5 text-sm font-bold text-white sm:flex"
        >
          ★ Mua vé
        </Link>
        <nav
          aria-label="Điều hướng chính"
          className="hidden flex-1 items-center justify-center gap-4 xl:flex"
        >
          {groups.map((group) => (
            <details
              key={group.title}
              className="relative"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.currentTarget.open = false
                  e.currentTarget.querySelector('summary')?.focus()
                }
              }}
            >
              <summary className="flex cursor-pointer list-none items-center gap-1 py-4 text-[13px] hover:text-brand">
                {group.title}
                <Icon name="chevron" size={11} className="rotate-90" />
              </summary>
              <div className="absolute left-0 top-full w-56 border border-line bg-white p-2 shadow-lg">
                {group.links.map(([name, to]) => (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => {
                      document
                        .querySelectorAll('header details[open]')
                        .forEach((d) => d.removeAttribute('open'))
                    }}
                    className="block rounded px-3 py-2.5 text-sm hover:bg-orange-50 hover:text-brand"
                  >
                    {name}
                  </Link>
                ))}
              </div>
            </details>
          ))}
        </nav>
        <Link
          to="/ticket-prices/u22"
          className="hidden text-sm font-black italic text-[#034ea2] xl:block"
        >
          <img src="/assets/reference/u22-5a1b5dd1.webp" alt="CineG" className="w-[62px]" />
        </Link>
        <button aria-label="Tìm kiếm" onClick={() => navigate('/search')} className="ml-auto p-2">
          <Icon name="search" />
        </button>
        {member ? (
          <div className="group relative text-xs">
            <button className="flex items-center gap-2 py-3">
              <Icon name="user" />
              Thành viên · 0 Stars
            </button>
            <div className="invisible absolute right-0 w-44 border border-line bg-white p-3 shadow-lg group-hover:visible group-focus-within:visible">
              <Link to="/membership/rules" className="block py-2">
                Tài khoản thành viên
              </Link>
              <button
                onClick={() => {
                  sessionStorage.removeItem('cineverse-demo-member')
                  setMember(false)
                  toast('Đã đăng xuất.')
                }}
                className="py-2"
              >
                Đăng xuất
              </button>
            </div>
          </div>
        ) : (
          <button
            className="hidden shrink-0 text-sm hover:text-brand md:block"
            onClick={() => setAuth('login')}
          >
            Đăng nhập
          </button>
        )}
        <Link
          to="/membership/rules"
          className="hidden items-center gap-2 text-center text-xs text-[#034ea2] xl:flex"
        >
          <img src="/assets/reference/gstar-join.svg" alt="Tham gia G Star" className="w-28" />
        </Link>
        <button
          aria-label={mobile ? 'Đóng menu' : 'Mở menu'}
          aria-expanded={mobile}
          onClick={() => setMobile(!mobile)}
          className="p-2 xl:hidden"
        >
          <Icon name={mobile ? 'close' : 'menu'} />
        </button>
      </div>
      {mobile && (
        <nav
          aria-label="Điều hướng di động"
          className="max-h-[75vh] overflow-auto border-t p-5 xl:hidden"
        >
          <form onSubmit={search} className="mb-4 flex gap-2">
            <input
              aria-label="Từ khóa tìm kiếm"
              className="ui-input"
              placeholder="Tìm phim, diễn viên..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Button type="submit">Tìm</Button>
          </form>
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.map((group) => (
              <details key={group.title} className="border-b border-line pb-3">
                <summary className="cursor-pointer font-bold">{group.title}</summary>
                <div className="mt-2 space-y-2 pl-3">
                  {group.links.map(([name, to]) => (
                    <Link key={to} to={to} className="block py-1 text-sm">
                      {name}
                    </Link>
                  ))}
                </div>
              </details>
            ))}
          </div>
          <div className="mt-5 flex gap-3">
            <Button onClick={() => setAuth('login')}>Đăng nhập</Button>
            <Button variant="outline" onClick={() => setAuth('register')}>
              Đăng ký
            </Button>
          </div>
        </nav>
      )}
      {auth && (
        <AuthDialog
          mode={auth}
          close={() => setAuth(null)}
          signedIn={() => {
            setMember(true)
            toast('Chào mừng thành viên CineVerse.')
          }}
        />
      )}
    </header>
  )
}
