import { useState } from 'react'
import { Link } from '../components'
import { karaokeSessions, scheduleCinemas, scheduleDates } from '../fixtures/schedules'

export function CinemaSchedule({
  movie = 'an-mang-karaoke',
  cinemaOnly,
}: {
  movie?: string
  cinemaOnly?: string
}) {
  const [city, setCity] = useState('Toàn quốc')
  const [cinema, setCinema] = useState(cinemaOnly || '')
  const [date, setDate] = useState(scheduleDates[0])
  const venues = scheduleCinemas.filter(
    (c) => (city === 'Toàn quốc' || c.city === city) && (!cinema || c.slug === cinema),
  )
  const available = karaokeSessions.filter((s) => s.movieId === movie && s.date === date)
  return (
    <section className="my-10">
      <h2 className="section-title">Lịch chiếu</h2>
      <div className="my-6 flex overflow-x-auto border-b border-[#034ea2] pb-5">
        {scheduleDates.map((d, i) => (
          <button
            key={d}
            onClick={() => setDate(d)}
            aria-pressed={date === d}
            className={
              'shrink-0 rounded px-5 py-3 text-sm ' + (date === d ? 'bg-[#034ea2] text-white' : '')
            }
          >
            <span className="block">
              {['Hôm nay', 'thứ tư', 'thứ năm', 'thứ sáu', 'thứ bảy', 'chủ nhật'][i]}
            </span>
            <strong className="mt-1 block">{d.slice(0, 5)}</strong>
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
          <option>Toàn quốc</option>
          {[...new Set(scheduleCinemas.map((c) => c.city))].map((c) => (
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
          {scheduleCinemas
            .filter((c) => city === 'Toàn quốc' || c.city === city)
            .map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
        </select>
      </div>
      {venues
        .filter((c) => available.some((s) => s.cinemaId === c.slug))
        .map((c) => (
          <article key={c.slug} className="border-b border-line py-5">
            <h3 className="mb-5 font-semibold">{c.name}</h3>
            {[...new Set(available.filter((s) => s.cinemaId === c.slug).map((s) => s.format))].map(
              (format) => (
                <div key={format} className="mb-4 flex flex-wrap items-center gap-4">
                  <span className="w-40 text-sm">{format}</span>
                  {available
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
                          })
                        }
                        className="rounded border border-[#ccc] px-5 py-2 text-sm hover:border-brand hover:text-brand"
                      >
                        {s.time}
                      </Link>
                    ))}
                </div>
              ),
            )}
          </article>
        ))}
      {!venues.some((c) => available.some((s) => s.cinemaId === c.slug)) && (
        <p role="status" className="py-8 text-center text-muted">
          Chưa có suất chiếu cho lựa chọn này.
        </p>
      )}
    </section>
  )
}
