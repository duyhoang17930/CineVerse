import { useState } from 'react'
import { useNavigate } from '../components'
import { listAllCatalogMovies, listAllSchedules, listAllVenues } from '../api/catalog-data'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

export function QuickBooking({ sidebar = false }: { sidebar?: boolean }) {
  const [movie, setMovie] = useState('')
  const [cinema, setCinema] = useState('')
  const [day, setDay] = useState('')
  const [session, setSession] = useState('')
  const navigate = useNavigate()
  const moviesApi = useApiResource('quick-movies', async () => {
    return listAllCatalogMovies({ releaseStatus: 'now_showing' })
  })
  const venuesApi = useApiResource('quick-venues', listAllVenues)
  const scheduleApi = useApiResource('quick-schedule:' + movie, async () => {
    if (!movie) return []
    const dates = Array.from({ length: 7 }, (_, offset) => dateAfterToday(offset))
    return (await Promise.all(
      dates.map((date) => listAllSchedules({ movieSlug: movie, date })),
    )).flat()
  }, Boolean(movie))
  const movieOptions = moviesApi.data ?? []
  const venueOptions = (venuesApi.data ?? []).map((venue) => ({
    slug: venue.slug,
    name: venue.name,
    city: venue.city.name,
  }))
  const available = scheduleApi.data ?? []
  const sessionsForCinema = cinema ? available.filter((item) => item.cinemaId === cinema) : available
  const selectedSession = sessionsForCinema.find((item) => item.id === session)

  return (
    <form
      aria-label="Mua vé nhanh"
      className={sidebar ? 'border border-line bg-white' : 'quick-booking'}
      onSubmit={(event) => {
        event.preventDefault()
        if (selectedSession) navigate('/booking?' + new URLSearchParams({ movie, cinema, day, time: selectedSession.time, city: venueOptions.find((venue) => venue.slug === cinema)?.city ?? '', sessionId: selectedSession.id }))
      }}
    >
      {sidebar && <h2 className="bg-[#034ea2] px-5 py-3 text-xl text-white">Mua vé nhanh</h2>}
      {(moviesApi.status !== 'ready' || venuesApi.status !== 'ready') && <div className="px-4"><ApiResourceMessage state={moviesApi.status !== 'ready' ? moviesApi : venuesApi} /></div>}
      <div className={sidebar ? 'space-y-4 p-5' : 'grid items-center gap-2 md:grid-cols-[1.4fr_1.4fr_1fr_1fr_1fr]'}>
        <select required aria-label="Phim mua nhanh" className="ui-input" value={movie} onChange={(event) => { setMovie(event.target.value); setCinema(''); setDay(''); setSession('') }}>
          <option value="">① Chọn phim</option>
          {movieOptions.map((item) => <option key={item.slug} value={item.slug}>{item.title}</option>)}
        </select>
        <select required aria-label="Rạp mua nhanh" disabled={!movie} className="ui-input" value={cinema} onChange={(event) => { setCinema(event.target.value); setDay(''); setSession('') }}>
          <option value="">② Chọn rạp</option>
          {venueOptions.filter((venue) => available.some((schedule) => schedule.cinemaId === venue.slug)).map((venue) => <option key={venue.slug} value={venue.slug}>{venue.name}</option>)}
        </select>
        <select required aria-label="Ngày mua nhanh" disabled={!cinema} className="ui-input" value={day} onChange={(event) => { setDay(event.target.value); setSession('') }}>
          <option value="">③ Chọn ngày</option>
          {[...new Set(sessionsForCinema.map((item) => item.date))].map((date) => <option key={date} value={date}>{displayDate(date)}</option>)}
        </select>
        {(!sidebar || day) && <select required aria-label="Suất mua nhanh" disabled={!day} className="ui-input" value={session} onChange={(event) => setSession(event.target.value)}>
          <option value="">④ Chọn suất</option>
          {sessionsForCinema.filter((item) => item.date === day).map((item) => <option key={item.id} value={item.id}>{item.time}</option>)}
        </select>}
        {(!sidebar || session) && <button disabled={!session} className="min-h-11 rounded bg-brand px-5 py-3 text-sm text-white disabled:opacity-50">Mua vé nhanh</button>}
      </div>
      {movie && <div className={sidebar ? 'px-5' : 'md:col-span-5'}><ApiResourceMessage state={scheduleApi} isEmpty={scheduleApi.status === 'ready' && sessionsForCinema.length === 0} /></div>}
    </form>
  )
}

function dateAfterToday(offset: number): string {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function displayDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value
}
