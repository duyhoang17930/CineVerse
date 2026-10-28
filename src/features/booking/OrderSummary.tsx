import {
  bookingCinemas,
  bookingMovies,
  combos,
  money,
  totals,
  selectedSession,
  type BookingDraft,
} from './model'
import { AgeBadge } from '../../components/CinemaControls'
import { Icon } from '../../components'
export function OrderSummary({ draft }: { draft: BookingDraft }) {
  const movie = bookingMovies.find((m) => m.slug === draft.movie)
  const cinema = bookingCinemas.find((c) => c.slug === draft.cinema)
  const session = selectedSession(draft)
  const sum = totals(draft)
  return (
    <section
      aria-label="Thông tin vé"
      className="rounded-t-md border-t-[6px] border-brand bg-white p-4"
    >
      <div className="flex gap-3">
        {movie?.poster ? (
          <img src={movie.poster} alt="" className="h-44 w-[117px] rounded object-cover" />
        ) : (
          <div className="grid h-44 w-[117px] shrink-0 place-items-center rounded bg-[#eee] text-[#999]">
            <Icon name="film" size={64} />
          </div>
        )}
        <div>
          <h2 className="font-semibold">{movie?.title || '-'}</h2>
          {movie && (
            <p className="mt-6 text-sm">
              {session?.format || '2D Phụ Đề'} - <AgeBadge age="T16" />
            </p>
          )}
        </div>
      </div>
      {cinema && (
        <>
          <p className="mt-6">
            <strong>{cinema.name}</strong>
            {session?.auditoriumId ? ' - ' + session.auditoriumId : ''}
          </p>
          <p className="mt-3 text-sm">
            Suất: <strong>{draft.time || '-'}</strong> - Thứ Ba, <strong>{draft.day}</strong>
          </p>
        </>
      )}
      <div className="my-6 border-b border-dashed border-[#999] pb-4">
        {draft.seats.length > 0 && (
          <div className="flex justify-between gap-4 text-sm">
            <div>
              <p>
                <strong>{draft.seats.length}x</strong> Ve 2D Sau 22h
              </p>
              <p className="mt-2">
                Ghế: <strong>{draft.seats.join(', ')}</strong>
              </p>
            </div>
            <strong>{money(sum.tickets)}</strong>
          </div>
        )}
        {combos
          .filter((c) => draft.quantities[c.id] > 0)
          .map((c) => (
            <p key={c.id} className="mt-5 flex justify-between gap-3 text-sm">
              <span>
                <strong>{draft.quantities[c.id]}x</strong>{' '}
                {c.id === 'combo-1-big' &&
                new URLSearchParams(location.search).get('step') === 'payment'
                  ? 'iCombo 1 Big STD'
                  : c.name}
              </span>
              <strong>{money(c.price * draft.quantities[c.id])}</strong>
            </p>
          ))}
        {sum.discount > 0 && (
          <p className="mt-4 text-sm text-green-700">Ưu đãi: −{money(sum.discount)}</p>
        )}
      </div>
      <p className="flex justify-between">
        Tổng cộng{' '}
        <strong className="text-brand" data-testid="order-total">
          {money(sum.total)}
        </strong>
      </p>
    </section>
  )
}
