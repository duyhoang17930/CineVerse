import { type ReactNode } from 'react'
import { Icon, Link, useNavigate } from './components'
import { Header } from './features/SiteHeader'

function Footer() {
  const groups = [
    {
      title: 'Giới thiệu',
      links: [
        ['Về chúng tôi', '/about'],
        ['Điều khoản sử dụng', '/legal/terms'],
        ['Quy chế hoạt động', '/legal/operation'],
        ['Chính sách bảo mật', '/legal/privacy'],
      ],
    },
    {
      title: 'Góc điện ảnh',
      links: [
        ['Phim đang chiếu', '/movies/now-showing'],
        ['Bình luận phim', '/reviews'],
        ['Blog điện ảnh', '/blog'],
        ['Phim hay tháng', '/movies/monthly'],
      ],
    },
    {
      title: 'Hỗ trợ',
      links: [
        ['Câu hỏi thường gặp', '/support'],
        ['Góp ý', '/feedback'],
        ['Rạp / Giá vé', '/cinemas'],
        ['Tuyển dụng', '/careers'],
      ],
    },
  ]
  return (
    <footer className="mt-20 bg-[#111114] text-white">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-xl bg-brand">
              <Icon name="film" size={22} />
            </span>
            <strong className="text-lg font-black tracking-[.12em]">CINEVERSE</strong>
          </Link>
          <p className="mt-4 max-w-xs text-xs leading-6 text-white/50">
            Nơi mỗi câu chuyện mở ra một thế giới. Khám phá phim mới, đặt vé và tận hưởng trải
            nghiệm điện ảnh trọn vẹn.
          </p>
          <div className="mt-5 flex gap-2">
            <span className="grid size-9 place-items-center rounded-full bg-white/5 text-xs font-black">
              f
            </span>
            <span className="grid size-9 place-items-center rounded-full bg-white/5 text-xs font-black">
              ▶
            </span>
            <span className="grid size-9 place-items-center rounded-full bg-white/5 text-xs font-black">
              ◎
            </span>
          </div>
        </div>
        {groups.map((group) => (
          <div key={group.title}>
            <h3 className="text-xs font-black uppercase tracking-[.18em] text-white">
              {group.title}
            </h3>
            <ul className="mt-4 space-y-3">
              {group.links.map(([label, to]) => (
                <li key={to}>
                  <Link
                    to={to}
                    className="text-xs font-semibold text-white/55 transition hover:text-orange-300"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="md:col-span-4 md:border-t md:border-white/10 md:pt-6">
          <div className="flex flex-wrap items-center justify-between gap-4 text-[10px] text-white/40">
            <span>© 2026 CineVerse Cinema. Trải nghiệm điện ảnh dành cho mọi người.</span>
            <span className="flex flex-wrap gap-4">
              <a href="tel:19002224">1900 2224</a>
              <a href="mailto:hotro@cineverse.vn">hotro@cineverse.vn</a>
              <Link to="/legal/privacy">Quyền riêng tư</Link>
            </span>
          </div>
        </div>
      </div>
    </footer>
  )
}

export function SiteLayout({ path, children }: { path: string; children: ReactNode }) {
  const navigate = useNavigate()
  return (
    <div className="min-h-screen bg-white text-ink">
      <Header path={path} />
      <main className="min-h-[65vh]">{children}</main>
      <Footer />
      <button
        onClick={() => navigate('/booking')}
        className="fixed bottom-5 right-5 z-30 grid size-14 place-items-center rounded-2xl bg-brand text-white shadow-xl shadow-orange-500/30 transition hover:-translate-y-1 hover:bg-brand-dark sm:hidden"
        aria-label="Đặt vé"
      >
        <Icon name="ticket" size={22} />
      </button>
    </div>
  )
}
