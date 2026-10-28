import { useState } from 'react'
import { useNavigate } from '../components'
import { nowShowing } from '../fixtures/movies'
import { bookingVenues, sessions } from '../fixtures/booking'

export function QuickBooking({ sidebar = false }: { sidebar?: boolean }) {
  const [movie, setMovie] = useState('')
  const [cinema, setCinema] = useState('')
  const [day, setDay] = useState('')
  const [session, setSession] = useState('')
  const navigate = useNavigate()
  const available = sessions.filter((s) => s.movieId === movie && s.cinemaId === cinema)
  return (
    <form
      aria-label="Mua vé nhanh"
      className={sidebar ? 'border border-line bg-white' : 'quick-booking'}
      onSubmit={(e) => {
        e.preventDefault()
        const selected = sessions.find((s) => s.id === session)
        if (selected)
          navigate(
            '/booking?' +
              new URLSearchParams({
                movie,
                cinema,
                day,
                time: selected.time,
                city: bookingVenues.find((c) => c.slug === cinema)!.city,
              }),
          )
      }}
    >
      {sidebar && <h2 className="bg-[#034ea2] px-5 py-3 text-xl text-white">Mua vé nhanh</h2>}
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
          {nowShowing.map((m) => (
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
          {bookingVenues
            .filter((c) => sessions.some((s) => s.cinemaId === c.slug && s.movieId === movie))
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
          {[...new Set(available.map((s) => s.date))].map((date) => (
            <option key={date}>{date}</option>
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
            {available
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
    </form>
  )
}
