import { useState } from 'react'
import { Button, Link } from '../components'
import { Dialog, Pagination } from './reference'
const jobs = [
  {
    title: 'Cộng tác viên phục vụ bán thời gian (Guest Service Part-time)',
    city: 'Toàn Quốc',
    type: 'Part-time',
    category: 'Dịch vụ khách hàng',
  },
  {
    title: 'Giám Sát Hoạt Động Rạp Chiếu Phim – Rạp Galaxy Yên Hoà',
    city: 'Hà Nội',
    type: 'Full-Time',
    category: 'Quản lý hoạt động Rạp',
  },
  {
    title: 'Mystery Shopper Part Time – Khách Hàng Ẩn Danh Bán Thời Gian (Bến Tre)',
    city: 'Bến Tre',
    type: 'Part-time',
    category: 'Dịch vụ khách hàng',
  },
  {
    title: 'Nhân Viên Kỹ Thuật – Technical Executive',
    city: 'Hà Nội',
    type: 'Full-Time',
    category: 'Kỹ Thuật',
  },
  {
    title: 'Giám sát hoạt động rạp chiếu Phim Galaxy Cinema Vincom Đan Phượng',
    city: 'Hà Nội',
    type: 'Full-Time',
    category: 'Quản lý hoạt động Rạp',
  },
  {
    title: 'Nhân viên Pha chế Thức uống không cồn (Barista) – Galaxy CineX Hanoi Centre',
    city: 'Hà Nội',
    type: 'Full-Time',
    category: 'Pha chế',
  },
]
export function CareersPage() {
  const [query, setQuery] = useState('')
  const [city, setCity] = useState('')
  const [category, setCategory] = useState('')
  const [type, setType] = useState('')
  const [sort, setSort] = useState('default')
  const [page, setPage] = useState(1)
  const [job, setJob] = useState<(typeof jobs)[number] | null>(null)
  const [applying, setApplying] = useState(false)
  const [saved, setSaved] = useState(false)
  let visible = jobs.filter(
    (j) =>
      j.title.toLowerCase().includes(query.toLowerCase()) &&
      (!city || j.city === city) &&
      (!category || j.category === category) &&
      (!type || j.type === type),
  )
  if (sort === 'name') visible = [...visible].sort((a, b) => a.title.localeCompare(b.title, 'vi'))
  const apply = () => {
    setApplying(true)
    setSaved(false)
  }
  return (
    <div className="min-h-screen bg-[#f7f8fa]">
      <header className="border-b bg-white">
        <div className="container-page flex flex-wrap items-center justify-between gap-5 py-6">
          <Link to="/" className="text-xl font-bold text-[#202c54]">
            CineVerse Careers
          </Link>
          <nav className="flex gap-5 text-sm">
            <a href="#about">About us</a>
            <a href="#jobs">Jobs</a>
            <Link to="/feedback">Feedback</Link>
          </nav>
          <Button onClick={apply}>Nộp hồ sơ</Button>
        </div>
      </header>
      <main>
        <section id="about" className="bg-[#202c54] px-5 py-16 text-center text-white">
          <h1 className="text-3xl font-bold sm:text-5xl">Cơ hội nghề nghiệp</h1>
          <p className="mt-4">Cùng tạo nên trải nghiệm điện ảnh đáng nhớ</p>
        </section>
        <div className="container-page py-10">
          <div className="mb-8 flex gap-3">
            {['', 'Part-time', 'Full-Time'].map((t) => (
              <button
                key={t}
                onClick={() => {
                  setType(t)
                  setPage(1)
                }}
                className={
                  'rounded-full border px-5 py-2 ' +
                  (t === type ? 'bg-[#202c54] text-white' : 'bg-white')
                }
              >
                {t || 'Tất cả'}
              </button>
            ))}
          </div>
          <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
            <aside className="h-fit space-y-5 rounded border border-line bg-white p-5">
              <h2 className="font-bold">Tìm kiếm nâng cao</h2>
              <label className="ui-label">
                Từ khóa
                <input
                  className="ui-input"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setPage(1)
                  }}
                />
              </label>
              <label className="ui-label">
                Vị trí
                <select
                  className="ui-input"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value)
                    setPage(1)
                  }}
                >
                  <option value="">Tất cả địa điểm</option>
                  {[...new Set(jobs.map((j) => j.city))].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="ui-label">
                Ngành nghề
                <select
                  className="ui-input"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value)
                    setPage(1)
                  }}
                >
                  <option value="">Tất cả ngành nghề</option>
                  {[...new Set(jobs.map((j) => j.category))].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <button
                className="text-sm text-brand"
                onClick={() => {
                  setQuery('')
                  setCity('')
                  setCategory('')
                  setType('')
                  setPage(1)
                }}
              >
                Xóa bộ lọc
              </button>
            </aside>
            <section id="jobs">
              <div className="mb-5 flex flex-wrap justify-between gap-3">
                <h2 className="text-xl font-bold">Featured jobs ({visible.length})</h2>
                <select
                  aria-label="Sắp xếp công việc"
                  className="ui-input !w-auto"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="default">Thứ tự nổi bật</option>
                  <option value="name">Tên A–Z</option>
                </select>
              </div>
              <div className="space-y-4">
                {visible.slice((page - 1) * 4, page * 4).map((j) => (
                  <article key={j.title} className="rounded border border-line bg-white p-6">
                    <span className="text-xs text-green-700">{j.type}</span>
                    <h3 className="my-3 font-bold">{j.title}</h3>
                    <p className="text-sm text-muted">
                      {j.city} · {j.category}
                    </p>
                    <button
                      className="mt-4 text-sm font-bold text-[#202c54]"
                      onClick={() => setJob(j)}
                    >
                      Xem chi tiết →
                    </button>
                  </article>
                ))}
              </div>
              {!visible.length && <p className="py-10">Không có công việc phù hợp.</p>}
              <Pagination page={page} total={Math.ceil(visible.length / 4)} onChange={setPage} />
            </section>
          </div>
        </div>
      </main>
      <footer className="bg-[#202c54] p-8 text-center text-sm text-white">
        CineVerse Careers · Cơ hội nghề nghiệp trong ngành điện ảnh
      </footer>
      {job && !applying && (
        <Dialog title={job.title} onClose={() => setJob(null)}>
          <p>
            {job.city} · {job.type}
          </p>
          <p className="my-5 text-sm leading-7">
            Ngành nghề: {job.category}. Mô tả công việc đầy đủ sẽ được cung cấp bởi dịch vụ tuyển
            dụng.
          </p>
          <Button onClick={apply}>Chuẩn bị hồ sơ</Button>
        </Dialog>
      )}
      {applying && (
        <Dialog title="Hồ sơ ứng tuyển" onClose={() => setApplying(false)}>
          {saved ? (
            <div role="status">
              <h2 className="font-bold">Đã tạo bản xem trước hồ sơ</h2>
              <p className="mt-3 text-sm">
                Hồ sơ chưa được gửi. Thông tin chỉ tồn tại trong phiên giao diện này.
              </p>
              <Button className="mt-5" onClick={() => setApplying(false)}>
                Đóng
              </Button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                setSaved(true)
              }}
              className="space-y-4"
            >
              <p className="text-sm">{job?.title || 'Ứng tuyển vị trí phù hợp'}</p>
              <label className="ui-label">
                Họ tên
                <input required autoComplete="name" className="ui-input" />
              </label>
              <label className="ui-label">
                Email
                <input required type="email" autoComplete="email" className="ui-input" />
              </label>
              <label className="ui-label">
                Điện thoại
                <input required type="tel" autoComplete="tel" className="ui-input" />
              </label>
              <label className="ui-label">
                CV (PDF)
                <input required type="file" accept="application/pdf" className="ui-input" />
              </label>
              <label className="ui-label">
                Giới thiệu
                <textarea rows={3} className="ui-input" />
              </label>
              <Button type="submit">Xem trước hồ sơ</Button>
            </form>
          )}
        </Dialog>
      )}
    </div>
  )
}
