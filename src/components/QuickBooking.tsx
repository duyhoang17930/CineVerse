import { useState } from 'react'
import { useNavigate } from '../components'
import { nowShowing } from '../fixtures/movies'
import { bookingVenues, sessions } from '../fixtures/booking'
import { apiMode } from '../api/mode'
import { publicApi } from '../api/public-api'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

export function QuickBooking({ sidebar = false }: { sidebar?: boolean }) {
  const [movie, setMovie] = useState('')
  const [cinema, setCinema] = useState('')
  const [day, setDay] = useState('')
  const [session, setSession] = useState('')
  const navigate = useNavigate()
  const moviesApi = useApiResource(
    'quick-movies',
    async () =>
      (await publicApi.catalog.listMovies({ releaseStatus: 'now_showing', limit: 50 })).data,
    apiMode,
  )
  const venuesApi = useApiResource(
    'quick-venues',
    async () => (await publicApi.cinema.listVenues({ limit: 50 })).data,
    apiMode,
  )
  const scheduleApi = useApiResource(
    'quick-schedule:' + movie,
    async () => {
      if (!movie) return []
      const dates = Array.from({ length: 7 }, (_, offset) => dateAfterToday(offset))
      const pages = await Promise.all(
        dates.map((date) => publicApi.cinema.listSchedules({ movieSlug: movie, date, limit: 50 })),
      )
      return pages.flatMap((page) => page.data)
    },
    apiMode && Boolean(movie),
  )
  const movieOptions = apiMode ? (moviesApi.data ?? []) : nowShowing
  const venueOptions = apiMode
    ? (venuesApi.data ?? []).map((venue) => ({
        slug: venue.slug,
        name: venue.name,
        city: venue.city.name,
      }))
    : bookingVenues
  const available = apiMode
    ? (scheduleApi.data ?? [])
    : sessions.filter((s) => s.movieId === movie && s.cinemaId === cinema)
  const sessionsForCinema =
    apiMode && cinema ? available.filter((item) => item.cinemaId === cinema) : available
  const selectedSession = sessionsForCinema.find((s) => s.id === session)
  return (
    <form
      aria-label="Mua vé nhanh"
      className={sidebar ? 'border border-line bg-white' : 'quick-booking'}
      onSubmit={(e) => {
        e.preventDefault()
        if (selectedSession)
          navigate(
            '/booking?' +
              new URLSearchParams({
                movie,
                cinema,
                day,
                time: selectedSession.time,
                city: venueOptions.find((venue) => venue.slug === cinema)?.city ?? '',
                ...(apiMode ? { sessionId: selectedSession.id } : {}),
              }),
          )
      }}
    >
      {sidebar && <h2 className="bg-[#034ea2] px-5 py-3 text-xl text-white">Mua vé nhanh</h2>}
      {apiMode && (moviesApi.status !== 'ready' || venuesApi.status !== 'ready') && (
        <div className="px-4">
          <ApiResourceMessage state={moviesApi.status !== 'ready' ? moviesApi : venuesApi} />
        </div>
      )}
      <div
        className={
          sidebar
            ? 'space-y-4 p-5'
            : 'grid items-center gap-2 md:grid-cols-[1.4fr_1.4fr_1fr_1fr_1fr]'
        }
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
            setSession('')
          }}
        >
          <option value="">① Chọn phim</option>
          {movieOptions.map((m) => (
            <option key={m.slug} value={m.slug}>
              {m.title}
            </option>
          ))}
        </select>
        <select
          required
          aria-label="Rạp mua nhanh"
          disabled={!movie}
          className="ui-input"
          value={cinema}
          onChange={(e) => {
            setCinema(e.target.value)
            setDay('')
            setSession('')
          }}
        >
          <option value="">② Chọn rạp</option>
          {venueOptions
            .filter((venue) =>
              apiMode
                ? available.some((schedule) => schedule.cinemaId === venue.slug)
                : sessions.some((s) => s.cinemaId === venue.slug && s.movieId === movie),
            )
            .map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
        </select>
        <select
          required
          aria-label="Ngày mua nhanh"
          disabled={!cinema}
          className="ui-input"
          value={day}
          onChange={(e) => {
            setDay(e.target.value)
            setSession('')
          }}
        >
          <option value="">③ Chọn ngày</option>
          {[...new Set(sessionsForCinema.map((s) => s.date))].map((date) => (
            <option key={date} value={date}>
              {apiMode ? displayDate(date) : date}
            </option>
          ))}
        </select>
        {(!sidebar || day) && (
          <select
            required
            aria-label="Suất mua nhanh"
            disabled={!day}
            className="ui-input"
            value={session}
            onChange={(e) => setSession(e.target.value)}
          >
            <option value="">④ Chọn suất</option>
            {sessionsForCinema
              .filter((s) => s.date === day)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.time}
                </option>
              ))}
          </select>
        )}
        {(!sidebar || session) && (
          <button
            disabled={!session}
            className="min-h-11 rounded bg-brand px-5 py-3 text-sm text-white disabled:opacity-50"
          >
            Mua vé nhanh
          </button>
        )}
      </div>
      {apiMode && movie && (
        <div className={sidebar ? 'px-5' : 'md:col-span-5'}>
          <ApiResourceMessage state={scheduleApi} isEmpty={sessionsForCinema.length === 0} />
        </div>
      )}
    </form>
  )
}

function dateAfterToday(offset: number): string {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function displayDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value
}
