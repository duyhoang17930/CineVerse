import { useState } from 'react'
import { useNavigate } from '../components'
import { listAllCatalogMovies, listAllSchedules, listAllVenues } from '../api/catalog-data'
import type { MovieDto } from '../api/public-api'
import { publicApi } from '../api/public-api'
import { useApiResource } from '../api/use-resource'
import { StepSelect } from './StepSelect'

const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']

/** "Hôm nay, 14/11" / "Thứ Bảy, 15/11/2026"-style label for a YYYY-MM-DD date. */
export function bookingDateLabel(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return value
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  const today = new Date()
  const isToday =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  const day = `${match[3]}/${match[2]}`
  return `${isToday ? 'Hôm nay' : weekdays[date.getDay()]}, ${day}${match[1] !== String(today.getFullYear()) ? '/' + match[1] : ''}`
}

/**
 * Quick booking: ① Phim → ② Rạp → ③ Ngày → ④ Suất, then "Mua vé nhanh" opens seat selection.
 * Each step only offers choices that still have bookable sessions (schedule-availability API).
 */
export function QuickBooking({ sidebar = false }: { sidebar?: boolean }) {
  const [movie, setMovie] = useState('')
  const [cinema, setCinema] = useState('')
  const [day, setDay] = useState('')
  const [session, setSession] = useState('')
  const navigate = useNavigate()

  const moviesApi = useApiResource('quick-movies', async () => {
    const [showing, coming, available] = await Promise.all([
      listAllCatalogMovies({ releaseStatus: 'now_showing' }),
      listAllCatalogMovies({ releaseStatus: 'coming_soon' }),
      publicApi.cinema.getScheduleAvailability({}).then(({ data }) => new Set(data.movies)),
    ])
    return orderForBooking(showing, coming).filter((item) => available.has(item.slug))
  })
  const venuesApi = useApiResource('quick-venues', listAllVenues)
  const cinemasApi = useApiResource(
    'quick-cinemas:' + movie,
    () =>
      publicApi.cinema
        .getScheduleAvailability({ movieSlug: movie })
        .then(({ data }) => data.venues),
    Boolean(movie),
  )
  const datesApi = useApiResource(
    'quick-dates:' + movie + ':' + cinema,
    () =>
      publicApi.cinema
        .getScheduleAvailability({ movieSlug: movie, venueSlug: cinema })
        .then(({ data }) => data.dates),
    Boolean(movie && cinema),
  )
  const timesApi = useApiResource(
    'quick-times:' + movie + ':' + cinema + ':' + day,
    () => listAllSchedules({ movieSlug: movie, venueSlug: cinema, date: day }),
    Boolean(movie && cinema && day),
  )

  const venueName = new Map((venuesApi.data ?? []).map((venue) => [venue.slug, venue]))
  const sessions = timesApi.data ?? []
  const selectedSession = sessions.find((item) => item.id === session)
  const loadFailed = [moviesApi, cinemasApi, datesApi, timesApi].some(
    (api) => api.status === 'error',
  )

  return (
    <form
      aria-label="Mua vé nhanh"
      className={sidebar ? 'border border-line bg-white' : 'quick-booking'}
      onSubmit={(event) => {
        event.preventDefault()
        if (!selectedSession) return
        navigate(
          '/booking?' +
            new URLSearchParams({
              movie,
              cinema,
              date: day,
              sessionId: selectedSession.id,
            }),
        )
      }}
    >
      {sidebar && <h2 className="bg-[#034ea2] px-5 py-3 text-xl text-white">Mua vé nhanh</h2>}
      <div
        className={
          sidebar
            ? 'divide-y divide-[#eee] p-2'
            : 'grid items-stretch md:grid-cols-[1.35fr_1fr_1fr_1fr_auto] md:divide-x md:divide-[#eee]'
        }
      >
        <StepSelect
          step={1}
          label="Phim"
          placeholder="Chọn Phim"
          value={movie}
          loading={moviesApi.status === 'loading'}
          emptyText="Chưa có phim đang mở bán"
          options={(moviesApi.data ?? []).map((item) => ({ value: item.slug, label: item.title }))}
          onChange={(value) => {
            setMovie(value)
            setCinema('')
            setDay('')
            setSession('')
          }}
        />
        <StepSelect
          step={2}
          label="Rạp"
          placeholder="Chọn Rạp"
          value={cinema}
          disabled={!movie}
          loading={Boolean(movie) && cinemasApi.status === 'loading'}
          emptyText="Phim chưa có suất chiếu"
          options={(cinemasApi.data ?? []).map((slug) => ({
            value: slug,
            label: venueName.get(slug)?.name ?? slug,
          }))}
          onChange={(value) => {
            setCinema(value)
            setDay('')
            setSession('')
          }}
        />
        <StepSelect
          step={3}
          label="Ngày"
          placeholder="Chọn Ngày"
          value={day}
          disabled={!cinema}
          loading={Boolean(cinema) && datesApi.status === 'loading'}
          emptyText="Rạp chưa có suất cho phim này"
          options={(datesApi.data ?? []).map((date) => ({
            value: date,
            label: bookingDateLabel(date),
          }))}
          onChange={(value) => {
            setDay(value)
            setSession('')
          }}
        />
        <StepSelect
          step={4}
          label="Suất"
          placeholder="Chọn Suất"
          value={session}
          disabled={!day}
          loading={Boolean(day) && timesApi.status === 'loading'}
          emptyText="Không còn suất trong ngày"
          options={sessions.map((item) => ({
            value: item.id,
            label: `${item.time} · ${item.format.toUpperCase()}`,
          }))}
          onChange={setSession}
        />
        <button
          disabled={!selectedSession}
          className={
            'min-h-12 bg-brand px-8 text-sm font-medium text-white transition-colors hover:bg-[#e06b00] disabled:cursor-not-allowed disabled:bg-[#f8b97a] ' +
            (sidebar ? 'mt-2 w-full rounded' : 'md:min-w-[190px]')
          }
        >
          Mua vé nhanh
        </button>
      </div>
      {loadFailed && (
        <p role="alert" className="px-4 py-2 text-sm text-red-700">
          Không tải được lịch chiếu. Vui lòng thử lại sau.
        </p>
      )}
    </form>
  )
}

/**
 * CineVerse order: films already released, newest first; then films not open yet (festival screenings
 * dated later, coming soon) by opening date.
 */
export function orderForBooking(showing: MovieDto[], coming: MovieDto[]): MovieDto[] {
  const today = new Date().toISOString().slice(0, 10)
  const date = (movie: MovieDto) => movie.releaseDate ?? ''
  const all = [...showing, ...coming]
  const released = all.filter((movie) => date(movie) && date(movie) <= today)
  const upcoming = all.filter((movie) => !released.includes(movie))
  return [
    ...released.sort((left, right) => date(right).localeCompare(date(left))),
    ...upcoming.sort((left, right) => (date(left) || '9999').localeCompare(date(right) || '9999')),
  ]
}
