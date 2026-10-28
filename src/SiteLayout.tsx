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
            <div className="flex gap-4 pt-14 text-2xl" aria-label="Mạng xã hội">
              <a href="https://www.facebook.com/galaxycine" aria-label="Facebook">
                ▣
              </a>
              <a href="https://www.youtube.com/@GalaxyCinema" aria-label="YouTube">
                ▶
              </a>
              <a href="https://www.instagram.com/galaxycinema" aria-label="Instagram">
                ◎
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
      <main id="main-content" className="min-h-[65vh]">
        {children}
      </main>
      <CinemaFooter flush={path === '/booking'} />
    </div>
  )
}
