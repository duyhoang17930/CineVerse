import { useState, type ReactNode } from 'react'
import { bookingCinemas, bookingMovies, days, type BookingDraft } from './model'
import { karaokeSessions } from '../../fixtures/schedules'
const cities = [
  'TP Hồ Chí Minh',
  'Hà Nội',
  'Đà Nẵng',
  'An Giang',
  'Bà Rịa - Vũng Tàu',
  'Bến Tre',
  'Cà Mau',
  'Đắk Lắk',
  'Hải Phòng',
  'Khánh Hòa',
  'Nghệ An',
  'Tây Ninh',
  'Thừa Thiên Huế',
]
function Panel({
  title,
  open,
  disabled,
  onToggle,
  children,
}: {
  title: string
  open: boolean
  disabled?: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <section className="bg-white shadow-md">
      <h2>
        <button
          className="flex w-full items-center justify-between px-4 py-4 text-left text-xl font-semibold"
          disabled={disabled}
          aria-expanded={open}
          onClick={onToggle}
        >
          {title}
          <span
            className={
              'grid size-6 place-items-center rounded-full text-sm ' +
              (open ? 'bg-[#034ea2] text-white' : 'bg-gray-100 text-[#034ea2]')
            }
          >
            {open ? '▴' : '▾'}
          </span>
        </button>
      </h2>
      {open && <div className="px-4 pb-4">{children}</div>}
    </section>
  )
}
export function Selection({
  draft,
  onChange,
}: {
  draft: BookingDraft
  onChange: (patch: Partial<BookingDraft>) => void
}) {
  const [panel, setPanel] = useState(draft.movie ? 'sessions' : draft.city ? 'movies' : 'cities')
  const [filter, setFilter] = useState('')
  const venues = bookingCinemas.filter(
    (c) => c.city === draft.city && (!filter || c.slug === filter),
  )
  const movie = bookingMovies.find((m) => m.slug === draft.movie)
  return (
    <div className="space-y-8">
      <h1 className="sr-only">Chọn phim / Rạp / Suất</h1>
      <Panel
        title={'Chọn vị trí' + (draft.city ? ' - ' + draft.city : '')}
        open={panel === 'cities'}
        onToggle={() => setPanel(panel === 'cities' ? '' : 'cities')}
      >
        <div className="flex flex-wrap gap-2" aria-label="Khu vực">
          {cities.map((city) => (
            <button
              key={city}
              onClick={() => {
                onChange({ city })
                setFilter('')
                setPanel('movies')
              }}
              aria-pressed={draft.city === city}
              className={
                'rounded border px-4 py-2 text-sm ' +
                (draft.city === city ? 'border-[#034ea2] bg-[#034ea2] text-white' : 'border-line')
              }
            >
              {city}
            </button>
          ))}
        </div>
      </Panel>
      <Panel
        title={'Chọn phim' + (movie ? ' - ' + movie.title : '')}
        open={panel === 'movies'}
        disabled={!draft.city}
        onToggle={() => setPanel(panel === 'movies' ? '' : 'movies')}
      >
        <div className="flex snap-x gap-4 overflow-x-auto pb-4">
          {bookingMovies.map((m) => (
            <button
              key={m.slug}
              aria-label={m.title}
              aria-pressed={draft.movie === m.slug}
              onClick={() => {
                onChange({ movie: m.slug })
                setPanel('sessions')
              }}
              className={
                'w-[150px] shrink-0 snap-start rounded border-2 text-left ' +
                (draft.movie === m.slug ? 'border-brand' : 'border-transparent')
              }
            >
              {m.poster && (
                <img src={m.poster} alt="" className="aspect-[2/3] w-full rounded object-cover" />
              )}
              <span className="mt-3 block text-sm font-semibold">{m.title}</span>
            </button>
          ))}
        </div>
      </Panel>
      <Panel
        title="Chọn suất"
        open={panel === 'sessions'}
        disabled={!draft.movie}
        onToggle={() => setPanel(panel === 'sessions' ? '' : 'sessions')}
      >
        <div className="my-2 flex flex-wrap items-center justify-between gap-5">
          <div className="flex gap-4">
            {days.map((day, i) => (
              <button
                key={day}
                onClick={() => onChange({ day })}
                aria-pressed={draft.day === day}
                className={
                  'rounded px-4 py-3 text-sm ' +
                  (draft.day === day ? 'bg-[#034ea2] text-white' : '')
                }
              >
                {['Hôm Nay', 'Thứ Tư', 'Thứ Năm'][i]}
                <br />
                {day.slice(0, 5)}
              </button>
            ))}
          </div>
          <select
            aria-label="Lọc rạp"
            className="ui-input max-w-xs"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Tất cả các rạp</option>
            {bookingCinemas
              .filter((c) => c.city === draft.city)
              .map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
          </select>
        </div>
        {venues
          .filter((c) =>
            karaokeSessions.some(
              (s) => s.cinemaId === c.slug && s.movieId === draft.movie && s.date === draft.day,
            ),
          )
          .map((c) => (
            <article key={c.slug} className="border-b border-[#ccc] py-5">
              <h3 className="mb-4 font-semibold">{c.name}</h3>
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-36 text-sm">2D Phụ Đề</span>
                {karaokeSessions
                  .filter(
                    (s) =>
                      s.cinemaId === c.slug && s.movieId === draft.movie && s.date === draft.day,
                  )
                  .map((s) => (
                    <button
                      key={s.id}
                      onClick={() => onChange({ cinema: c.slug, time: s.time })}
                      aria-pressed={draft.cinema === c.slug && draft.time === s.time}
                      className={
                        'rounded border px-4 py-2 text-sm ' +
                        (draft.cinema === c.slug && draft.time === s.time
                          ? 'border-[#034ea2] bg-[#034ea2] text-white'
                          : 'border-line')
                      }
                    >
                      {s.time}
                    </button>
                  ))}
              </div>
            </article>
          ))}
        {!venues.some((c) =>
          karaokeSessions.some(
            (s) => s.cinemaId === c.slug && s.movieId === draft.movie && s.date === draft.day,
          ),
        ) && (
          <p role="status" className="py-8 text-center text-muted">
            Chưa có suất chiếu cho lựa chọn này.
          </p>
        )}
      </Panel>
    </div>
  )
}
