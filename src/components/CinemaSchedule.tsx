import { useState } from 'react'
import { Link } from '../components'
import { karaokeSessions, scheduleCinemas, scheduleDates } from '../fixtures/schedules'
import { apiMode } from '../api/mode'
import { publicApi } from '../api/public-api'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

type ScheduleItem = {
  id: string
  movieId: string
  cinemaId: string
  date: string
  time: string
  format: string
  cinemaName: string
  city: { slug: string; name: string }
}

export function CinemaSchedule({
  movie = 'an-mang-karaoke',
  cinemaOnly,
}: {
  movie?: string
  cinemaOnly?: string
}) {
  const [city, setCity] = useState(apiMode ? '' : 'Toàn quốc')
  const [cinema, setCinema] = useState(cinemaOnly || '')
  const dateOptions = apiMode
    ? nextDates()
    : scheduleDates.map((value) => ({ value, label: value }))
  const [date, setDate] = useState(apiMode ? dateOptions[0]!.value : scheduleDates[0])
  const api = useApiResource(
    `movie-schedule:${movie}:${cinemaOnly ?? ''}:${date}`,
    async () =>
      (
        await publicApi.cinema.listSchedules({
          date,
          movieSlug: movie,
          ...(cinemaOnly ? { venueSlug: cinemaOnly } : {}),
          limit: 50,
        })
      ).data,
    apiMode,
  )
  const fixtureSessions: ScheduleItem[] = karaokeSessions
    .filter((session) => session.movieId === movie && session.date === date)
    .map((session) => {
      const venue = scheduleCinemas.find((item) => item.slug === session.cinemaId)
      return {
        ...session,
        cinemaName: venue?.name ?? session.cinemaId,
        city: { slug: '', name: venue?.city ?? '' },
      }
    })
  const available: ScheduleItem[] = apiMode
    ? (api.data ?? []).map((session) => ({
        id: session.id,
        movieId: session.movieId,
        cinemaId: session.cinemaId,
        date: session.date,
        time: session.time,
        format: session.format,
        cinemaName: session.cinemaName,
        city: session.city,
      }))
    : fixtureSessions
  const apiVenues = apiMode
    ? [...new Map(available.map((session) => [session.cinemaId, session])).values()].map(
        (session) => ({
          slug: session.cinemaId,
          name: session.cinemaName,
          city: session.city.name,
        }),
      )
    : scheduleCinemas
  const cityOptions = [
    ...new Set(
      apiMode ? apiVenues.map((venue) => venue.city) : scheduleCinemas.map((venue) => venue.city),
    ),
  ]
  const venues = apiVenues.filter(
    (venue) => (!city || venue.city === city) && (!cinema || venue.slug === cinema),
  )
  const matchingSessions = available.filter(
    (session) =>
      (!city || !apiMode || session.city.name === city) && (!cinema || session.cinemaId === cinema),
  )
  return (
    <section className="my-10">
      <h2 className="section-title">Lịch chiếu</h2>
      <div className="my-6 flex overflow-x-auto border-b border-[#034ea2] pb-5">
        {dateOptions.map((option, i) => (
          <button
            key={option.value}
            onClick={() => setDate(option.value)}
            aria-pressed={date === option.value}
            className={
              'shrink-0 rounded px-5 py-3 text-sm ' +
              (date === option.value ? 'bg-[#034ea2] text-white' : '')
            }
          >
            <span className="block">
              {apiMode
                ? option.label
                : ['Hôm nay', 'thứ tư', 'thứ năm', 'thứ sáu', 'thứ bảy', 'chủ nhật'][i]}
            </span>
            <strong className="mt-1 block">
              {apiMode ? displayDate(option.value) : option.value.slice(0, 5)}
            </strong>
          </button>
        ))}
      </div>
      <div className="mb-6 flex gap-4">
        <select
          aria-label="Khu vực lịch chiếu"
          className="ui-input"
          value={city}
          onChange={(e) => {
            setCity(e.target.value)
            setCinema(cinemaOnly || '')
          }}
        >
          <option value={apiMode ? '' : 'Toàn quốc'}>Toàn quốc</option>
          {cityOptions.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Rạp lịch chiếu"
          className="ui-input"
          value={cinema}
          disabled={Boolean(cinemaOnly)}
          onChange={(e) => setCinema(e.target.value)}
        >
          <option value="">Tất cả rạp</option>
          {apiVenues
            .filter((c) => (apiMode ? !city : city === 'Toàn quốc') || c.city === city)
            .map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
        </select>
      </div>
      {apiMode && <ApiResourceMessage state={api} isEmpty={matchingSessions.length === 0} />}
      {venues
        .filter((c) => matchingSessions.some((s) => s.cinemaId === c.slug))
        .map((c) => (
          <article key={c.slug} className="border-b border-line py-5">
            <h3 className="mb-5 font-semibold">{c.name}</h3>
            {[
              ...new Set(
                matchingSessions.filter((s) => s.cinemaId === c.slug).map((s) => s.format),
              ),
            ].map((format) => (
              <div key={format} className="mb-4 flex flex-wrap items-center gap-4">
                <span className="w-40 text-sm">{format}</span>
                {matchingSessions
                  .filter((s) => s.cinemaId === c.slug && s.format === format)
                  .map((s) => (
                    <Link
                      key={s.id}
                      to={
                        '/booking?' +
                        new URLSearchParams({
                          movie,
                          cinema: c.slug,
                          city: c.city,
                          day: date,
                          time: s.time,
                          ...(apiMode ? { sessionId: s.id } : {}),
                        })
                      }
                      className="rounded border border-[#ccc] px-5 py-2 text-sm hover:border-brand hover:text-brand"
                    >
                      {s.time}
                    </Link>
                  ))}
              </div>
            ))}
          </article>
        ))}
      {!apiMode && !venues.some((c) => matchingSessions.some((s) => s.cinemaId === c.slug)) && (
        <p role="status" className="py-8 text-center text-muted">
          Chưa có suất chiếu cho lựa chọn này.
        </p>
      )}
    </section>
  )
}

function nextDates(): Array<{ value: string; label: string }> {
  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date()
    date.setDate(date.getDate() + offset)
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    return {
      value,
      label:
        offset === 0
          ? 'Hôm nay'
          : new Intl.DateTimeFormat('vi-VN', { weekday: 'long' }).format(date),
    }
  })
}

function displayDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return match ? `${match[3]}/${match[2]}` : value
}
