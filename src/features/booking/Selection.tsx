import { bookingCinemas, bookingMovies, days, times, type BookingDraft } from './model'
export function Selection({
  draft,
  onChange,
}: {
  draft: BookingDraft
  onChange: (patch: Partial<BookingDraft>) => void
}) {
  const venues = bookingCinemas.filter((c) => c.city === draft.city)
  return (
    <section>
      <h1 className="section-title">Chọn phim / Rạp / Suất</h1>
      <label className="ui-label my-5">
        Khu vực
        <select
          aria-label="Khu vực"
          className="ui-input"
          value={draft.city}
          onChange={(e) => onChange({ city: e.target.value, cinema: '', time: '' })}
        >
          <option value="">Chọn khu vực</option>
          {[...new Set(bookingCinemas.map((c) => c.city))].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      {!draft.city ? (
        <div className="grid min-h-72 place-items-center rounded bg-gray-50 p-8 text-center text-muted">
          Vui lòng chọn khu vực để xem phim và suất chiếu.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {bookingMovies.map((m) => (
              <button
                key={m.slug}
                aria-label={m.title}
                onClick={() => onChange({ movie: m.slug, time: '' })}
                aria-pressed={draft.movie === m.slug}
                className={
                  'rounded border-2 p-2 text-left ' +
                  (draft.movie === m.slug ? 'border-brand' : 'border-transparent')
                }
              >
                {m.poster && (
                  <img
                    src={m.poster}
                    alt={m.title}
                    className="aspect-[2/3] w-full rounded object-cover"
                  />
                )}
                <span className="mt-2 block text-sm font-bold">{m.title}</span>
              </button>
            ))}
          </div>
          {draft.movie && (
            <section className="mt-8">
              <h2 className="section-title">Chọn suất chiếu</h2>
              <div className="my-5 flex gap-2 overflow-x-auto">
                {days.map((day) => (
                  <button
                    key={day}
                    onClick={() => onChange({ day, time: '' })}
                    className={
                      'shrink-0 rounded border px-4 py-3 text-sm ' +
                      (draft.day === day ? 'bg-[#034ea2] text-white' : '')
                    }
                  >
                    {day}
                  </button>
                ))}
              </div>
              {venues.map((c) => (
                <div key={c.slug} className="my-4 border border-line">
                  <h3 className="bg-gray-100 p-4 font-bold">{c.name}</h3>
                  <p className="px-4 pt-3 text-xs text-muted">2D · Phụ đề · RẠP 7</p>
                  <div className="flex flex-wrap gap-3 p-4">
                    {times.map((t) => (
                      <button
                        key={t}
                        onClick={() => onChange({ cinema: c.slug, time: t })}
                        aria-pressed={draft.cinema === c.slug && draft.time === t}
                        className={
                          'rounded border px-4 py-2 text-sm ' +
                          (draft.cinema === c.slug && draft.time === t
                            ? 'border-brand bg-brand text-white'
                            : 'border-line')
                        }
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </section>
  )
}
