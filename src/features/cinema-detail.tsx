import { useState } from 'react'
import { Link, useNavigate } from '../components'
import { HeroCarousel } from '../components/HeroCarousel'
import { AgeBadge, RatingBadge } from '../components/CinemaControls'
import { publicApi, type MovieDto, type ScheduleDto } from '../api/public-api'
import { listAllCatalogContent, listAllCatalogMovies, listAllSchedules, listAllVenues } from '../api/catalog-data'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'
import { CinemaContentBody, mediaUrls, splitAttribution, type CinemaContent } from './cinema-content'

export function CinemaDetailPage({ slug }: { slug: string }) {
  const navigate = useNavigate()
  const venueApi = useApiResource('cinema-detail:' + slug, () => publicApi.cinema.getVenue(slug).then(({ data }) => data))
  const venuesApi = useApiResource('cinema-venues', listAllVenues)
  const contentApi = useApiResource('cinema-editorial', () => listAllCatalogContent('service', true).then((items) => items as CinemaContent[]))
  if (venueApi.status !== 'ready') return <main className="container-page min-h-[50vh] py-12"><ApiResourceMessage state={venueApi} /></main>

  const venue = venueApi.data
  const profile = contentApi.data?.find((item) => item.slug === 'cinema-info-' + slug)
  const pricing = contentApi.data?.find((item) => item.slug === 'cinema-prices-' + slug)
  const venues = venuesApi.data ?? []
  const sameCity = venues.filter((item) => item.city.slug === venue.city.slug)
  const phoneContact = venue.contacts.find((contact) => contact.kind === 'phone')?.value
  const phone = venue.phone ?? (typeof phoneContact === 'string' ? phoneContact : undefined)
  const gallery = venue.gallery.length
    ? venue.gallery.map((image) => ({ src: image.url, alt: image.alt }))
    : mediaUrls(profile, 'still').map((src, index) => ({ src, alt: `${venue.name} - ảnh ${index + 1}` }))
  const description = splitAttribution(profile?.bodyMarkdown)
  const priceTables = mediaUrls(pricing, 'still')
  const priceNotes = splitAttribution(pricing?.bodyMarkdown)
  const mapQuery = encodeURIComponent(`${venue.name}, ${venue.address}`)

  return <>
    {gallery.length > 0 && <div className="cinema-hero pt-6"><HeroCarousel images={gallery} label={'Hình ảnh ' + venue.name} /></div>}
    <div className="container-page flex flex-wrap items-center justify-between gap-6 py-10 md:py-14">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold">{venue.name}</h1>
        <p className="mt-5 text-sm leading-6"><span className="text-muted">Địa chỉ: </span>{venue.address}
          {phone && <><br /><span className="text-muted">Hotline: </span><a href={'tel:' + phone.replace(/\s/g, '')} className="text-[#034ea2]">{formatPhone(phone)}</a></>}</p>
      </div>
      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:gap-4">
        <select aria-label="Thành phố" className="ui-input sm:w-48" value={venue.city.slug} onChange={(event) => { const next = venues.find((item) => item.city.slug === event.target.value); if (next) navigate('/cinemas/' + next.slug) }}>
          {[...new Map(venues.map((item) => [item.city.slug, item.city.name])).entries()].map(([citySlug, cityName]) => <option key={citySlug} value={citySlug}>{cityName}</option>)}
        </select>
        <select aria-label="Rạp chiếu" className="ui-input sm:w-56" value={slug} onChange={(event) => navigate('/cinemas/' + event.target.value)}>
          {(sameCity.length ? sameCity : [venue]).map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
        </select>
      </div>
    </div>

    <div className="bg-[#f4f4f4] py-10 md:py-14">
      <CinemaMovies venueSlug={slug} venueName={venue.name} city={venue.city.name} />
    </div>

    <div className="bg-[#f4f4f4] pb-12">
      <section className="container-page grid gap-10 bg-white p-4 md:grid-cols-2 md:p-6">
        <div className="min-w-0">
          <h2 className="section-title">Giá vé</h2>
          <div className="mt-6 space-y-5">
            <ApiResourceMessage state={contentApi} />
            {priceTables.map((src, index) => <a key={src} href={src} target="_blank" rel="noreferrer" className="block">
              <img src={src} alt={`Bảng giá vé ${venue.name}${priceTables.length > 1 ? ` (${index + 1})` : ''}`} loading="lazy" className="w-full rounded" />
            </a>)}
            {priceNotes.body && (priceTables.length
              ? <details className="rounded border border-line p-4 text-sm"><summary className="cursor-pointer font-semibold">Điều kiện và lưu ý về giá vé</summary><div className="mt-3"><CinemaContentBody value={priceNotes.body} /></div></details>
              : <CinemaContentBody value={priceNotes.body} />)}
            {contentApi.status === 'ready' && !pricing && <p className="text-sm leading-6">Giá vé được xác định theo suất chiếu và hạng ghế. Giá cuối cùng sẽ hiển thị trong báo giá trước khi giữ chỗ.</p>}
          </div>
        </div>
        <div className="min-w-0">
          <h2 className="section-title">Thông tin chi tiết</h2>
          <div className="mt-6 space-y-5">
            <p className="text-base leading-7"><span className="text-muted">Địa chỉ: </span>{venue.address}
              {phone && <><br /><span className="text-muted">Số điện thoại: </span>{formatPhone(phone)}</>}</p>
            <div className="relative overflow-hidden rounded bg-gray-100">
              <iframe title={'Bản đồ ' + venue.name} src={`https://maps.google.com/maps?q=${mapQuery}&hl=vi&z=16&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="block aspect-[2/1] w-full border-0" />
            </div>
            <a href={'https://www.google.com/maps/search/?api=1&query=' + mapQuery} target="_blank" rel="noreferrer" className="inline-block text-sm text-[#034ea2] underline">Mở trong Google Maps</a>
            {description.body && <CinemaContentBody value={description.body} className="text-justify text-sm leading-6 text-[#4a4a4a]" />}
            {description.sources.length > 0 && <p className="text-xs text-muted">Nguồn: {description.sources.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer" className="underline">{index ? ', ' : ''}CineVerse Cinema</a>)}</p>}
          </div>
        </div>
      </section>
    </div>
  </>
}

function CinemaMovies({ venueSlug, venueName, city }: { venueSlug: string; venueName: string; city: string }) {
  const dates = nextDates()
  const [date, setDate] = useState(dates[0]!.value)
  const [selected, setSelected] = useState('')
  const moviesApi = useApiResource('cinema-movies', () => listAllCatalogMovies({ releaseStatus: 'now_showing' }))
  const sessionsApi = useApiResource(`cinema-sessions:${venueSlug}:${date}`, () => listAllSchedules({ date, venueSlug }))
  const sessions = sessionsApi.data ?? []
  const catalog = new Map((moviesApi.data ?? []).map((movie) => [movie.slug, movie]))
  const scheduled = [...new Set(sessions.map((session) => session.movieId))].map((movieSlug) => catalog.get(movieSlug) ?? fallbackMovie(movieSlug))
  const nowShowing = moviesApi.data ?? []
  const showing = scheduled.length ? scheduled : nowShowing.slice(0, 12)
  const active = scheduled.some((movie) => movie.slug === selected) ? selected : ''
  const ready = sessionsApi.status === 'ready'

  return <section className="container-page bg-white p-4 md:p-6" aria-labelledby="cinema-movies-title">
    <h2 id="cinema-movies-title" className="section-title">Phim</h2>
    <div role="tablist" aria-label="Ngày chiếu" className="mt-6 flex gap-1 overflow-x-auto border-b-2 border-[#034ea2] pb-4">
      {dates.map((option) => <button key={option.value} role="tab" aria-selected={date === option.value} onClick={() => { setDate(option.value); setSelected('') }}
        className={'min-w-[88px] shrink-0 rounded px-4 py-2 text-sm md:min-w-[112px] ' + (date === option.value ? 'bg-[#034ea2] text-white' : 'text-[#333] hover:text-[#034ea2]')}>
        <span className="block">{option.label}</span><span className="mt-1 block">{option.display}</span>
      </button>)}
    </div>
    <div className="mt-6">
      <ApiResourceMessage state={sessionsApi} />
      {ready && !scheduled.length && <p className="mb-6 rounded bg-[#f7f7f7] px-4 py-3 text-sm text-muted">Rạp chưa có suất chiếu được công bố cho ngày này. Các phim đang chiếu bên dưới mở trang chi tiết phim.</p>}
      {ready && <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
        {showing.map((movie) => {
          const poster = <>
            <span className="relative block aspect-[2/3] overflow-hidden rounded bg-gray-100">
              {movie.artwork.poster ? <img src={movie.artwork.poster} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" /> : <span className="grid h-full place-items-center text-sm text-muted">Ảnh đang cập nhật</span>}
              <span className="pointer-events-none absolute bottom-3 right-0 flex flex-col items-end gap-2"><RatingBadge score={movie.score} /><span className="pr-2"><AgeBadge age={movie.age} /></span></span>
            </span>
            <span className="mt-3 block text-center text-sm leading-6 text-[#333]">{movie.title}</span>
          </>
          return scheduled.length
            ? <button key={movie.slug} type="button" aria-pressed={active === movie.slug} aria-controls="cinema-showtimes" onClick={() => setSelected(active === movie.slug ? '' : movie.slug)} className={'group block text-left ' + (active === movie.slug ? 'outline outline-2 outline-offset-4 outline-[#034ea2]' : '')}>{poster}</button>
            : <Link key={movie.slug} to={'/movies/' + movie.slug} className="group block">{poster}</Link>
        })}
      </div>}
      {ready && !scheduled.length && nowShowing.length > showing.length && <Link to="/movies/now-showing" className="more-link">Xem thêm phim đang chiếu ›</Link>}
      {active && <Showtimes id="cinema-showtimes" movie={catalog.get(active) ?? fallbackMovie(active)} sessions={sessions.filter((session) => session.movieId === active)} venueSlug={venueSlug} venueName={venueName} city={city} date={date} />}
    </div>
  </section>
}

function Showtimes({ id, movie, sessions, venueSlug, venueName, city, date }: { id: string; movie: MovieDto; sessions: ScheduleDto[]; venueSlug: string; venueName: string; city: string; date: string }) {
  const formats = [...new Set(sessions.map((session) => session.format))]
  return <div id={id} className="mt-8 border-t border-line pt-6">
    <h3 className="font-semibold">{movie.title} <span className="font-normal text-muted">· {venueName}</span></h3>
    {formats.map((format) => <div key={format} className="mt-4 flex flex-wrap items-center gap-3">
      <span className="w-32 text-sm uppercase">{format}</span>
      {sessions.filter((session) => session.format === format).sort((a, b) => a.time.localeCompare(b.time)).map((session) => <Link key={session.id}
        to={'/booking?' + new URLSearchParams({ movie: movie.slug, cinema: venueSlug, city, day: date, time: session.time, sessionId: session.id })}
        className="rounded border border-[#ccc] px-5 py-2 text-sm hover:border-brand hover:text-brand">{session.time}</Link>)}
    </div>)}
  </div>
}

function fallbackMovie(slug: string): MovieDto {
  return { slug, title: slug.replace(/-/g, ' '), artwork: { poster: null, landscape: null, hero: null }, locale: 'vi', genres: [] }
}

function formatPhone(value: string): string {
  return /^1900\d{4}$/.test(value) ? `${value.slice(0, 4)} ${value.slice(4)}` : value
}

function nextDates(): Array<{ value: string; label: string; display: string }> {
  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date()
    date.setDate(date.getDate() + offset)
    const day = String(date.getDate()).padStart(2, '0')
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'long' }).format(date)
    return {
      value: `${date.getFullYear()}-${month}-${day}`,
      label: offset === 0 ? 'Hôm nay' : weekday.charAt(0).toUpperCase() + weekday.slice(1),
      display: `${day}/${month}`,
    }
  })
}
