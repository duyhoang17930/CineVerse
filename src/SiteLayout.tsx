import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Icon, IconButton, Link, useNavigate, useToast } from './components'

const navItems = [
  { label: 'Phim', to: '/movies/now-showing', children: [['Đang chiếu', '/movies/now-showing'], ['Sắp chiếu', '/movies/coming-soon'], ['Phim IMAX', '/movies/imax'], ['Thư viện điện ảnh', '/movies/library']] },
  { label: 'CineTag', to: '/cinetag/movie-verse', children: [['Movie-verse', '/cinetag/movie-verse'], ['Fan Wibu', '/cinetag/fan-wibu'], ['Inner Child', '/cinetag/inner-child'], ['#Yolo', '/cinetag/yolo'], ['Hè Đa Sắc', '/cinetag/he-da-sac']] },
  { label: 'Góc điện ảnh', to: '/blog', children: [['Bình luận phim', '/reviews'], ['Blog điện ảnh', '/blog'], ['Phim hay tháng', '/movies/monthly'], ['Diễn viên', '/people/actors'], ['Đạo diễn', '/people/directors']] },
  { label: 'Ưu đãi', to: '/promotions' },
  { label: 'Rạp / Giá vé', to: '/cinemas', children: [['Tìm rạp', '/cinemas'], ['Giá vé U22', '/ticket-prices/u22'], ['Giá vé IMAX', '/ticket-prices/imax'], ['Sale & Service', '/services']] },
  { label: 'Rạp đặc biệt', to: '/special-cinemas', children: [['Rạp đặc biệt', '/special-cinemas'], ['Trải nghiệm tiện ích', '/amenities/boulevard-lounge']] },
]

function LoginDialog({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onClose()
    toast('Đăng nhập sẽ kết nối với dịch vụ tài khoản khi API được cấu hình.')
  }
  return <div className="fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
    <section role="dialog" aria-modal="true" aria-labelledby="login-title" className="relative w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl">
      <button aria-label="Đóng" onClick={onClose} className="absolute right-4 top-4 grid size-9 place-items-center rounded-full bg-[#f3f3f5] text-muted"><Icon name="close"/></button>
      <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-[#fff0e3] text-brand"><Icon name="user" size={22}/></div>
      <div className="text-[10px] font-black uppercase tracking-[.2em] text-brand">Thành viên CineVerse</div><h2 id="login-title" className="mt-2 text-2xl font-black">Chào mừng trở lại</h2><p className="mt-2 text-sm leading-6 text-muted">Đăng nhập để lưu ưu đãi, tích điểm và tiếp tục đặt vé.</p>
      <form className="mt-6 space-y-4" onSubmit={submit}><label className="block text-xs font-extrabold">Email hoặc số điện thoại<input required className="mt-2 h-12 w-full rounded-xl border border-line px-4 text-sm outline-none focus:border-brand" placeholder="Nhập email hoặc số điện thoại"/></label><label className="block text-xs font-extrabold">Mật khẩu<input required type="password" className="mt-2 h-12 w-full rounded-xl border border-line px-4 text-sm outline-none focus:border-brand" placeholder="Nhập mật khẩu"/></label><button className="h-12 w-full rounded-xl bg-brand text-sm font-black text-white hover:bg-brand-dark">ĐĂNG NHẬP</button></form>
      <div className="mt-4 text-center text-xs text-muted">Chưa có tài khoản? <button onClick={() => toast('Đăng ký sẽ mở khi dịch vụ tài khoản được cấu hình.')} className="font-black text-brand">Đăng ký ngay</button></div>
    </section>
  </div>
}

function Header({ path }: { path: string }) {
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [query, setQuery] = useState('')
  useEffect(() => {
    const openLogin = () => setLoginOpen(true)
    window.addEventListener('cine-login', openLogin)
    return () => window.removeEventListener('cine-login', openLogin)
  }, [])
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    navigate('/search?q=' + encodeURIComponent(query.trim()))
    setMobileOpen(false)
  }
  return <>
    <div className="hidden bg-[#09090c] text-[10px] font-bold text-white/65 md:block"><div className="container-page flex h-8 items-center justify-between"><span>Đắm chìm trong từng khoảnh khắc điện ảnh</span><div className="flex items-center gap-5"><Link to="/support" className="hover:text-white">Trợ giúp</Link><a href="tel:19002224" className="hover:text-white">Hotline 1900 2224</a><Link to="/careers" className="hover:text-white">Tuyển dụng</Link></div></div></div>
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#111114]/95 text-white shadow-[0_8px_30px_-20px_#000] backdrop-blur-xl">
      <div className="container-page flex h-[74px] items-center gap-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="CineVerse trang chủ"><span className="grid size-10 place-items-center rounded-xl bg-brand shadow-lg shadow-orange-500/20"><Icon name="film" size={22}/></span><span className="leading-none"><strong className="block text-lg font-black tracking-[.12em]">CINEVERSE</strong><span className="mt-1 block text-[8px] font-bold tracking-[.25em] text-white/50">CINEMA · CULTURE · TICKETS</span></span></Link>
        <nav className="hidden flex-1 items-center justify-center gap-1 xl:flex" aria-label="Điều hướng chính">{navItems.map((item) => <div key={item.label} className="group relative"><Link to={item.to} className={'inline-flex h-[74px] items-center gap-1 px-3 text-xs font-extrabold transition hover:text-orange-300 ' + ((path === item.to || path.startsWith(item.to + '/')) ? 'text-orange-300' : 'text-white/80')}>{item.label}{item.children && <Icon name="chevron" size={12} className="rotate-90 opacity-60"/>}</Link>{item.children && <div className="invisible absolute left-0 top-[66px] w-56 translate-y-2 rounded-2xl border border-white/10 bg-[#1b1b20] p-2 opacity-0 shadow-2xl transition group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">{item.children.map(([label, to]) => <Link key={to} to={to} className="block rounded-xl px-3 py-2.5 text-xs font-bold text-white/70 hover:bg-white/5 hover:text-white">{label}</Link>)}</div>}</div>)}</nav>
        <form onSubmit={search} className="hidden h-10 min-w-36 max-w-48 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 xl:flex"><Icon name="search" size={16} className="text-white/50"/><input value={query} onChange={(e) => setQuery(e.target.value)} className="w-full bg-transparent text-xs outline-none placeholder:text-white/40" placeholder="Tìm phim, diễn viên..." aria-label="Tìm kiếm"/></form>
        <button onClick={() => setLoginOpen(true)} className="hidden items-center gap-2 rounded-xl px-2 py-2 text-xs font-extrabold text-white/75 hover:bg-white/5 hover:text-white md:flex"><span className="grid size-8 place-items-center rounded-full border border-white/15"><Icon name="user" size={16}/></span><span className="hidden 2xl:block">Tài khoản</span></button>
        <Link to="/booking" className="hidden h-10 items-center gap-2 rounded-xl bg-brand px-4 text-xs font-black text-white shadow-lg shadow-orange-500/20 transition hover:bg-brand-dark sm:inline-flex"><Icon name="ticket" size={16}/> ĐẶT VÉ</Link>
        <IconButton name="search" label="Tìm kiếm" onClick={() => navigate('/search')} className="ml-auto text-white xl:hidden"/>
        <IconButton name={mobileOpen ? 'close' : 'menu'} label={mobileOpen ? 'Đóng menu' : 'Mở menu'} onClick={() => setMobileOpen((v) => !v)} className="text-white xl:hidden"/>
      </div>
      {mobileOpen && <div className="border-t border-white/10 bg-[#17171b] px-5 pb-5 pt-3 xl:hidden"><form onSubmit={search} className="mb-3 flex h-11 items-center gap-2 rounded-xl border border-white/10 px-3"><Icon name="search" size={16}/><input value={query} onChange={(e) => setQuery(e.target.value)} className="w-full bg-transparent text-sm outline-none" placeholder="Tìm phim, diễn viên..."/></form><div className="grid gap-1 sm:grid-cols-2">{navItems.map((item) => <Link key={item.label} to={item.to} onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-3 text-sm font-extrabold hover:bg-white/5">{item.label}</Link>)}<Link to="/booking" onClick={() => setMobileOpen(false)} className="rounded-xl bg-brand px-3 py-3 text-sm font-black">Đặt vé trực tuyến</Link><button onClick={() => { setLoginOpen(true); setMobileOpen(false) }} className="rounded-xl px-3 py-3 text-left text-sm font-extrabold hover:bg-white/5">Tài khoản thành viên</button></div></div>}
    </header>
    {loginOpen && <LoginDialog onClose={() => setLoginOpen(false)}/>}
  </>
}

function Footer() {
  const groups = [
    { title: 'Giới thiệu', links: [['Về chúng tôi', '/about'], ['Điều khoản sử dụng', '/legal/terms'], ['Quy chế hoạt động', '/legal/operation'], ['Chính sách bảo mật', '/legal/privacy']] },
    { title: 'Góc điện ảnh', links: [['Phim đang chiếu', '/movies/now-showing'], ['Bình luận phim', '/reviews'], ['Blog điện ảnh', '/blog'], ['Phim hay tháng', '/movies/monthly']] },
    { title: 'Hỗ trợ', links: [['Câu hỏi thường gặp', '/support'], ['Góp ý', '/feedback'], ['Rạp / Giá vé', '/cinemas'], ['Tuyển dụng', '/careers']] },
  ]
  return <footer className="mt-20 bg-[#111114] text-white"><div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
    <div><Link to="/" className="inline-flex items-center gap-2.5"><span className="grid size-10 place-items-center rounded-xl bg-brand"><Icon name="film" size={22}/></span><strong className="text-lg font-black tracking-[.12em]">CINEVERSE</strong></Link><p className="mt-4 max-w-xs text-xs leading-6 text-white/50">Nơi mỗi câu chuyện mở ra một thế giới. Khám phá phim mới, đặt vé và tận hưởng trải nghiệm điện ảnh trọn vẹn.</p><div className="mt-5 flex gap-2"><span className="grid size-9 place-items-center rounded-full bg-white/5 text-xs font-black">f</span><span className="grid size-9 place-items-center rounded-full bg-white/5 text-xs font-black">▶</span><span className="grid size-9 place-items-center rounded-full bg-white/5 text-xs font-black">◎</span></div></div>
    {groups.map((group) => <div key={group.title}><h3 className="text-xs font-black uppercase tracking-[.18em] text-white">{group.title}</h3><ul className="mt-4 space-y-3">{group.links.map(([label, to]) => <li key={to}><Link to={to} className="text-xs font-semibold text-white/55 transition hover:text-orange-300">{label}</Link></li>)}</ul></div>)}
    <div className="md:col-span-4 md:border-t md:border-white/10 md:pt-6"><div className="flex flex-wrap items-center justify-between gap-4 text-[10px] text-white/40"><span>© 2026 CineVerse Cinema. Trải nghiệm điện ảnh dành cho mọi người.</span><span className="flex flex-wrap gap-4"><a href="tel:19002224">1900 2224</a><a href="mailto:hotro@cineverse.vn">hotro@cineverse.vn</a><Link to="/legal/privacy">Quyền riêng tư</Link></span></div></div>
  </div></footer>
}

export function SiteLayout({ path, children }: { path: string; children: ReactNode }) {
  const navigate = useNavigate()
  return <div className="min-h-screen bg-[#f7f7f8] text-ink"><Header path={path}/><main className="min-h-[65vh]">{children}</main><Footer/><button onClick={() => navigate('/booking')} className="fixed bottom-5 right-5 z-30 grid size-14 place-items-center rounded-2xl bg-brand text-white shadow-xl shadow-orange-500/30 transition hover:-translate-y-1 hover:bg-brand-dark sm:hidden" aria-label="Đặt vé"><Icon name="ticket" size={22}/></button></div>
}

export function CareersLayout({ children }: { children: ReactNode }) {
  const toast = useToast()
  return <div className="min-h-screen bg-[#f5f5f7] text-[#25272c]"><header className="border-b border-[#e5e5e9] bg-white"><div className="container-page flex min-h-[76px] items-center justify-between gap-4"><Link to="/careers" className="flex items-center gap-2 text-xl font-black"><span className="grid size-10 place-items-center rounded-lg bg-[#202c54] text-white">CV</span><span>CineVerse <small className="block text-[9px] font-bold uppercase tracking-[.2em] text-muted">Careers</small></span></Link><nav className="hidden gap-6 text-xs font-extrabold md:flex"><a href="#jobs">Việc làm</a><a href="#about">Về chúng tôi</a><a href="#contact">Liên hệ</a></nav><button onClick={() => toast('Liên kết ứng tuyển sẽ được cấu hình theo cổng tuyển dụng.')} className="rounded-lg bg-[#202c54] px-4 py-3 text-xs font-black text-white">NỘP HỒ SƠ <Icon name="external" size={13} className="ml-1 inline"/></button></div></header><main>{children}</main><footer id="contact" className="mt-16 bg-[#202c54] py-8 text-center text-xs text-white/70">CineVerse Careers · Cơ hội nghề nghiệp trong ngành điện ảnh</footer></div>
}

export function PaymentLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-[#f2f3f5] text-[#292a30]"><header className="border-b border-[#e3e4e7] bg-white"><div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5"><Link to="/" className="flex items-center gap-2 font-black"><span className="grid size-9 place-items-center rounded-xl bg-brand text-white"><Icon name="film"/></span>CineVerse <span className="font-normal text-muted">×</span> <span className="text-[#a51568]">MoMo</span></Link><span className="text-xs font-bold text-muted">Thanh toán an toàn</span></div></header><main className="px-4 py-8">{children}</main><footer className="pb-8 text-center text-[11px] text-muted">Hỗ trợ khách hàng: 1900 54 54 41 · hotro@momo.vn</footer></div>
}

