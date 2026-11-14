import { useEffect, useState } from 'react'
import { useNavigate } from '../components'
import { HeroCarousel } from '../components/HeroCarousel'
import { CinemaSchedule } from '../components/CinemaSchedule'
import { publicApi } from '../api/public-api'
import { listAllCatalogContent, listAllCatalogMovies, listAllVenues } from '../api/catalog-data'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'
import { CinemaContentBody, type CinemaContent } from './cinema-content'

export { MovieListPage } from './movie-listing'
export { MovieDetailPage } from './movie-details'
export { CinemaSchedule as Showtimes } from '../components/CinemaSchedule'

export function CinemaDetailPage({ slug }: { slug: string }) {
  const navigate = useNavigate()
  const venueApi = useApiResource('cinema-detail:' + slug, () => publicApi.cinema.getVenue(slug).then(({ data }) => data))
  const venuesApi = useApiResource('cinema-venues', listAllVenues)
  const moviesApi = useApiResource('cinema-movies', () => listAllCatalogMovies({ releaseStatus: 'now_showing' }))
  const contentApi = useApiResource('cinema-editorial', () => listAllCatalogContent('service', true).then(items => items as CinemaContent[]))
  const [movieSlug, setMovieSlug] = useState('')
  useEffect(() => { if (!movieSlug && moviesApi.status === 'ready') setMovieSlug(moviesApi.data[0]?.slug ?? '') }, [movieSlug, moviesApi.status, moviesApi.data])
  if (venueApi.status !== 'ready') return <main className="container-page min-h-[50vh] py-12"><ApiResourceMessage state={venueApi} /></main>

  const venue = venueApi.data
  const profile = contentApi.data?.find(item => item.slug === 'cinema-info-' + slug)
  const pricing = contentApi.data?.find(item => item.slug === 'cinema-prices-' + slug)
  const venues = venuesApi.data ?? []
  const movies = moviesApi.data ?? []
  const sameCity = venues.filter((item) => item.city.slug === venue.city.slug)
  const phoneContact = venue.contacts.find((contact) => contact.kind === 'phone')?.value
  const phone = venue.phone ?? (typeof phoneContact === 'string' ? phoneContact : undefined)
  return <>
    {venue.gallery.length > 0 && <div className="cinema-hero pt-6"><HeroCarousel images={venue.gallery.map((image) => ({ src: image.url, alt: image.alt }))} /></div>}
    <div className="container-page flex flex-wrap items-center justify-between gap-8 py-14">
      <div><h1 className="text-[22px] font-semibold">{venue.name}</h1><p className="mt-5 text-sm"><span className="text-muted">Địa chỉ: </span>{venue.address}{phone && <><br /><span className="text-muted">Hotline: </span><a href={'tel:' + phone}>{phone}</a></>}</p></div>
      <div className="flex gap-4">
        <select aria-label="Thành phố" className="ui-input max-w-48" value={venue.city.slug} onChange={(event) => { const next = venues.find((item) => item.city.slug === event.target.value); if (next) navigate('/cinemas/' + next.slug) }}>
          {[...new Map(venues.map((item) => [item.city.slug, item.city.name])).entries()].map(([citySlug, cityName]) => <option key={citySlug} value={citySlug}>{cityName}</option>)}
        </select>
        <select aria-label="Rạp chiếu" className="ui-input max-w-56" value={slug} onChange={(event) => navigate('/cinemas/' + event.target.value)}>{sameCity.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select>
      </div>
    </div>
    <div className="bg-[#f4f4f4] py-14"><section className="container-page bg-white p-4">
      <h2 className="section-title">Phim đang chiếu</h2>
      <ApiResourceMessage state={moviesApi} isEmpty={moviesApi.status === 'ready' && movies.length === 0} />
      <div className="my-7 flex gap-8 overflow-x-auto border-b-2 border-blue-600 pb-4">{movies.map((item) => <button key={item.slug} onClick={() => setMovieSlug(item.slug)} aria-pressed={movieSlug === item.slug} className="w-[163px] shrink-0 text-center">{item.artwork.poster && <img src={item.artwork.poster} alt={item.title} className="aspect-[2/3] w-full rounded object-cover" />}<span className="mt-3 block text-sm text-[#34445d]">{item.title}</span></button>)}</div>
      {movieSlug && <CinemaSchedule movie={movieSlug} cinemaOnly={slug} />}
    </section></div>
    <div className="bg-[#f7f7f7] pb-8"><section className="container-page grid gap-8 bg-white p-4 md:grid-cols-2">
      <div><h2 className="section-title">Giá vé</h2><div className="my-6"><ApiResourceMessage state={contentApi} />{pricing ? <CinemaContentBody value={pricing.bodyMarkdown} /> : contentApi.status === 'ready' && <p className="text-sm leading-6">Giá vé được xác định theo suất chiếu và hạng ghế. Giá cuối cùng sẽ hiển thị trong báo giá trước khi giữ chỗ.</p>}</div></div>
      <div><h2 className="section-title">Thông tin chi tiết</h2><div className="mt-4 space-y-4 text-sm leading-6"><p>{venue.address}{phone && <><br />{phone}</>}</p><a href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${venue.name} ${venue.address}`)} target="_blank" rel="noreferrer">Xem vị trí trên bản đồ</a>
        {venue.facilities.length > 0 && <div><h3 className="font-semibold">Tiện ích</h3><ul className="mt-2 list-inside list-disc">{venue.facilities.map((facility) => <li key={String(facility.slug)}>{String(facility.name)}</li>)}</ul></div>}
        {venue.auditoriums.length > 0 && <div><h3 className="font-semibold">Phòng chiếu</h3><ul className="mt-2 list-inside list-disc">{venue.auditoriums.map((auditorium, index) => <li key={String(auditorium.id ?? index)}>{String(auditorium.name ?? auditorium.code ?? 'Phòng chiếu')}</li>)}</ul></div>}
        {venue.contacts.length > 0 && <div><h3 className="font-semibold">Liên hệ</h3><ul className="mt-2 list-inside list-disc">{venue.contacts.map((contact, index) => <li key={index}>{String(contact.kind)}: {String(contact.value)}</li>)}</ul></div>}
        {profile && <CinemaContentBody value={profile.bodyMarkdown} />}
      </div></div>
    </section></div>
  </>
}
