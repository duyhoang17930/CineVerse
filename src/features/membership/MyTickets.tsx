import { useEffect, useState } from 'react'
import { Button, Link } from '../../components'
import { InlineLoader } from '../../components/PageLoader'
import { customerErrorMessage } from '../../api/customer-errors'
import { publicApi, type BookingTicketDto } from '../../api/public-api'
import { label, money, orderStatusLabels } from '../booking/ApiPaymentPage'

export const statusStyles: Record<string, string> = {
  confirmed: 'bg-green-100 text-green-800',
  paid: 'bg-green-100 text-green-800',
  fulfilled: 'bg-green-100 text-green-800',
  awaiting_payment: 'bg-amber-100 text-amber-800',
  reconciliation: 'bg-amber-100 text-amber-800',
}

/** The signed-in customer's ticket orders, newest first. Mount with a per-user key. */
export function MyTickets() {
  const [tickets, setTickets] = useState<BookingTicketDto[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [titles, setTitles] = useState<Record<string, string>>({})

  const load = async (after?: string) => {
    setLoading(true)
    setError('')
    try {
      const page = await publicApi.booking.listOrders({ cursor: after })
      setTickets((current) => (after ? [...current, ...page.data] : page.data))
      setCursor(page.page.nextCursor)
      const slugs = [
        ...new Set(page.data.flatMap((ticket) => (ticket.session ? [ticket.session.movieId] : []))),
      ]
      // A film can be withdrawn after it was booked; its ticket must still be listed.
      const found = await Promise.allSettled(slugs.map((slug) => publicApi.catalog.getMovie(slug)))
      setTitles((current) => {
        const next = { ...current }
        found.forEach((result, index) => {
          if (result.status === 'fulfilled') next[slugs[index]] = result.value.data.title
        })
        return next
      })
    } catch (cause) {
      setError(customerErrorMessage(cause, 'Không thể tải vé đã đặt. Vui lòng thử lại.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <section>
      <h2 className="text-lg font-semibold">Vé đã đặt</h2>
      {!loading && !error && tickets.length === 0 && (
        <div className="py-8 text-center text-sm">
          <p className="text-muted">Bạn chưa có vé nào.</p>
          <Link to="/booking" className="mt-3 inline-block font-semibold text-brand">
            Đặt vé ngay
          </Link>
        </div>
      )}
      <ul className="mt-4 space-y-4">
        {tickets.map((ticket) => (
          <Ticket key={ticket.id} ticket={ticket} titles={titles} />
        ))}
      </ul>
      {loading && <InlineLoader />}
      {error && (
        <div role="alert" className="mt-4 rounded border border-red-200 bg-red-50 p-4 text-sm">
          <p>{error}</p>
          <button
            type="button"
            className="mt-3 font-semibold text-brand"
            onClick={() => void load(cursor ?? undefined)}
          >
            Thử lại
          </button>
        </div>
      )}
      {cursor && !loading && !error && (
        <div className="mt-5 text-center">
          <Button variant="outline" onClick={() => void load(cursor)}>
            Xem thêm
          </Button>
        </div>
      )}
    </section>
  )
}

function Ticket({ ticket, titles }: { ticket: BookingTicketDto; titles: Record<string, string> }) {
  const { session } = ticket
  const extras = ticket.lines.filter((line) => line.kind === 'concession')
  return (
    <li className="rounded border border-line p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h3 className="text-base font-bold text-[#034ea2]">
          {session ? (titles[session.movieId] ?? 'Vé xem phim') : 'Vé xem phim'}
        </h3>
        <span
          className={
            'rounded-full px-3 py-1 text-xs font-semibold ' +
            (statusStyles[ticket.status] ?? 'bg-gray-100 text-gray-700')
          }
        >
          {label(orderStatusLabels, ticket.status)}
        </span>
      </div>
      {session ? (
        <p className="mt-2">
          {session.cinemaName} · Phòng {session.auditoriumId} · {session.format.toUpperCase()}
          <br />
          <strong>
            {session.time} - {session.date.split('-').reverse().join('/')}
          </strong>
        </p>
      ) : (
        <p className="mt-2 text-muted">Thông tin suất chiếu tạm thời chưa tải được.</p>
      )}
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-muted">Ghế</dt>
          <dd className="font-semibold">{ticket.seatIds.join(', ')}</dd>
        </div>
        <div>
          <dt className="text-muted">Tổng tiền</dt>
          <dd className="font-semibold">{money(ticket.totalAmount, ticket.currency)}</dd>
        </div>
        {extras.length > 0 && (
          <div>
            <dt className="text-muted">Bắp nước</dt>
            <dd>{extras.map((line) => `${line.quantity}x ${line.label}`).join(', ')}</dd>
          </div>
        )}
        <div>
          <dt className="text-muted">Mã đơn</dt>
          <dd className="break-all">{ticket.id}</dd>
        </div>
      </dl>
      {ticket.status === 'awaiting_payment' && (
        <Link
          to={'/payment/preview?orderId=' + encodeURIComponent(ticket.id)}
          className="mt-4 inline-block font-semibold text-brand"
        >
          Tiếp tục thanh toán
        </Link>
      )}
    </li>
  )
}
