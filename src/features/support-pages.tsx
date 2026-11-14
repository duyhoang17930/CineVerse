import { useEffect, useState, type FormEvent } from 'react'
import { Link } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import { MoviePoster } from '../components/MoviePoster'
import { createIdempotencyKey, publicApi } from '../api/public-api'
import { listAllCatalogContent, listAllVenues, listCatalogContentDetails, searchAllCatalogMovies } from '../api/catalog-data'
import { coverImage, type CinemaContent } from './cinema-content'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'
import { customerErrorMessage } from '../api/customer-errors'
export function CinemaDirectoryPage() {
  const [city, setCity] = useState('')
  const api = useApiResource(
    'cinema-directory',
    async () => {
      const [venues, profiles] = await Promise.all([
        listAllVenues(),
        listAllCatalogContent('service').then((items) => items as CinemaContent[]),
      ])
      const details = await Promise.all(
        venues.map((venue) => publicApi.cinema.getVenue(venue.slug)),
      )
      return details.map(({ data }) => ({
        slug: data.slug,
        name: data.name,
        city: data.city.name,
        address: data.address,
        cover:
          data.gallery[0]?.url ??
          coverImage(profiles.find((item) => item.slug === 'cinema-info-' + data.slug)),
      }))
    },
  )
  const cards = api.data ?? []
  const cities = [...new Set(cards.map((venue) => venue.city))]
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
        {cities.map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
      <ApiResourceMessage state={api} isEmpty={api.status === 'ready' && cards.length === 0} />
      <div className="grid gap-6 md:grid-cols-3">
        {cards
          .filter((venue) => !city || venue.city === city)
          .map((c) => (
            <Link key={c.slug} to={'/cinemas/' + c.slug}>
              {c.cover && (
                <img
                  src={c.cover}
                  alt={c.name}
                  className="aspect-video w-full rounded object-cover"
                />
              )}
              <h2 className="my-4 text-xl font-semibold">{c.name}</h2>
              <p className="text-sm leading-6">{c.address || c.city}</p>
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
  const faq = useApiResource('published-faq', () =>
    listCatalogContentDetails('faq').then((data) =>
      data as Array<{ slug: string; title: string; bodyMarkdown: string }>,
    ),
  )
  const questions = faq.data ?? []
  return (
    <EditorialLayout>
      <nav className="mb-7 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / Giải đáp
      </nav>
      <h1 className="section-title">Hỗ trợ</h1>
      <SupportTabs active="/support" />
      <ApiResourceMessage state={faq} isEmpty={faq.status === 'ready' && questions.length === 0} empty="Chưa có câu hỏi được công bố." />
      <div className="space-y-3">
        {questions.map((q) => (
          <section key={q.slug} data-testid="faq">
            <button
              className="flex w-full items-center justify-between gap-5 rounded bg-[#f7f7f7] p-4 text-left text-sm font-semibold"
              aria-expanded={open === q.slug}
              aria-controls={'faq-' + q.slug}
              onClick={() => setOpen(open === q.slug ? '' : q.slug)}
            >
              {q.title}
              <span>{open === q.slug ? '−' : '+'}</span>
            </button>
            {open === q.slug && (
              <div id={'faq-' + q.slug} className="authored-prose px-5">
                {q.bodyMarkdown.split(/\n\s*\n/).map((part, index) => (
                  <p key={index} className="whitespace-pre-wrap">{part.replace(/^[-*]\s+/gm, '• ')}</p>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </EditorialLayout>
  )
}
export function FeedbackPage() {
  const [state, setState] = useState<'idle' | 'pending' | 'sent'>('idle')
  const [error, setError] = useState('')
  const contact = useApiResource('contact-info', () =>
    publicApi.catalog.getContent('service', 'contact-info').then(({ data }) => data as { bodyMarkdown?: string }),
  )
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    if (!String(f.get('name')).trim() || !String(f.get('message')).trim()) {
      setError('Vui lòng nhập họ tên và nội dung góp ý.')
      return
    }
    setError('')
    setState('pending')
    try {
      await publicApi.support.submitCase(
        {
          name: String(f.get('name')).trim(),
          email: String(f.get('email')).trim(),
          phone: String(f.get('phone')).trim() || undefined,
          message: String(f.get('message')).trim(),
          consentAccepted: true,
          website: String(f.get('website') ?? ''),
        },
        createIdempotencyKey(),
      )
      setState('sent')
    } catch (cause) {
      setError(customerErrorMessage(cause, 'Không thể gửi góp ý lúc này. Vui lòng thử lại.'))
      setState('idle')
    }
  }
  return (
    <EditorialLayout>
      <nav className="mb-7 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / Góp Ý
      </nav>
      <h1 className="section-title">Góp Ý</h1>
      <SupportTabs active="/feedback" />
      <h2 className="my-8 text-xl font-semibold">Góp ý</h2>
      <ApiResourceMessage state={contact} />
      {contact.data?.bodyMarkdown && <p className="text-sm leading-7">{contact.data.bodyMarkdown}</p>}
      <form onSubmit={submit} className="mt-7">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ['name', 'Họ và tên', 'text'],
            ['email', 'Email', 'email'],
            ['phone', 'Số điện thoại', 'tel'],
          ].map(([name, label, type]) => (
            <label key={name} className="text-sm font-semibold">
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
        <label className="mt-4 flex items-start gap-3 text-sm leading-6">
          <input className="mt-1" name="consent" type="checkbox" required />
          <span>Tôi đồng ý với <Link className="text-brand underline" to="/legal/privacy">chính sách bảo mật</Link> khi gửi góp ý này.</span>
        </label>
        <input
          aria-hidden="true"
          autoComplete="off"
          className="absolute -left-[10000px]"
          name="website"
          tabIndex={-1}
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
        {state === 'sent' && (
          <p role="status" className="mt-5 rounded bg-blue-50 p-4 text-sm">
            Góp ý đã được tiếp nhận.
          </p>
        )}
      </form>
    </EditorialLayout>
  )
}
/** Lower-case and strip Vietnamese diacritics, so "Trai" and "Trại" compare equal. */
function foldSearchText(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()
}

/** The API matches title and synopsis; titles containing the query are shown first. */
function rankByTitle<T extends { title: string }>(movies: T[], query: string): T[] {
  const folded = foldSearchText(query.trim())
  const rank = (movie: T) => {
    const title = foldSearchText(movie.title)
    return title.startsWith(folded) ? 0 : title.includes(folded) ? 1 : 2
  }
  return [...movies].sort((a, b) => rank(a) - rank(b))
}

export function SearchPage({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery)
  const [submitted, setSubmitted] = useState(initialQuery)
  useEffect(() => { setQuery(initialQuery); setSubmitted(initialQuery) }, [initialQuery])
  const api = useApiResource(
    'movie-search:' + submitted,
    async () =>
      submitted.trim().length < 2
        ? []
        : rankByTitle(await searchAllCatalogMovies({ q: submitted }), submitted),
  )
  const movies = api.data ?? []
  return (
    <div className="mx-auto min-h-[230px] w-[min(900px,calc(100%-40px))] py-7">
      <h1 className="mt-4 text-sm">
        {movies.length} Kết quả tìm kiếm cho từ khoá : {submitted}
      </h1>
      <form onSubmit={(e) => { e.preventDefault(); setSubmitted(query) }} className="my-8 flex max-w-xl gap-3">
        <input aria-label="Từ khóa tìm kiếm" value={query} onChange={(e) => setQuery(e.target.value)} className="ui-input" />
        <button className="shrink-0 rounded bg-brand px-5 text-white">Tìm kiếm</button>
      </form>
      {submitted.trim().length >= 2 && <ApiResourceMessage state={api} isEmpty={api.status === 'ready' && movies.length === 0} />}
      <div className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
        {movies.map((m) => (
          <MoviePoster key={m.slug} movie={m} />
        ))}
      </div>
    </div>
  )
}
