import { Brand } from '../components/Brand'
import { MovieMegaMenu } from './MovieMegaMenu'
import { useEffect, useState, type FormEvent } from 'react'
import { Button, Icon, Link, useNavigate, useToast } from '../components'
import { Dialog } from '../components/Dialog'
import { apiMode } from '../api/mode'
import { publicApi } from '../api/public-api'
import { customerErrorMessage } from '../api/customer-errors'
import { listCatalogContentDetails } from '../api/catalog-data'
import { useApiResource } from '../api/use-resource'

type NavigationItem = { slug: string; title: string; summary: string; bodyMarkdown: string }
type NavigationGroup = { title: string; to: string; links: Array<[string, string]> }

function buildNavigationGroups(items: NavigationItem[]): NavigationGroup[] {
  const groups = new Map<string, NavigationGroup>()
  for (const item of [...items].sort((left, right) => left.slug.localeCompare(right.slug))) {
    const path = item.bodyMarkdown.trim().split(/\s+/)[0]
    if (!path?.startsWith('/')) continue
    const group = groups.get(item.summary)
    if (group) group.links.push([item.title, path])
    else groups.set(item.summary, { title: item.summary, to: path, links: [[item.title, path]] })
  }
  return [...groups.values()]
}
export type AuthMode = 'login' | 'register' | 'reset'

export function AuthDialog({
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
  const [submitting, setSubmitting] = useState(false)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (mode === 'register' && !apiMode && form.get('password') !== form.get('confirm')) {
      setError('Mật khẩu xác nhận chưa khớp.')
      return
    }
    if (apiMode) {
      setSubmitting(true)
      setError('')
      try {
        const email = String(form.get('email') || '')
        if (mode === 'reset') {
          await publicApi.auth.recover(email)
          setSent(true)
        } else if (mode === 'register') {
          const result = await publicApi.auth.register({
            email,
            password: String(form.get('password') || ''),
            displayName: String(form.get('name') || '') || undefined,
          })
          if (result.user) {
            signedIn()
            close()
          } else {
            setSent(true)
          }
        } else {
          await publicApi.auth.login({ email, password: String(form.get('password') || '') })
          signedIn()
          close()
        }
      } catch (cause) {
        setError(customerErrorMessage(cause, 'Không thể xử lý yêu cầu. Vui lòng thử lại.'))
      } finally {
        setSubmitting(false)
      }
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
          <p>
            {apiMode
              ? mode === 'reset'
                ? 'If the account exists, recovery instructions will be emailed.'
                : 'Check your email and confirm the account before signing in.'
              : 'Yêu cầu khôi phục đã được ghi nhận trong phiên dùng thử.'}
          </p>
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
          {mode === 'register' && !apiMode && (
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
                minLength={apiMode && mode === 'register' ? 12 : 6}
                required
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              />
            </label>
          )}
          {mode === 'register' && !apiMode && (
            <>
              <label className="ui-label">
                Xác nhận mật khẩu
                <input
                  className="ui-input"
                  name="confirm"
                  type="password"
                  minLength={apiMode ? 12 : 6}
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
          <Button type="submit" disabled={submitting} className="w-full">
            {mode === 'login' ? 'Đăng nhập' : mode === 'register' ? 'Đăng ký' : 'Gửi yêu cầu'}
          </Button>
          {!apiMode && (
            <p className="text-xs text-muted">
              Tài khoản dùng thử chỉ có hiệu lực trong phiên giao diện này.
            </p>
          )}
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
    () => !apiMode && sessionStorage.getItem('cineverse-demo-member') === 'true',
  )
  const [query, setQuery] = useState('')
  const navigationResource = useApiResource(
    'site-navigation',
    () => listCatalogContentDetails('service', ['navigation']),
  )
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const menuGroups = buildNavigationGroups((navigationResource.data ?? []) as NavigationItem[])
  const navigate = useNavigate()
  const toast = useToast()
  useEffect(() => {
    if (!apiMode) return
    let active = true
    publicApi.auth.session().then(
      ({ user }) => {
        if (active) setMember(Boolean(user))
      },
      () => {
        if (active) setMember(false)
      },
    )
    return () => {
      active = false
    }
  }, [])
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
  useEffect(() => {
    setMobile(false)
    setOpenMenu(null)
  }, [path])
  useEffect(() => {
    if (!openMenu) return
    const closeOutside = (event: MouseEvent) => {
      if (!(event.target as Element).closest?.('header details')) setOpenMenu(null)
    }
    document.addEventListener('mousedown', closeOutside)
    return () => document.removeEventListener('mousedown', closeOutside)
  }, [openMenu])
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
          {menuGroups.map((group) => (
            <details
              key={group.title}
              className="relative"
              open={openMenu === group.title}
              // CineVerse-style: menus open on hover as well as click / keyboard.
              onMouseEnter={() => setOpenMenu(group.title)}
              onMouseLeave={() => setOpenMenu((current) => (current === group.title ? null : current))}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setOpenMenu(null)
                  e.currentTarget.querySelector('summary')?.focus()
                }
              }}
            >
              <summary
                onClick={(event) => {
                  event.preventDefault()
                  setOpenMenu((current) =>
                    current === group.title && event.detail === 0 ? null : group.title,
                  )
                }}
                className={
                  'flex cursor-pointer list-none items-center gap-1 py-4 text-[13px] hover:text-brand ' +
                  (openMenu === group.title ? 'text-brand' : '')
                }
              >
                {group.title}
                <Icon name="chevron" size={11} className="rotate-90" />
              </summary>
              {group.title === 'Phim' ? (
                <div className="absolute left-1/2 top-full -translate-x-1/2 border border-line bg-white shadow-[0_12px_32px_rgba(0,0,0,0.14)]">
                  <MovieMegaMenu open={openMenu === group.title} onNavigate={() => setOpenMenu(null)} />
                </div>
              ) : (
                <div className="absolute left-0 top-full w-56 border border-line bg-white p-2 shadow-lg">
                  {group.links.map(([name, to]) => (
                    <Link
                      key={to}
                      to={to}
                      onClick={() => setOpenMenu(null)}
                      className="block rounded px-3 py-2.5 text-sm hover:bg-orange-50 hover:text-brand"
                    >
                      {name}
                    </Link>
                  ))}
                </div>
              )}
            </details>
          ))}
        </nav>
        <button aria-label="Tìm kiếm" onClick={() => navigate('/search')} className="ml-auto p-2">
          <Icon name="search" />
        </button>
        {member ? (
          <div className="group relative text-xs">
            <button className="flex items-center gap-2 py-3">
              <Icon name="user" />
              {apiMode ? 'Tài khoản' : 'Thành viên · 0 Stars'}
            </button>
            <div className="invisible absolute right-0 w-44 border border-line bg-white p-3 shadow-lg group-hover:visible group-focus-within:visible">
              <Link to="/membership/account" className="block py-2">
                Tài khoản thành viên
              </Link>
              {apiMode && (
                <>
                  <Link to="/membership/tickets" className="block py-2">
                    Vé đã đặt
                  </Link>
                  <Link to="/membership/orders" className="block py-2">
                    Đơn hàng CineTag
                  </Link>
                </>
              )}
              <button
                onClick={() => {
                  if (apiMode) {
                    publicApi.auth.logout().then(
                      () => {
                        setMember(false)
                        window.dispatchEvent(new Event('cine-auth-changed'))
                        toast('Signed out.')
                      },
                      (cause: unknown) =>
                        toast(customerErrorMessage(cause, 'Không thể đăng xuất. Vui lòng thử lại.')),
                    )
                    return
                  }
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
            {menuGroups.map((group) => (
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
            if (apiMode) window.dispatchEvent(new Event('cine-auth-changed'))
            toast('Chào mừng thành viên CineVerse.')
          }}
        />
      )}
    </header>
  )
}
