import { useState } from 'react'
import { Link, useNavigate } from '../components'
import { HeroCarousel } from '../components/HeroCarousel'
import { Dialog } from '../components/Dialog'
import { cinemaDetails } from '../fixtures/cinemas'
import { nowShowing } from '../fixtures/movies'
import { karaokeSessions } from '../fixtures/schedules'
import { NguyenDuInformation, SalaInformation, ThanhKheInformation } from './cinema-information'
export { MovieListPage } from './movie-listing'
export { MovieDetailPage } from './movie-details'
export { CinemaSchedule as Showtimes } from '../components/CinemaSchedule'

export function CinemaDetailPage({ slug }: { slug: string }) {
  const cinema = cinemaDetails.find((c) => c.slug === slug)
  const [day, setDay] = useState(0)
  const [selected, setSelected] = useState('')
  const [zoom, setZoom] = useState('')
  const navigate = useNavigate()
  if (!cinema)
    return (
      <div className="container-page py-16">
        <h1 className="section-title">Thông tin rạp đang cập nhật</h1>
        <Link to="/cinemas/nguyen-du">Xem hệ thống rạp</Link>
      </div>
    )
  const sessions =
    day === 0 ? karaokeSessions.filter((s) => s.cinemaId === slug && s.movieId === selected) : []
  return (
    <>
      <div className="cinema-hero pt-6">
        <HeroCarousel
          key={slug}
          images={cinema.gallery.map((src) => ({
            src: '/assets/reference/' + src,
            alt: cinema.name,
          }))}
        />
      </div>
      <div className="container-page flex flex-wrap items-center justify-between gap-8 py-14">
        <div>
          <h1 className="text-[22px] font-semibold">{cinema.name}</h1>
          <p className="mt-5 text-sm">
            <span className="text-muted">Địa chỉ: </span>
            {cinema.address}
            <br />
            <span className="text-muted">Hotline: </span>
            <a href="tel:19002224">1900 2224</a>
          </p>
        </div>
        <div className="flex gap-4">
          <select
            aria-label="Thành phố"
            className="ui-input max-w-48"
            value={cinema.city}
            onChange={(e) => {
              const c = cinemaDetails.find((v) => v.city === e.target.value)!
              setDay(0)
              setSelected('')
              navigate('/cinemas/' + c.slug)
            }}
          >
            {['TP Hồ Chí Minh', 'Đà Nẵng'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Rạp chiếu"
            className="ui-input max-w-56"
            value={slug}
            onChange={(e) => {
              setDay(0)
              setSelected('')
              navigate('/cinemas/' + e.target.value)
            }}
          >
            {cinemaDetails
              .filter((c) => c.city === cinema.city)
              .map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
          </select>
        </div>
      </div>
      <div className="bg-[#f4f4f4] py-14">
        <section className="container-page bg-white p-4">
          <h2 className="section-title">Phim</h2>
          <div className="my-7 flex justify-center gap-2 overflow-x-auto border-b-2 border-blue-600 pb-4">
            {['Hôm nay', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'].map((label, i) => (
              <button
                key={label}
                onClick={() => setDay(i)}
                aria-pressed={day === i}
                className={
                  'min-w-20 rounded px-6 py-3 text-sm ' +
                  (day === i ? 'bg-[#0056b3] text-white' : '')
                }
              >
                {label}
                <span className="mt-3 block">
                  {['27/10', '28/10', '29/10', '30/10', '31/10', '01/11'][i]}
                </span>
              </button>
            ))}
          </div>
          <div className="flex gap-8 overflow-x-auto pb-5">
            {cinema.movies.map((id) => {
              const m = nowShowing.find((m) => m.slug === id)!
              return (
                <button
                  key={id}
                  onClick={() => setSelected(id)}
                  aria-pressed={selected === id}
                  className="w-[163px] shrink-0 text-center"
                  aria-label={m.title}
                  data-testid="cinema-movie"
                >
                  <div className="relative">
                    <img
                      src={m.artwork.poster!}
                      alt={m.title}
                      className="aspect-[2/3] w-full rounded object-cover"
                    />
                    <span className="absolute right-2 bottom-2 rounded bg-brand px-2 py-1 text-white">
                      {m.age}
                    </span>
                    <span className="absolute right-2 bottom-12 text-xl font-semibold text-white">
                      <span className="text-yellow-300">★</span>{' '}
                      {cinema.scoreOverrides?.[id] ?? m.score}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-normal text-[#34445d]">{m.title}</h3>
                </button>
              )
            })}
          </div>
          {selected && (
            <div className="border-t py-6">
              <h3 className="mb-4 font-semibold">
                Suất chiếu · {nowShowing.find((m) => m.slug === selected)?.title}
              </h3>
              {sessions.length ? (
                sessions.map((s) => (
                  <Link
                    className="mr-4 inline-block rounded border px-5 py-2"
                    key={s.id}
                    to={
                      '/booking?' +
                      new URLSearchParams({
                        movie: selected,
                        cinema: slug,
                        day: s.date,
                        time: s.time,
                      })
                    }
                  >
                    {s.time}
                  </Link>
                ))
              ) : (
                <p role="status">Chưa có suất chiếu được cung cấp cho lựa chọn này.</p>
              )}
            </div>
          )}
        </section>
      </div>
      <div className="bg-[#f7f7f7] pb-8">
        <section className="container-page grid gap-8 bg-white p-4 md:grid-cols-2">
          <div>
            <h2 className="section-title">Giá vé</h2>
            {cinema.prices.map((src) => (
              <button
                key={src}
                onClick={() => setZoom(src)}
                aria-label="Phóng to bảng giá"
                className="my-6 block"
              >
                <img
                  src={'/assets/reference/' + src}
                  alt={'Bảng giá ' + cinema.name}
                  className="max-h-[1000px] w-full object-contain"
                />
              </button>
            ))}
          </div>
          <div>
            <h2 className="section-title">Thông tin chi tiết</h2>
            <div className="mt-4 space-y-4 text-sm leading-6">
              <p>
                Địa chỉ: {cinema.address}
                <br />
                Số điện thoại: 1900 2224
              </p>
              <a
                href={
                  'https://www.google.com/maps/search/?api=1&query=' +
                  encodeURIComponent(cinema.name + ' ' + cinema.address)
                }
                target="_blank"
                rel="noreferrer"
                aria-label={'Mở bản đồ ' + cinema.name}
              >
                <img
                  src={
                    '/assets/reference/' +
                    (slug === 'nguyen-du'
                      ? 'nguyen-du'
                      : slug === 'cinex-thiso-mall-sala'
                        ? 'sala'
                        : 'thanh-khe') +
                    '-map-preview.png'
                  }
                  alt={'Bản đồ vị trí ' + cinema.name}
                  className="my-4 w-full"
                />
              </a>
              {slug === 'nguyen-du' ? (
                <NguyenDuInformation />
              ) : slug === 'cinex-thiso-mall-sala' ? (
                <SalaInformation />
              ) : (
                <ThanhKheInformation />
              )}
            </div>
          </div>
        </section>
      </div>
      {zoom && (
        <Dialog title={'Giá vé ' + cinema.name} onClose={() => setZoom('')} wide>
          <img src={'/assets/reference/' + zoom} alt="Bảng giá vé" className="w-full" />
        </Dialog>
      )}
    </>
  )
}
