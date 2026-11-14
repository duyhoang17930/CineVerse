import { useRef, useState } from 'react'
import { Link } from '../components'
import { HeroCarousel, type HeroSlide } from '../components/HeroCarousel'
import { QuickBooking } from '../components/QuickBooking'
import { MoviePoster } from '../components/MoviePoster'
import { listAllCatalogContent, listAllCatalogMovies } from '../api/catalog-data'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'
import { AppDownloadSection, CinemaIntroduction } from './home-content'

type ContentCard = {
  slug: string
  title: string
  summary?: string | null
  category?: string | null
  sourceMedia?: Array<{ kind: string; url: string }>
}

function cardImage(item: ContentCard): string | null {
  return item.sourceMedia?.find((media) => media.kind === 'cover' || media.kind === 'landscape')?.url ?? null
}

export function HomePage() {
  const [tab, setTab] = useState('now_showing')
  const [editorial, setEditorial] = useState<'reviews' | 'blog'>('reviews')
  const carousel = useRef<HTMLDivElement>(null)
  const movieResource = useApiResource('home-movies:' + tab, async () => {
    const query =
      tab === 'imax'
        ? { genre: 'imax' }
        : { releaseStatus: tab }
    return listAllCatalogMovies(query)
  })
  const contentResource = useApiResource('home-editorial-and-promotions', () =>
    listAllCatalogContent('article').then((rows) => rows as ContentCard[]),
  )
  const movies = movieResource.data ?? []
  const entries = contentResource.data ?? []
  const articles = entries.filter((entry) => entry.category === editorial && cardImage(entry))
  const promotions = entries.filter((entry) => entry.category === 'promotion')
  // Banners, like CineVerse's: current promotions first, then the newest released films. Each slide
  // opens its page. Independent of the movie tab below.
  const heroMovies = useApiResource('home-hero-movies', () =>
    listAllCatalogMovies({ releaseStatus: 'now_showing' }),
  )
  const today = new Date().toISOString().slice(0, 10)
  const heroImages: HeroSlide[] = [
    ...promotions
      .filter((entry) => cardImage(entry))
      .slice(0, 6)
      .map((entry) => ({
        src: cardImage(entry)!,
        alt: entry.title,
        href: '/promotions/' + entry.slug,
      })),
    ...(heroMovies.data ?? [])
      .filter((movie) => (movie.releaseDate ?? '') <= today)
      .filter((movie) => movie.artwork.hero || movie.artwork.landscape)
      .sort((left, right) => (right.releaseDate ?? '').localeCompare(left.releaseDate ?? ''))
      .slice(0, 4)
      .map((movie) => ({
        src: movie.artwork.hero ?? movie.artwork.landscape!,
        alt: movie.title,
        href: '/movies/' + movie.slug,
      })),
  ]

  return (
    <>
      <div className="pt-7">
        {heroImages.length ? (
          <HeroCarousel images={heroImages} autoplay />
        ) : (
          <div className="container-page py-6">
            <ApiResourceMessage state={movieResource} />
            <ApiResourceMessage state={contentResource} />
          </div>
        )}
      </div>
      <QuickBooking />
      <section className="container-page py-14">
        <nav className="mb-10 flex flex-wrap items-center gap-7" aria-label="Danh mục phim">
          <h1 className="section-title">Phim</h1>
          {[
            ['now_showing', 'Đang chiếu'],
            ['coming_soon', 'Sắp chiếu'],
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
        </nav>
        <ApiResourceMessage state={movieResource} isEmpty={movieResource.status === 'ready' && !movies.length} />
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-4">
          {movies.slice(0, 8).map((movie) => (
            <MoviePoster key={movie.slug} movie={movie} />
          ))}
        </div>
        <Link to={tab === 'imax' ? '/movies/imax' : tab === 'now_showing' ? '/movies/now-showing' : '/movies/coming-soon'} className="more-link">
          Xem thêm ›
        </Link>
      </section>
      <section className="border-y-4 border-gray-100 py-12">
        <div className="container-page">
          <div className="mb-8 flex flex-wrap items-center gap-7">
            <h2 className="section-title">Góc điện ảnh</h2>
            {(['reviews', 'blog'] as const).map((kind) => (
              <button
                key={kind}
                onClick={() => setEditorial(kind)}
                aria-pressed={editorial === kind}
                className={editorial === kind ? 'text-[#034ea2]' : 'text-muted'}
              >
                {kind === 'reviews' ? 'Bình luận phim' : 'Blog điện ảnh'}
              </button>
            ))}
          </div>
          <ApiResourceMessage state={contentResource} isEmpty={contentResource.status === 'ready' && !articles.length} />
          <div className="grid gap-7 md:grid-cols-2">
            {articles.slice(0, 4).map((item, index) => (
              <article key={item.slug} className={index === 0 ? 'md:row-span-3' : 'flex gap-5'}>
                <Link to={`/${editorial}/${item.slug}`} className={index === 0 ? 'block' : 'w-2/5 shrink-0'}>
                  <img src={cardImage(item)!} alt={item.title} className="aspect-[3/2] w-full rounded object-cover" />
                </Link>
                <div>
                  <Link to={`/${editorial}/${item.slug}`} className="mt-3 block font-semibold leading-6">
                    {item.title}
                  </Link>
                  {item.summary && <p className="mt-2 line-clamp-3 text-sm text-muted">{item.summary}</p>}
                </div>
              </article>
            ))}
          </div>
          <Link to={`/${editorial}`} className="more-link">Xem thêm ›</Link>
        </div>
      </section>
      <section className="container-page py-12">
        <div className="mb-8 flex items-center justify-between">
          <h2 className="section-title">Tin khuyến mãi</h2>
          <div>
            <button aria-label="Ưu đãi trước" className="size-10" onClick={() => carousel.current?.scrollBy({ left: -600, behavior: 'smooth' })}>‹</button>
            <button aria-label="Ưu đãi tiếp theo" className="size-10" onClick={() => carousel.current?.scrollBy({ left: 600, behavior: 'smooth' })}>›</button>
          </div>
        </div>
        <ApiResourceMessage state={contentResource} isEmpty={contentResource.status === 'ready' && !promotions.length} />
        <div ref={carousel} className="flex snap-x gap-6 overflow-x-auto scrollbar-none">
          {promotions.map((offer) => (
            <Link key={offer.slug} to={'/promotions/' + offer.slug} className="w-[75%] shrink-0 snap-start md:w-[calc((100%-72px)/4)]">
              {cardImage(offer) ? (
                <img src={cardImage(offer)!} alt={offer.title} className="aspect-[255/148] w-full rounded object-cover" />
              ) : (
                <div className="grid aspect-[255/148] place-items-center rounded bg-gray-100 p-4 text-center text-sm font-semibold">{offer.title}</div>
              )}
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
