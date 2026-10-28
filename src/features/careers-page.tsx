import { useState } from 'react'
import { Button, Link } from '../components'
import { Dialog } from '../components/Dialog'
const jobs = [
  {
    title: 'Cộng tác viên phục vụ bán thời gian (Guest Service Part-time)',
    city: 'Toàn Quốc',
    type: 'Part-time',
    category: 'Dịch vụ khách hàng',
  },
  {
    title: 'Giám Sát Hoạt Động Rạp Chiếu Phim (Cinema Operation Supervisor) – Rạp Galaxy Yên Hoà',
    city: 'Hà Nội',
    type: 'Full-Time',
    category: 'Quản lý hoạt động Rạp',
  },
  {
    title:
      'Mystery Shopper Part Time – Khách Hàng Ẩn Danh Bán Thời Gian Tạm Thời (Khu Vực Bến Tre)',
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
  const [filters, setFilters] = useState({ query: '', city: '', category: '' })
  const [page, setPage] = useState(1)
  const [slide, setSlide] = useState(0)
  const [notice, setNotice] = useState('')
  const [advanced, setAdvanced] = useState(false)
  const [type, setType] = useState('')
  const visible = jobs.filter(
    (j) =>
      j.title.toLocaleLowerCase().includes(filters.query.toLocaleLowerCase()) &&
      (!filters.city || j.city === filters.city) &&
      (!filters.category || j.category === filters.category) &&
      (!type || j.type === type),
  )
  return (
    <div className="min-h-screen bg-[#f1f1f1] text-[#444]">
      <header className="bg-white">
        <div className="mx-auto flex max-w-[1170px] flex-wrap items-center justify-between gap-5 px-4 py-3">
          <Link to="/" aria-label="Về Galaxy Cinema">
            <img
              src="/assets/reference/tuyendung-daotao-galaxystudio-vn-647280f7.png"
              alt="Galaxy Studio"
              className="h-[66px] w-auto"
            />
          </Link>
          <nav className="flex flex-wrap gap-6 text-sm font-semibold sm:gap-12">
            <button
              onClick={() => setNotice('Thông tin giới thiệu tuyển dụng chưa có trong bản demo.')}
            >
              About us
            </button>
            <a href="#jobs">Jobs</a>
            <Link to="/feedback">Feedback</Link>
            <Link to="/feedback">Contact Us</Link>
            <button
              onClick={() =>
                setNotice(
                  'Chức năng nộp hồ sơ chưa được kết nối. Bản demo không thu thập hồ sơ ứng viên.',
                )
              }
            >
              Nộp hồ sơ
            </button>
          </nav>
        </div>
      </header>
      <main>
        <div className="relative">
          <img
            src={
              '/assets/reference/' + ['careers-cinema-interior.png', 'test-3-8f664018.png'][slide]
            }
            alt="Không gian Galaxy CineX"
            className="aspect-[1440/630] w-full object-cover"
          />
          <button
            aria-label="Ảnh trước"
            onClick={() => setSlide(1 - slide)}
            className="absolute left-5 top-1/2 bg-black/40 px-3 py-2 text-white"
          >
            ❮
          </button>
          <button
            aria-label="Ảnh tiếp theo"
            onClick={() => setSlide(1 - slide)}
            className="absolute right-5 top-1/2 bg-black/40 px-3 py-2 text-white"
          >
            ❯
          </button>
        </div>
        <section
          id="jobs"
          className="mx-auto my-12 max-w-[1170px] rounded bg-white p-4 sm:p-[35px] sm:pt-4"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setFilters({ query, city, category })
              setPage(1)
            }}
            className="bg-[#999] p-4"
          >
            <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_164px]">
              <input
                aria-label="Từ khóa công việc"
                placeholder="Nhập từ khóa"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="ui-input !rounded !py-4"
              />
              <select
                aria-label="Vị trí"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="ui-input"
              >
                <option value="">Vị trí</option>
                {['Toàn Quốc', 'Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'Bến Tre'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select
                aria-label="Ngành nghề"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="ui-input"
              >
                <option value="">Ngành nghề</option>
                {[...new Set(jobs.map((j) => j.category))].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <button className="rounded bg-[#2ba656] px-5 py-4 text-sm font-bold uppercase tracking-wider text-white">
                ⌕ Tìm kiếm
              </button>
            </div>
            <div className="mt-4 flex flex-wrap justify-between gap-3 text-xs text-white">
              <strong>Từ Khóa Thịnh Hành:</strong>
              {[
                'Guest Service Part-time',
                'Giám sát hoạt động rạp chiếu phim',
                'Kỹ thuật Rạp – Technical on-site',
              ].map((q) => (
                <button
                  type="button"
                  key={q}
                  onClick={() => {
                    setQuery(q)
                    setFilters({ query: q, city: '', category: '' })
                    setPage(1)
                  }}
                  className="italic uppercase"
                >
                  {q}
                </button>
              ))}
              <button type="button" aria-expanded={advanced} onClick={() => setAdvanced(!advanced)}>
                Tìm kiếm nâng cao
              </button>
            </div>
            {advanced && (
              <select
                aria-label="Loại công việc"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="ui-input mt-4"
              >
                <option value="">Tất cả</option>
                <option>Part-time</option>
                <option>Full-Time</option>
              </select>
            )}
          </form>
          <h1 className="mt-8 border-b py-4 text-center text-sm font-semibold uppercase tracking-wider text-[#2585ce]">
            Featured jobs
          </h1>
          {page === 1 ? (
            visible.map((j, i) => (
              <article
                data-testid="career-job"
                key={j.title}
                className="flex flex-wrap items-center justify-between gap-4 border-b px-3 py-7"
              >
                <div>
                  <button
                    className="text-left font-semibold hover:text-blue-600"
                    onClick={() =>
                      setNotice(j.title + ' — Chi tiết vị trí và ứng tuyển chưa có trong bản demo.')
                    }
                  >
                    {j.title}
                  </button>
                  <p className="mt-3 text-sm text-gray-500">
                    {j.city}　 ·　
                    {['3 năm', '59 giây', '3 tuần', '3 tuần', '2 tháng', '2 tháng'][i]} cách đây
                  </p>
                </div>
                <span className="rounded border border-[#2ba656] px-4 py-2 text-xs text-[#2ba656]">
                  {j.type}
                </span>
              </article>
            ))
          ) : (
            <p role="status" className="py-12 text-center">
              Trang này chưa có dữ liệu tuyển dụng.
            </p>
          )}
          {page === 1 && !visible.length && (
            <p role="status" className="py-12 text-center">
              Không có công việc phù hợp.
            </p>
          )}
          <div className="my-7 text-center">
            <button
              onClick={() => {
                setFilters({ query: '', city: '', category: '' })
                setQuery('')
                setCity('')
                setCategory('')
                setType('')
                setPage(1)
              }}
              className="text-sm text-blue-600"
            >
              Tất cả các công việc
            </button>
          </div>
          <nav aria-label="Phân trang tuyển dụng" className="flex justify-center gap-3">
            {[1, 2].map((n) => (
              <button
                key={n}
                onClick={() => setPage(n)}
                aria-current={page === n ? 'page' : undefined}
                className={'border px-4 py-2 ' + (page === n ? 'bg-[#2ba656] text-white' : '')}
              >
                {n}
              </button>
            ))}
          </nav>
        </section>
      </main>
      {notice && (
        <Dialog title="Tuyển dụng" onClose={() => setNotice('')}>
          <p className="my-5 leading-7">{notice}</p>
          <Button onClick={() => setNotice('')}>Đóng</Button>
        </Dialog>
      )}
    </div>
  )
}
