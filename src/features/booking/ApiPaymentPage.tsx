import { useEffect, useRef, useState } from 'react'
import { Button, Link, useNavigate } from '../../components'
import { createIdempotencyKey, publicApi } from '../../api/public-api'
import { useApiResource, ApiResourceMessage } from '../../api/use-resource'
import { customerErrorMessage } from '../../api/customer-errors'
import { AuthDialog } from '../SiteHeader'

const orderStatusLabels: Record<string, string> = {
  awaiting_payment: 'Chờ thanh toán',
  paid: 'Đã thanh toán',
  confirmed: 'Đã xác nhận',
  expired: 'Đã hết hạn',
  cancelled: 'Đã hủy',
  reconciliation: 'Đang đối soát',
}
const attemptStatusLabels: Record<string, string> = {
  provider_unconfigured: 'Chưa kết nối cổng thanh toán',
  pending: 'Đang chờ thanh toán',
  succeeded: 'Thanh toán thành công',
  failed: 'Thanh toán thất bại',
  cancelled: 'Đã hủy',
  late_success: 'Thanh toán trễ, đang xử lý',
  refund_pending: 'Đang hoàn tiền',
  refunded: 'Đã hoàn tiền',
  reconciliation_required: 'Đang đối soát',
}
const label = (labels: Record<string, string>, value: string) => labels[value] ?? 'Đang cập nhật'

/** An order that can no longer be paid: explain why and point to the next step. */
function ClosedOrder({ status }: { status: string }) {
  const done = status === 'paid' || status === 'confirmed'
  const title =
    status === 'expired'
      ? 'Đơn hàng đã hết hạn thanh toán'
      : status === 'cancelled'
        ? 'Đơn hàng đã bị hủy'
        : done
          ? 'Đơn hàng đã được thanh toán'
          : 'Đơn hàng đang được đối soát'
  const detail =
    status === 'expired'
      ? 'Thời gian giữ ghế đã kết thúc và ghế đã được mở lại cho khách khác. Vui lòng chọn lại suất chiếu và ghế để đặt vé mới.'
      : status === 'cancelled'
        ? 'Ghế của đơn hàng này đã được mở lại. Bạn có thể đặt vé mới bất cứ lúc nào.'
        : done
          ? 'Vé của bạn đã được ghi nhận. Không cần thanh toán thêm cho đơn hàng này.'
          : 'Chúng tôi đang kiểm tra giao dịch với cổng thanh toán. Vui lòng không thanh toán lại.'
  return (
    <div role="status">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mt-4 text-sm">{detail}</p>
      {(status === 'expired' || status === 'cancelled') && (
        <Link
          to="/booking"
          className="mt-6 inline-block rounded bg-white px-6 py-2.5 text-sm font-semibold text-[#a50064] hover:bg-pink-50"
        >
          Đặt vé mới
        </Link>
      )}
    </div>
  )
}

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(
    amount,
  )

export function ApiPaymentPage({ search }: { search: string }) {
  const params = new URLSearchParams(search)
  const orderId = params.get('orderId') || ''
  const attemptId = params.get('attemptId') || ''
  const navigate = useNavigate()
  const [attemptBusy, setAttemptBusy] = useState(false)
  const [error, setError] = useState('')
  const [loginOpen, setLoginOpen] = useState(false)
  const attemptKey = useRef<string | null>(null)
  const account = useApiResource('payment-account-session', () => publicApi.auth.session())
  const order = useApiResource(
    'payment-order:' + orderId,
    () => publicApi.booking.getOrder(orderId).then(({ data }) => data),
    Boolean(orderId) && Boolean(account.data?.user),
  )
  const attempt = useApiResource(
    'payment-attempt:' + attemptId,
    () => publicApi.payments.getAttempt(attemptId),
    Boolean(attemptId) && Boolean(account.data?.user),
  )

  useEffect(() => {
    const refreshAccount = () => account.retry()
    window.addEventListener('cine-auth-changed', refreshAccount)
    return () => window.removeEventListener('cine-auth-changed', refreshAccount)
  }, [account.retry])

  useEffect(() => {
    if (!orderId && !attemptId) navigate('/booking')
  }, [orderId, attemptId, navigate])

  const startPayment = async () => {
    if (!orderId) return
    setAttemptBusy(true)
    setError('')
    try {
      const result = await publicApi.payments.createAttempt(
        orderId,
        (attemptKey.current ??= createIdempotencyKey()),
      )
      navigate(
        '/payment/preview?orderId=' +
          encodeURIComponent(orderId) +
          '&attemptId=' +
          encodeURIComponent(result.data.id),
      )
    } catch (cause) {
      setError(customerErrorMessage(cause, 'Chưa thể bắt đầu thanh toán. Vui lòng thử lại sau.'))
    } finally {
      setAttemptBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-gradient-to-b from-[#fff8fc] to-white text-[#333]">
      <header className="border-b border-pink-100 bg-white px-5 py-4">
        <div className="mx-auto flex max-w-[1110px] items-center gap-4">
          <span className="grid size-12 place-items-center rounded-lg bg-[#a50064] font-bold text-white">
            PAY
          </span>
          <h1 className="text-lg">Thanh toán trực tuyến</h1>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-[950px] flex-1 items-start gap-7 px-5 py-8 md:grid-cols-[283px_1fr]">
        <aside className="rounded-lg border border-gray-200 bg-white p-6">
          <h2 className="text-xl font-semibold">Thông tin đơn hàng</h2>
          <ApiResourceMessage state={order} />
          {order.status === 'ready' && (
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="text-gray-500">Mã đơn</dt>
                <dd className="mt-1 break-all font-semibold">{order.data.id}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Trạng thái</dt>
                <dd className="mt-1 font-semibold">
                  {label(orderStatusLabels, order.data.status)}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Số tiền</dt>
                <dd className="mt-1 text-2xl font-bold">
                  {money(order.data.totalAmount, order.data.currency)}
                </dd>
              </div>
            </dl>
          )}
          <Link to="/booking" className="mt-6 inline-block text-sm text-[#a50064]">
            Quay lại đặt vé
          </Link>
        </aside>
        <section className="rounded-lg bg-gradient-to-b from-[#e31491] to-[#bf0e7b] p-7 text-center text-white shadow-md">
          {!account.data?.user ? (
            <>
              <h2 className="text-xl font-bold">Đăng nhập để tiếp tục</h2>
              <p className="mt-4 text-sm">Giao dịch thanh toán được gắn với tài khoản của bạn.</p>
              <button type="button" className="mt-5 underline" onClick={() => setLoginOpen(true)}>
                Đăng nhập
              </button>
              {account.status === 'error' && (
                <p role="alert" className="mt-4">
                  Không thể tải trạng thái tài khoản.
                </p>
              )}
            </>
          ) : attemptId ? (
            <>
              <ApiResourceMessage state={attempt} />
              {attempt.status === 'ready' && (
                <>
                  <h2 className="text-xl font-bold">Chưa cấu hình cổng thanh toán</h2>
                  <p className="mt-4 text-sm">
                    Đơn hàng và yêu cầu thanh toán đã được ghi nhận. Hệ thống chưa cấp liên kết hoặc
                    mã QR thanh toán.
                  </p>
                  <p className="mt-5 rounded bg-white/15 p-4 text-sm">
                    Trạng thái thanh toán:{' '}
                    <strong>{label(attemptStatusLabels, attempt.data.data.status)}</strong>
                  </p>
                </>
              )}
            </>
          ) : order.status === 'ready' && order.data.status !== 'awaiting_payment' ? (
            <ClosedOrder status={order.data.status} />
          ) : (
            <>
              <h2 className="text-xl font-bold">Sẵn sàng kiểm tra thanh toán</h2>
              <p className="mt-4 text-sm">
                Cổng thanh toán sẽ được mở khi nhà cung cấp được cấu hình. Trang này không tạo mã QR
                giả.
              </p>
              {error && (
                <p role="alert" className="mt-4 rounded bg-white/15 p-3 text-sm">
                  {error}
                </p>
              )}
              <Button
                disabled={attemptBusy || order.status !== 'ready'}
                className="mt-6"
                onClick={startPayment}
              >
                {attemptBusy ? 'Đang xử lý…' : 'Bắt đầu thanh toán'}
              </Button>
            </>
          )}
        </section>
      </div>
      {loginOpen && (
        <AuthDialog
          mode="login"
          close={() => setLoginOpen(false)}
          signedIn={() => {
            setLoginOpen(false)
            window.dispatchEvent(new Event('cine-auth-changed'))
          }}
        />
      )}
      <footer className="mt-auto border-t bg-[#f8f8f8] px-5 py-6 text-center text-sm text-gray-500">
        Khả năng thanh toán phụ thuộc vào nhà cung cấp đã cấu hình.
      </footer>
    </main>
  )
}
