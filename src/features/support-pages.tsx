import { useEffect, useState, type FormEvent } from 'react'
import { Link } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import { cinemaDetails } from '../fixtures/cinemas'
import { nowShowing } from '../fixtures/movies'
import { MoviePoster } from '../components/MoviePoster'
import { faqItems } from './faq-content'
export function CinemaDirectoryPage() {
  const [city, setCity] = useState('')
  return (
    <div className="container-page py-10">
      <h1 className="section-title">Rạp / Giá vé</h1>
      <select
        aria-label="Khu vực rạp"
        value={city}
        onChange={(e) => setCity(e.target.value)}
        className="ui-input my-6 max-w-xs"
      >
        <option value="">Tất cả khu vực</option>
        <option>TP Hồ Chí Minh</option>
        <option>Đà Nẵng</option>
      </select>
      <div className="grid gap-6 md:grid-cols-3">
        {cinemaDetails
          .filter((c) => !city || c.city === city)
          .map((c) => (
            <Link key={c.slug} to={'/cinemas/' + c.slug}>
              <img
                src={'/assets/reference/' + c.gallery[0]}
                alt={c.name}
                className="aspect-video w-full rounded object-cover"
              />
              <h2 className="my-4 text-xl font-semibold">{c.name}</h2>
              <p className="text-sm leading-6">{c.address}</p>
            </Link>
          ))}
      </div>
    </div>
  )
}
function SupportTabs({ active }: { active: string }) {
  return (
    <nav aria-label="Hỗ trợ" className="my-7 flex gap-5 border-b text-sm font-semibold">
      {[
        ['Tuyển dụng', '/careers'],
        ['Góp ý', '/feedback'],
        ['Giải đáp', '/support'],
      ].map(([label, path]) => (
        <Link
          key={path}
          to={path}
          className={
            'border-b-2 pb-3 ' +
            (path === active ? 'border-blue-700 text-blue-700' : 'border-transparent text-gray-400')
          }
          aria-current={path === active ? 'page' : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
export function SupportPage() {
  const [open, setOpen] = useState('')
  const [more, setMore] = useState(false)
  return (
    <EditorialLayout>
      <nav className="mb-7 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / Giải đáp
      </nav>
      <h1 className="section-title">Hỗ trợ</h1>
      <SupportTabs active="/support" />
      <div className="space-y-3">
        {faqItems.map((q) => (
          <section key={q.id} data-testid="faq">
            <button
              className="flex w-full items-center justify-between gap-5 rounded bg-[#f7f7f7] p-4 text-left text-sm font-semibold"
              aria-expanded={open === q.id}
              aria-controls={'faq-' + q.id}
              onClick={() => setOpen(open === q.id ? '' : q.id)}
            >
              {q.question}
              <span>{open === q.id ? '−' : '+'}</span>
            </button>
            {open === q.id && (
              <div id={'faq-' + q.id} className="authored-prose px-5">
                {q.answer}
              </div>
            )}
          </section>
        ))}
      </div>
      <div className="mt-6 text-center">
        <button
          onClick={() => setMore(true)}
          className="rounded border border-brand px-8 py-2 text-sm text-brand"
        >
          Xem thêm
        </button>
        {more && (
          <p role="status" className="mt-4 text-sm text-muted">
            Các câu hỏi khác đang cập nhật.
          </p>
        )}
      </div>
    </EditorialLayout>
  )
}
export function FeedbackPage() {
  const [state, setState] = useState<'idle' | 'pending' | 'demo'>('idle')
  const [error, setError] = useState('')
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (!String(f.get('name')).trim() || !String(f.get('message')).trim()) {
      setError('Vui lòng nhập họ tên và nội dung góp ý.')
      return
    }
    setError('')
    setState('pending')
    await new Promise((r) => setTimeout(r, 500))
    setState('demo')
  }
  return (
    <EditorialLayout>
      <nav className="mb-7 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / Góp Ý
      </nav>
      <h1 className="section-title">Góp Ý</h1>
      <SupportTabs active="/feedback" />
      <h2 className="my-8 text-xl font-semibold">Góp ý</h2>
      <p className="text-sm leading-7">
        HOTLINE hỗ trợ:{' '}
        <a className="font-semibold text-blue-700" href="tel:19002224">
          19002224 (9:00 - 22:00)
        </a>
        <br />
        Email:{' '}
        <a className="font-semibold text-blue-700" href="mailto:hotro@galaxystudio.vn">
          hotro@galaxystudio.vn
        </a>
      </p>
      <form onSubmit={submit} className="mt-7">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ['name', 'Họ và tên', 'text'],
            ['email', 'Email', 'email'],
            ['phone', 'Số điện thoại', 'tel'],
          ].map(([name, label, type]) => (
            <label key={name} className="text-[10px]">
              {label}
              <input
                required
                name={name}
                type={type}
                pattern={name === 'phone' ? '[+0-9 ()-]{8,20}' : undefined}
                placeholder={label}
                className="ui-input mt-2 !py-2 text-sm"
              />
            </label>
          ))}
        </div>
        <textarea
          aria-label="Nội dung"
          name="message"
          placeholder="Nội dung"
          required
          rows={6}
          className="ui-input mt-4 text-sm"
        />
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="mt-4 text-right">
          <button
            type="submit"
            disabled={state === 'pending'}
            className="rounded border border-brand px-12 py-3 text-sm text-brand disabled:opacity-50"
          >
            {state === 'pending' ? 'Đang xử lý…' : 'Gửi góp ý'}
          </button>
        </div>
        {state === 'demo' && (
          <p role="status" className="mt-5 rounded bg-blue-50 p-4 text-sm">
            Đã kiểm tra góp ý trong bản demo. Nội dung chưa được gửi ra ngoài.
          </p>
        )}
      </form>
    </EditorialLayout>
  )
}
export function SearchPage({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery)
  const [submitted, setSubmitted] = useState(initialQuery)
  const [captured, setCaptured] = useState(
    () => new URLSearchParams(location.search).get('scenario') === 'empty',
  )
  useEffect(() => {
    setQuery(initialQuery)
    setSubmitted(initialQuery)
    setCaptured(new URLSearchParams(location.search).get('scenario') === 'empty')
  }, [initialQuery])
  const movies = captured
    ? []
    : nowShowing.filter(
        (m) => submitted && m.title.toLocaleLowerCase().includes(submitted.toLocaleLowerCase()),
      )
  return (
    <div className="mx-auto min-h-[230px] w-[min(900px,calc(100%-40px))] py-7">
      {captured && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setCaptured(false)
            setSubmitted(query)
          }}
          className="flex border-b border-gray-200"
        >
          <input
            aria-label="Từ khóa tìm kiếm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 py-3 text-sm outline-none"
          />
          <button
            type="button"
            aria-label="Xóa từ khóa"
            onClick={() => {
              setQuery('')
              setSubmitted('')
            }}
            className="px-4 text-xl text-gray-400"
          >
            ×
          </button>
        </form>
      )}
      <h1 className="mt-4 text-sm">
        {movies.length} Kết quả tìm kiếm cho từ khoá : {submitted}
      </h1>
      {!captured && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            setSubmitted(query)
          }}
          className="my-8 flex max-w-xl gap-3"
        >
          <input
            aria-label="Từ khóa tìm kiếm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="ui-input"
          />
          <button className="shrink-0 rounded bg-brand px-5 text-white">Tìm kiếm</button>
        </form>
      )}
      <div className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
        {movies.map((m) => (
          <MoviePoster key={m.slug} movie={m} />
        ))}
      </div>
    </div>
  )
}
