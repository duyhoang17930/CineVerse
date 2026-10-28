import { nowShowing, homeBanners } from '../fixtures/movies'
import { useState } from 'react'
import { Button, Link, useNavigate } from '../components'
import { bookingVenues as cinemas } from '../fixtures/booking'
import { Gallery, reference } from './reference'
export function HomePage() {
  const [tab, setTab] = useState(44)
  const [movie, setMovie] = useState('')
  const [cinema, setCinema] = useState('')
  const [day, setDay] = useState('')
  const [time, setTime] = useState('')
  const navigate = useNavigate()
  const authoredCards = nowShowing.map((movie) => ({
    path: '/movies/' + movie.slug,
    title: movie.title,
    image: movie.artwork.poster,
  }))
  const cards = tab === 44 ? authoredCards : reference(tab).cards
  const venue = cinemas.find((c) => c.slug === cinema)
  const banners = homeBanners
  return (
    <>
      <div className="mx-auto max-w-[1440px]">
        {' '}
        <Gallery images={banners} title="Phim và sự kiện nổi bật" numbered />
      </div>
      <div className="container-page">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            navigate(
              '/booking?' +
                new URLSearchParams({
                  movie,
                  cinema,
                  day,
                  time,
                  city: venue?.city || '',
                }).toString(),
            )
          }}
          className="my-6 grid gap-3 rounded border border-line bg-white p-5 shadow-lg sm:grid-cols-2 lg:grid-cols-5"
        >
          <select
            required
            aria-label="Phim mua nhanh"
            className="ui-input"
            value={movie}
            onChange={(e) => {
              setMovie(e.target.value)
              setCinema('')
              setDay('')
              setTime('')
            }}
          >
            <option value="">1. Chọn phim</option>
            {authoredCards.map((c) => (
              <option key={c.path} value={c.path.split('/').pop()}>
                {c.title}
              </option>
            ))}
          </select>
          <select
            required
            disabled={!movie}
            aria-label="Rạp mua nhanh"
            className="ui-input"
            value={cinema}
            onChange={(e) => {
              setCinema(e.target.value)
              setDay('')
              setTime('')
            }}
          >
            <option value="">2. Chọn rạp</option>
            {cinemas.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            required
            disabled={!cinema}
            aria-label="Ngày mua nhanh"
            className="ui-input"
            value={day}
            onChange={(e) => {
              setDay(e.target.value)
              setTime('')
            }}
          >
            <option value="">3. Chọn ngày</option>
            {['27/10/2026', '28/10/2026', '29/10/2026'].map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <select
            required
            disabled={!day}
            aria-label="Suất mua nhanh"
            className="ui-input"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          >
            <option value="">4. Chọn suất</option>
            {['13:15', '18:20', '20:45', '22:30'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <Button type="submit">Mua vé nhanh</Button>
        </form>
        <section className="py-10">
          <nav className="mb-8 flex flex-wrap items-center gap-6">
            <h1 className="section-title">Phim</h1>
            {[
              [44, 'Đang chiếu'],
              [35, 'Sắp chiếu'],
              [8, 'Phim IMAX'],
            ].map(([i, label]) => (
              <button
                key={i}
                onClick={() => setTab(Number(i))}
                className={
                  'border-b-2 pb-3 ' +
                  (tab === i ? 'border-[#034ea2] text-[#034ea2]' : 'border-transparent text-muted')
                }
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            {cards.slice(0, 8).map((c) => (
              <Link key={c.path} to={c.path}>
                {c.image && (
                  <img
                    src={c.image}
                    alt={c.title}
                    className="aspect-[2/3] w-full rounded object-cover"
                  />
                )}
                <h2 className="mt-3 font-bold">{c.title}</h2>
              </Link>
            ))}
          </div>
          <Link
            className="mx-auto mt-8 block w-fit rounded border border-brand px-8 py-3 text-brand"
            to={'/movies/' + (tab === 44 ? 'now-showing' : tab === 35 ? 'coming-soon' : 'imax')}
          >
            Xem thêm →
          </Link>
        </section>
        <section className="py-10">
          <h2 className="section-title mb-6">Góc điện ảnh</h2>
          <div className="grid gap-6 md:grid-cols-2">
            {reference(0)
              .cards.slice(0, 4)
              .map((c) => (
                <Link key={c.path} to={c.path} className="flex gap-4">
                  {c.image && <img src={c.image} alt="" className="w-1/3 rounded object-cover" />}
                  <h3 className="font-bold">{c.title}</h3>
                </Link>
              ))}
          </div>
        </section>
        <section className="py-10">
          <h2 className="section-title mb-6">Tin khuyến mãi</h2>
          <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
            {reference(22)
              .media.filter(
                (m) => !['Logo', 'Logo Buy Ticket'].includes(m.alt) && m.alt.length > 20,
              )
              .slice(0, 4)
              .map((m) => (
                <Link key={m.src} to="/promotions">
                  <img src={m.src} alt={m.alt} className="aspect-[3/4] w-full object-cover" />
                </Link>
              ))}
          </div>
        </section>
      </div>
    </>
  )
}
