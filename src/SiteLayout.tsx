import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from './components'
import { Header } from './features/SiteHeader'
import { Brand } from './components/Brand'
import { Dialog } from './components/Dialog'

export function CinemaFooter({ flush = false }: { flush?: boolean }) {
  const groups = [
    {
      title: 'Giới thiệu',
      links: [
        ['Về chúng tôi', '/about'],
        ['Thoả thuận sử dụng', '/legal/terms'],
        ['Quy chế hoạt động', '/legal/operation'],
        ['Chính sách bảo mật', '/legal/privacy'],
      ],
    },
    {
      title: 'Góc điện ảnh',
      links: [
        ['Thể Loại Phim', '/movies/library'],
        ['Bình luận phim', '/reviews'],
        ['Blog điện ảnh', '/blog'],
        ['Phim hay tháng', '/movies/monthly'],
        ['Phim IMAX', '/movies/imax'],
      ],
    },
    {
      title: 'Hỗ trợ',
      links: [
        ['Góp ý', '/feedback'],
        ['Sale & Services', '/services'],
        ['Rạp / Giá vé', '/cinemas'],
        ['Tuyển dụng', '/careers'],
        ['FAQ', '/support'],
      ],
    },
  ]
  return (
    <footer className={(flush ? '' : 'mt-16 ') + 'bg-[#333] py-10 text-[#ccc]'}>
      <div className="container-page">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {groups.map((group) => (
            <section key={group.title}>
              <h2 className="mb-6 text-sm font-bold uppercase text-white">{group.title}</h2>
              <ul className="space-y-4 text-sm">
                {group.links.map(([label, to]) => (
                  <li key={to}>
                    <Link className="hover:text-brand" to={to}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <div className="space-y-6">
            <Brand inverse />
            <div className="flex gap-4 text-2xl" aria-label="Mạng xã hội">
              <a href="https://www.facebook.com/galaxycine" aria-label="Facebook">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 fill-current">
                  <path d="M22 12a10 10 0 1 0-11.6 9.9v-7H8v-3h2.4V9.6c0-2.4 1.4-3.7 3.6-3.7 1 0 2.1.2 2.1.2v2.4h-1.2c-1.2 0-1.5.7-1.5 1.5v1.9H16l-.4 3h-2.2v7A10 10 0 0 0 22 12Z" />
                </svg>
              </a>
              <a href="https://www.youtube.com/@GalaxyCinema" aria-label="YouTube">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 fill-current">
                  <path d="M21.6 6.2C21.3 5 20.4 4.2 19.2 4 17 3.7 7 3.7 4.8 4 3.6 4.2 2.7 5 2.4 6.2c-.5 2.5-.5 9.1 0 11.6.3 1.2 1.2 2 2.4 2.2 2.2.3 12.2.3 14.4 0 1.2-.2 2.1-1 2.4-2.2.5-2.5.5-9.1 0-11.6ZM10 16V8l6 4Z" />
                </svg>
              </a>
              <a href="https://www.instagram.com/galaxycinema" aria-label="Instagram">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-6 fill-none stroke-current"
                  strokeWidth="2"
                >
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r=".5" />
                </svg>
              </a>
            </div>
            <img
              className="w-36"
              src="/assets/reference/logo-trade-3ce767d3.png"
              alt="Đã thông báo Bộ Công Thương"
            />
          </div>
        </div>
        <div className="mt-8 flex flex-wrap gap-8 border-t border-white/40 pt-6">
          <Brand inverse />
          <div className="text-xs leading-6">
            <h2 className="text-base font-semibold">CÔNG TY CỔ PHẦN PHIM THIÊN NGÂN</h2>
            <p>MST: 0101595681</p>
            <p>3/9 Võ Văn Tần, Phường Xuân Hòa, Thành phố Hồ Chí Minh, Việt Nam</p>
            <p>
              ☎ 028.39.333.303 · <a href="tel:19002224">19002224 (9:00 - 22:00)</a> ·{' '}
              <a href="mailto:hotro@galaxystudio.vn">hotro@galaxystudio.vn</a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}

export function BookingHeader() {
  const [cancel, setCancel] = useState(false)
  const navigate = useNavigate()
  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="container-page flex min-h-20 items-center justify-between">
          <Brand />
          <button className="text-sm text-muted" onClick={() => setCancel(true)}>
            Huỷ giao dịch <span className="ml-4 text-xl">×</span>
          </button>
        </div>
      </header>
      {cancel && (
        <Dialog title="Huỷ giao dịch?" onClose={() => setCancel(false)}>
          <p className="mb-6">Bạn có muốn huỷ lựa chọn và quay về trang chủ?</p>
          <div className="flex justify-end gap-4">
            <button onClick={() => setCancel(false)}>Tiếp tục đặt vé</button>
            <button
              className="rounded bg-brand px-5 py-3 text-white"
              onClick={() => {
                sessionStorage.removeItem('cine-booking')
                navigate('/')
              }}
            >
              Huỷ giao dịch
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
export function SiteLayout({ path, children }: { path: string; children: ReactNode }) {
  const step = new URLSearchParams(window.location.search).get('step')
  const compact = path === '/booking' && (step === 'concessions' || step === 'payment')
  return (
    <div className="min-h-screen bg-white text-ink">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:block focus:p-3">
        Chuyển đến nội dung
      </a>
      {compact ? <BookingHeader /> : <Header path={path} />}
      <main
        id="main-content"
        className={path === '/search' || path === '/booking' ? 'min-h-0' : 'min-h-[65vh]'}
      >
        {children}
      </main>
      <CinemaFooter flush={path === '/booking'} />
    </div>
  )
}
