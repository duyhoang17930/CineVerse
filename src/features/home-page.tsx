import { useRef, useState } from 'react'
import { Link } from '../components'
import { HeroCarousel } from '../components/HeroCarousel'
import { QuickBooking } from '../components/QuickBooking'
import { MoviePoster } from '../components/MoviePoster'
import { nowShowing, bookingCatalog } from '../fixtures/movies'
import { upcoming, imaxMovies } from '../fixtures/upcoming'
import { heroBanners, reviewHighlights, offers } from '../fixtures/home'
import { AppDownloadSection, CinemaIntroduction } from './home-content'

export function HomePage() {
  const [tab, setTab] = useState('now-showing')
  const [region, setRegion] = useState('Toàn quốc')
  const [editorial, setEditorial] = useState('reviews')
  const carousel = useRef<HTMLDivElement>(null)
  const movies = tab === 'now-showing' ? nowShowing : tab === 'coming-soon' ? upcoming : imaxMovies
  return (
    <>
      <HeroCarousel images={heroBanners} />
      <QuickBooking />
      <section className="container-page py-14">
        <nav className="mb-10 flex flex-wrap items-center gap-7" aria-label="Danh mục phim">
          <h1 className="section-title">Phim</h1>
          {[
            ['now-showing', 'Đang chiếu'],
            ['coming-soon', 'Sắp chiếu'],
            ['imax', 'Phim IMAX'],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              aria-pressed={tab === id}
              className={
                'border-b-2 py-3 text-sm ' +
                (tab === id
                  ? 'border-[#034ea2] font-bold text-[#034ea2]'
                  : 'border-transparent text-muted')
              }
            >
              {label}
            </button>
          ))}
          <select
            className="text-sm text-[#034ea2]"
            aria-label="Khu vực phim"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          >
            <option value="Toàn quốc">◇ Toàn quốc</option>
            <option>Đà Nẵng</option>
          </select>
        </nav>
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-4">
          {movies
            .filter(
              (movie) =>
                region === 'Toàn quốc' || bookingCatalog.some((item) => item.slug === movie.slug),
            )
            .slice(0, 8)
            .map((m) => (
              <MoviePoster key={m.slug} movie={m} />
            ))}
        </div>
        <Link to={'/movies/' + tab} className="more-link">
          Xem thêm ›
        </Link>
      </section>
      <section className="border-y-4 border-gray-100 py-12">
        <div className="container-page">
          <div className="mb-8 flex flex-wrap items-center gap-7">
            <h2 className="section-title">Góc điện ảnh</h2>
            <button
              onClick={() => setEditorial('reviews')}
              aria-pressed={editorial === 'reviews'}
              className={editorial === 'reviews' ? 'text-[#034ea2]' : 'text-muted'}
            >
              Bình luận phim
            </button>
            <button
              onClick={() => setEditorial('blog')}
              aria-pressed={editorial === 'blog'}
              className={editorial === 'blog' ? 'text-[#034ea2]' : 'text-muted'}
            >
              Blog điện ảnh
            </button>
          </div>
          {editorial === 'reviews' ? (
            <div className="grid gap-7 md:grid-cols-2">
              {reviewHighlights.map((item, i) => (
                <article key={item.slug} className={i === 0 ? 'md:row-span-3' : 'flex gap-5'}>
                  <Link
                    to={'/reviews/' + item.slug}
                    className={i === 0 ? 'block' : 'w-2/5 shrink-0'}
                  >
                    <img
                      src={item.image}
                      alt=""
                      className="aspect-[3/2] w-full rounded object-cover"
                    />
                  </Link>
                  <div>
                    <Link
                      to={'/reviews/' + item.slug}
                      className="mt-3 block font-semibold leading-6"
                    >
                      {item.title}
                    </Link>
                    <div className="mt-3 flex gap-3 text-xs">
                      <button
                        className="rounded bg-blue-600 px-2 py-1 text-white"
                        onClick={(e) => {
                          e.currentTarget.textContent = 'Đã thích'
                          e.currentTarget.disabled = true
                        }}
                      >
                        Thích
                      </button>
                      <span className="rounded bg-gray-100 px-2 py-1">◉ {item.views}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              <Link to="/blog/shang-chi-chau-a">
                <img
                  className="aspect-[3/2] w-full rounded object-cover"
                  src="/assets/reference/shang-chi-and-the-ten-rings-sieu-anh-hung-chau-a-can-uoc-bie-e65bad70.webp"
                  alt="Shang Chi"
                />
                <h3 className="mt-3 font-semibold">
                  Shang Chi And The Ten Rings: Siêu Anh Hùng Châu Á Cần Được Biết Đến Nhiều Hơn
                </h3>
              </Link>
              <div className="space-y-6">
                <Link className="block" to="/blog/sneakshow-la-gi">
                  Những Điều Cần Biết Về Sneakshow
                </Link>
                <Link className="block" to="/blog/tony-stark">
                  Tony Stark: Biểu Tượng Bất Diệt Của MCU
                </Link>
                <Link className="block" to="/blog/hanh-trinh-cua-hulk">
                  Hành Trình Của Hulk Trong Vũ Trụ Điện Ảnh Marvel
                </Link>
              </div>
            </div>
          )}
          <Link to={'/' + editorial} className="more-link">
            Xem thêm ›
          </Link>
        </div>
      </section>
      <section className="container-page py-12">
        <div className="mb-8 flex items-center justify-between">
          <h2 className="section-title">Tin khuyến mãi</h2>
          <div>
            <button
              aria-label="Ưu đãi trước"
              className="size-10"
              onClick={() => carousel.current?.scrollBy({ left: -600, behavior: 'smooth' })}
            >
              ‹
            </button>
            <button
              aria-label="Ưu đãi tiếp theo"
              className="size-10"
              onClick={() => carousel.current?.scrollBy({ left: 600, behavior: 'smooth' })}
            >
              ›
            </button>
          </div>
        </div>
        <div ref={carousel} className="flex snap-x gap-6 overflow-x-auto scrollbar-none">
          {offers.map((offer) => (
            <Link
              key={offer.slug}
              to={'/promotions/' + offer.slug}
              className="w-[75%] shrink-0 snap-start md:w-[calc((100%-72px)/4)]"
            >
              <img
                src={offer.image}
                alt=""
                className="aspect-[255/148] w-full rounded object-cover"
              />
              <h3 className="mt-3 text-center text-sm font-semibold">{offer.title}</h3>
            </Link>
          ))}
        </div>
      </section>
      <AppDownloadSection />
      <CinemaIntroduction />
    </>
  )
}
