import { useEffect, useState } from 'react'
import { Button, Link } from '../../components'
import { InlineLoader } from '../../components/PageLoader'
import { customerErrorMessage } from '../../api/customer-errors'
import { publicApi, type RetailOrderDto } from '../../api/public-api'
import { label, money, orderStatusLabels, paymentPath, shopPath } from '../booking/ApiPaymentPage'
import { statusStyles } from './MyTickets'

/** The signed-in customer's CineTag shop orders, newest first. Mount with a per-user key. */
export function MyShopOrders() {
  const [orders, setOrders] = useState<RetailOrderDto[]>([])
  const [cursor, setCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async (after?: string) => {
    setLoading(true)
    setError('')
    try {
      const page = await publicApi.retail.listOrders({ cursor: after })
      setOrders((current) => (after ? [...current, ...page.data] : page.data))
      setCursor(page.page.nextCursor)
    } catch (cause) {
      setError(customerErrorMessage(cause, 'Không thể tải đơn hàng. Vui lòng thử lại.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <section>
      <h2 className="text-lg font-semibold">Đơn hàng CineTag</h2>
      {!loading && !error && orders.length === 0 && (
        <div className="py-8 text-center text-sm">
          <p className="text-muted">Bạn chưa có đơn hàng nào.</p>
          <Link to={shopPath} className="mt-3 inline-block font-semibold text-brand">
            Mua sắm ngay
          </Link>
        </div>
      )}
      <ul className="mt-4 space-y-4">
        {orders.map((order) => (
          <ShopOrder
            key={order.id}
            order={order}
            onChange={(next) =>
              setOrders((current) => current.map((item) => (item.id === next.id ? next : item)))
            }
          />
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

function ShopOrder({
  order,
  onChange,
}: {
  order: RetailOrderDto
  onChange: (order: RetailOrderDto) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const cancel = async () => {
    setBusy(true)
    setError('')
    try {
      onChange((await publicApi.retail.cancelOrder(order.id)).data)
    } catch (cause) {
      setError(customerErrorMessage(cause, 'Không thể hủy đơn hàng. Vui lòng thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="rounded border border-line p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-muted">
          {new Date(order.createdAt).toLocaleString('vi-VN', {
            dateStyle: 'short',
            timeStyle: 'short',
          })}
        </p>
        <span
          className={
            'rounded-full px-3 py-1 text-xs font-semibold ' +
            (statusStyles[order.status] ?? 'bg-gray-100 text-gray-700')
          }
        >
          {label(orderStatusLabels, order.status)}
        </span>
      </div>
      <ul className="mt-3 space-y-2">
        {order.lines.map((line) => (
          <li key={line.sku} className="flex justify-between gap-4">
            <span className="min-w-0 break-words font-semibold">
              {line.productTitle} × {line.quantity}
            </span>
            <span className="shrink-0">{money(line.totalAmount, line.currency)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
        <div>
          <dt className="text-muted">Tổng tiền</dt>
          <dd className="font-semibold">{money(order.totalAmount, order.currency)}</dd>
        </div>
        <div>
          <dt className="text-muted">Mã đơn</dt>
          <dd className="break-all">{order.id}</dd>
        </div>
      </dl>
      {order.status === 'awaiting_payment' && (
        <div className="mt-4 flex flex-wrap items-center gap-5">
          <Link to={paymentPath('retail', order.id)} className="font-semibold text-brand">
            Tiếp tục thanh toán
          </Link>
          <button type="button" disabled={busy} onClick={cancel} className="text-muted underline">
            {busy ? 'Đang xử lý…' : 'Hủy đơn hàng'}
          </button>
          <span className="text-muted">
            Giữ hàng đến{' '}
            {new Date(order.expiresAt).toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-red-700">
          {error}
        </p>
      )}
    </li>
  )
}
