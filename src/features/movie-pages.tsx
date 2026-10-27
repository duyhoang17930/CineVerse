import { useState } from 'react'
import { Button, Link } from '../components'
import { movies, cinemas, routeSlug } from '../data'
import { ContentLayout, Dialog, Gallery, reference, EditorialContent } from './reference'

export function MovieListPage({ kind }: { kind: 'now' | 'coming' | 'imax' }) {
  const [query, setQuery] = useState('')
  const cards = reference(kind === 'now' ? 44 : kind === 'coming' ? 35 : 8).cards
  return (
    <div className="container-page py-10">
      <nav className="mb-8 flex flex-wrap items-center gap-6">
        <h1 className="section-title">Phim</h1>
        {[
          ['now', 'Đang chiếu', 'now-showing'],
          ['coming', 'Sắp chiếu', 'coming-soon'],
          ['imax', 'Phim IMAX', 'imax'],
        ].map(([id, label, path]) => (
          <Link
            key={id}
            to={'/movies/' + path}
            className={
              'border-b-2 py-3 ' +
              (id === kind
                ? 'border-[#034ea2] font-bold text-[#034ea2]'
                : 'border-transparent text-muted')
            }
          >
            {label}
          </Link>
        ))}
      </nav>
      <input
        aria-label="Tìm phim"
        placeholder="Tìm phim…"
        className="ui-input mb-6 max-w-sm"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-x-6 gap-y-9 md:grid-cols-4">
        {cards
          .filter((c) => c.title.toLowerCase().includes(query.toLowerCase()))
          .map((c) => (
            <article key={c.path}>
              <Link to={c.path}>
                {c.image && (
                  <img
                    src={c.image}
                    alt={c.title}
                    className="aspect-[2/3] w-full rounded object-cover"
                  />
                )}
                <h2 className="mt-3 font-bold">{c.title}</h2>
              </Link>
              <Link
                to={kind === 'now' ? '/booking?movie=' + c.path.split('/').pop() : c.path}
                className="mt-2 inline-block text-sm text-brand"
              >
                {kind === 'now' ? 'Mua vé' : 'Xem chi tiết'} →
              </Link>
            </article>
          ))}
      </div>
      {!cards.some((c) => c.title.toLowerCase().includes(query.toLowerCase())) && (
        <p>Không tìm thấy phim.</p>
      )}
    </div>
  )
}

export function Showtimes({ movie, cinemaOnly }: { movie: string; cinemaOnly?: string }) {
  const [city, setCity] = useState('Tất cả')
  const [day, setDay] = useState('27/10/2026')
  const venues = cinemas.filter(
    (c) => (city === 'Tất cả' || c.city === city) && (!cinemaOnly || c.slug === cinemaOnly),
  )
  return (
    <section className="my-8">
      <h2 className="section-title">Lịch chiếu</h2>
      <div className="my-5 flex flex-wrap gap-3">
        <select
          aria-label="Khu vực lịch chiếu"
          className="ui-input !w-auto"
          value={city}
          onChange={(e) => setCity(e.target.value)}
        >
          {['Tất cả', ...new Set(cinemas.map((c) => c.city))].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        {['27/10/2026', '28/10/2026', '29/10/2026'].map((d) => (
          <button
            key={d}
            onClick={() => setDay(d)}
            className={
              'rounded border px-3 py-2 text-sm ' + (d === day ? 'bg-[#034ea2] text-white' : '')
            }
          >
            {d}
          </button>
        ))}
      </div>
      {venues.map((c) => (
        <div key={c.slug} className="mb-5 border border-line">
          <h3 className="bg-gray-100 p-4 font-bold">{c.name}</h3>
          <p className="px-4 pt-3 text-xs text-muted">2D phụ đề · Suất chiếu mẫu</p>
          <div className="flex flex-wrap gap-3 p-4">
            {['13:15', '15:40', '18:20', '20:45', '22:30'].map((time) => (
              <Link
                key={time}
                to={
                  '/booking?' +
                  new URLSearchParams({ movie, city: c.city, cinema: c.slug, day, time }).toString()
                }
                className="rounded border border-line px-4 py-2 text-sm hover:border-brand hover:text-brand"
              >
                {time}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}

export function MovieDetailPage({ slug }: { slug: string }) {
  const [trailer, setTrailer] = useState(false)
  const [rating, setRating] = useState(0)
  const library = slug === 'cua-lai-vo-bau' || slug === 'cu-lai-vo-bau'
  const data = reference(library ? 48 : 49)
  const movie = movies.find((m) => m.slug === slug || (library && m.slug === 'cua-lai-vo-bau'))
  const card = [5, 35, 44, 8]
    .flatMap((i) => reference(i).cards)
    .find((c) => c.path.replace(/\/$/, '').endsWith('/' + slug))
  const media = [21, 41].flatMap((i) => reference(i).media).find((m) => routeSlug(m.alt) === slug)
  const title = library ? 'Cua Lại Vợ Bầu' : movie?.title || card?.title || media?.alt
  if (!title)
    return (
      <ContentLayout>
        <h1 className="section-title">Chưa có thông tin phim</h1>
        <Link to="/movies/library">Về thư viện phim</Link>
      </ContentLayout>
    )
  const poster = movie?.poster || card?.image || media?.src
  const captured = library || slug === 'an-mang-karaoke'
  return (
    <ContentLayout>
      <div className="grid gap-6 sm:grid-cols-[210px_1fr]">
        <div>
          {poster && <img src={poster} alt={title} className="mx-auto w-52 rounded" />}
          <Button className="mt-4 w-full" onClick={() => setTrailer(true)}>
            ▶ Xem trailer
          </Button>
        </div>
        <div>
          <h1 className="text-3xl font-bold">{title}</h1>
          {movie && (
            <>
              <p className="my-4 text-sm text-muted">
                ◷ {library ? 102 : movie.duration} phút · {library ? '12/02/2021' : movie.release}
              </p>
              <p className="my-4 text-xl text-amber-500">
                ★ {movie.score} <span className="text-xs text-muted">Điểm tham khảo</span>
              </p>
              <dl className="space-y-3 text-sm">
                <div>Quốc gia: {movie.country}</div>
                <div>Thể loại: {movie.genres.join(', ')}</div>
                <div>Đạo diễn: {movie.director}</div>
                <div>Diễn viên: {movie.cast.join(', ')}</div>
              </dl>
            </>
          )}
          <label className="ui-label mt-6">
            Đánh giá của bạn
            <select
              className="ui-input"
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
            >
              <option value={0}>Chọn điểm</option>
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1} / 10
                </option>
              ))}
            </select>
          </label>
          {rating > 0 && (
            <p className="mt-2 text-sm text-brand">
              Đã ghi nhận đánh giá trên giao diện: {rating}/10
            </p>
          )}
        </div>
      </div>
      <h2 className="section-title my-8">Nội dung phim</h2>
      {captured ? (
        <EditorialContent blocks={data.documents[0] || []} />
      ) : (
        <p className="leading-7">
          {card?.text || 'Thông tin chi tiết chưa có trong bản thiết kế được cung cấp.'}
        </p>
      )}
      {library ? (
        <>
          <h2 className="section-title mt-8">Hình trong phim</h2>
          <Gallery images={data.media.filter((m) => m.alt === 'Img Actor')} title={title} />
          <div className="my-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {data.media
              .filter((m) =>
                ['Trấn Thành', 'Ninh Dương Lan Ngọc', 'Khả Như', 'Hữu Châu'].includes(m.alt),
              )
              .map((m) => (
                <Link key={m.src} to={'/people/actors/' + routeSlug(m.alt)}>
                  <img src={m.src} alt={m.alt} className="aspect-square w-full object-cover" />
                  <h3 className="mt-2 text-sm font-bold">{m.alt}</h3>
                </Link>
              ))}
          </div>
          {['Tình tiết bên lề', 'Bình luận phim', 'Bài viết liên quan'].map((k) => (
            <section key={k} className="my-8">
              <EditorialContent blocks={data.sections[k] || []} />
            </section>
          ))}
        </>
      ) : movie?.status === 'now-showing' ? (
        <Showtimes movie={slug} />
      ) : (
        <p className="my-8 rounded bg-blue-50 p-5">Phim chưa mở bán vé.</p>
      )}
      {trailer && (
        <Dialog title={'Trailer · ' + title} onClose={() => setTrailer(false)} wide>
          <div className="grid min-h-64 place-items-center bg-black p-8 text-center text-white">
            <div>
              <p className="text-4xl">▷</p>
              <p className="mt-4">Video trailer không được lưu trong bộ giao diện.</p>
              <p className="mt-2 text-sm text-gray-400">
                Khu vực trình chiếu sẵn sàng nhận nguồn video từ dịch vụ nội dung.
              </p>
            </div>
          </div>
        </Dialog>
      )}
    </ContentLayout>
  )
}

export function CinemaDetailPage({ slug }: { slug: string }) {
  const cinema = cinemas.find((c) => c.slug === slug) || cinemas[0]
  const index = slug.includes('nguyen-du') ? 23 : slug.includes('sala') ? 24 : 25
  const data = reference(index)
  return (
    <div className="container-page py-10">
      <h1 className="section-title">{cinema.name}</h1>
      <p className="my-4 text-sm">
        {cinema.address} · {cinema.phone}
      </p>
      <Gallery
        images={data.media.filter((m) => /^https.*galaxy-(nguyen-du|sala|aeon)/i.test(m.alt))}
        title={cinema.name}
      />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_350px]">
        <div>
          {movies
            .filter((m) => m.status === 'now-showing')
            .slice(0, 6)
            .map((m) => (
              <section key={m.slug}>
                <Link to={'/movies/' + m.slug} className="text-xl font-bold">
                  {m.title}
                </Link>
                <Showtimes movie={m.slug} cinemaOnly={cinema.slug} />
              </section>
            ))}
        </div>
        <aside>
          <EditorialContent blocks={data.sections['Giá vé'] || []} />
          <h2 className="section-title my-6">Thông tin chi tiết</h2>
          {data.documents.map((d, i) => (
            <EditorialContent key={i} blocks={d} />
          ))}
        </aside>
      </div>
    </div>
  )
}
