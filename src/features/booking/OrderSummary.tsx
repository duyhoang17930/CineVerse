import { bookingCinemas, bookingMovies, combos, money, totals, type BookingDraft } from './model'
export function OrderSummary({ draft }: { draft: BookingDraft }) {
  const movie = bookingMovies.find((m) => m.slug === draft.movie)
  const cinema = bookingCinemas.find((c) => c.slug === draft.cinema)
  const sum = totals(draft)
  return (
    <section aria-label="Thông tin vé" className="rounded border border-line bg-white p-5">
      <div className="flex gap-4">
        {movie?.poster && <img src={movie.poster} alt="" className="w-20 rounded object-cover" />}
        <div>
          <h2 className="text-lg font-bold">{movie?.title || 'Chưa chọn phim'}</h2>
          <p className="mt-2 text-xs">2D phụ đề · RẠP 7</p>
        </div>
      </div>
      <p className="mt-5 font-bold">{cinema?.name || 'Chưa chọn rạp'}</p>
      <p className="mt-2 text-sm">
        {draft.time || 'Chưa chọn suất'} · {draft.day}
      </p>
      <div className="my-5 border-y border-dashed border-line py-4">
        <p className="flex justify-between text-sm">
          <span>{draft.seats.length} vé</span>
          <strong>{money(sum.tickets)}</strong>
        </p>
        <p className="mt-2 text-sm">
          Ghế: <strong>{draft.seats.join(', ') || 'Chưa chọn'}</strong>
        </p>
        {combos
          .filter((c) => draft.quantities[c.id] > 0)
          .map((c) => (
            <p key={c.id} className="mt-3 flex justify-between gap-3 text-sm">
              <span>
                {draft.quantities[c.id]} × {c.name}
              </span>
              <strong>{money(c.price * draft.quantities[c.id])}</strong>
            </p>
          ))}
        {sum.discount > 0 && (
          <p className="mt-3 text-sm text-green-700">Ưu đãi: −{money(sum.discount)}</p>
        )}
      </div>
      <p className="flex justify-between font-bold">
        Tổng cộng{' '}
        <strong className="text-brand" data-testid="order-total">
          {money(sum.total)}
        </strong>
      </p>
    </section>
  )
}
