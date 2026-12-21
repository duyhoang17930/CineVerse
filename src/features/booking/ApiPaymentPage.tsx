import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, Link, useNavigate } from '../../components'
import { createIdempotencyKey, publicApi, type PaymentOrderType } from '../../api/public-api'
import { useApiResource, ApiResourceMessage } from '../../api/use-resource'
import { customerErrorMessage } from '../../api/customer-errors'
import { AuthDialog } from '../SiteHeader'

export const orderStatusLabels: Record<string, string> = {
  awaiting_payment: 'Chờ thanh toán',
  paid: 'Đã thanh toán',
  confirmed: 'Đã xác nhận',
  fulfilled: 'Đã giao hàng',
  refund_pending: 'Đang hoàn tiền',
  refunded: 'Đã hoàn tiền',
  expired: 'Đã hết hạn',
  cancelled: 'Đã hủy',
  reconciliation: 'Đang đối soát',
}
export const attemptStatusLabels: Record<string, string> = {
  provider_unconfigured: 'Chưa kết nối cổng thanh toán',
  pending: 'Đang chờ thanh toán',
  succeeded: 'Thanh toán thành công',
  failed: 'Thanh toán thất bại',
  cancelled: 'Đã hủy thanh toán',
  late_success: 'Thanh toán trễ, đang xử lý',
  refund_pending: 'Đang hoàn tiền',
  refunded: 'Đã hoàn tiền',
  reconciliation_required: 'Đang đối soát',
}
export const label = (labels: Record<string, string>, value: string) =>
  labels[value] ?? 'Đang cập nhật'

export const money = (amount: number, currency: string) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(
    amount,
  )

/** The CineTag shop landing page. */
export const shopPath = '/cinetag/movie-verse'

/** Reads a ticket or shop order in the shape the payment pages show. */
export async function readPaymentOrder(orderType: PaymentOrderType, orderId: string) {
  if (orderType === 'booking') {
    const { data } = await publicApi.booking.getOrder(orderId)
    return { ...data, items: [] as string[] }
  }
  const { data } = await publicApi.retail.getOrder(orderId)
  return {
    ...data,
    seatIds: [] as string[],
    items: data.lines.map((line) => line.productTitle + ' × ' + line.quantity),
  }
}

export function paymentPath(orderType: PaymentOrderType, orderId: string) {
  return (
    '/payment/preview?orderId=' +
    encodeURIComponent(orderId) +
    (orderType === 'retail' ? '&type=retail' : '')
  )
}

/** An order that can no longer be paid: explain why and point to the next step. */
function ClosedOrder({ status, orderType }: { status: string; orderType: PaymentOrderType }) {
  const done = status === 'paid' || status === 'confirmed' || status === 'fulfilled'
  const refund = status === 'refund_pending' || status === 'refunded'
  const shop = orderType === 'retail'
  const title =
    status === 'expired'
      ? 'Đơn hàng đã hết hạn thanh toán'
      : status === 'cancelled'
        ? 'Đơn hàng đã bị hủy'
        : done
          ? 'Đơn hàng đã được thanh toán'
          : refund
            ? label(orderStatusLabels, status)
            : 'Đơn hàng đang được đối soát'
  const detail =
    status === 'expired'
      ? shop
        ? 'Thời gian giữ hàng đã kết thúc và sản phẩm đã được mở bán lại. Vui lòng tạo đơn hàng mới.'
        : 'Thời gian giữ ghế đã kết thúc và ghế đã được mở lại cho khách khác. Vui lòng chọn lại suất chiếu và ghế để đặt vé mới.'
      : status === 'cancelled'
        ? shop
          ? 'Sản phẩm của đơn hàng này đã được mở bán lại. Bạn có thể tạo đơn hàng mới bất cứ lúc nào.'
          : 'Ghế của đơn hàng này đã được mở lại. Bạn có thể đặt vé mới bất cứ lúc nào.'
        : done
          ? shop
            ? 'Đơn hàng của bạn đã được ghi nhận. Không cần thanh toán thêm.'
            : 'Vé của bạn đã được ghi nhận. Không cần thanh toán thêm cho đơn hàng này.'
          : refund
            ? 'Đơn hàng này đang hoặc đã được hoàn tiền. Vui lòng không thanh toán lại.'
            : 'Chúng tôi đang kiểm tra giao dịch với cổng thanh toán. Vui lòng không thanh toán lại.'
  return (
    <div role="status">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mt-4 text-sm">{detail}</p>
      {(status === 'expired' || status === 'cancelled') && (
        <Link
          to={shop ? shopPath : '/booking'}
          className="mt-6 inline-block rounded bg-[#005baa] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#004a8c]"
        >
          {shop ? 'Tiếp tục mua hàng' : 'Đặt vé mới'}
        </Link>
      )}
    </div>
  )
}

/** Shared page frame for the payment and VNPay return pages. */
export function PaymentShell({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col bg-[#f4f7fb] text-[#333]">
      <header className="border-b border-[#dbe4f0] bg-white px-5 py-4">
        <div className="mx-auto flex max-w-[1110px] items-center gap-4">
          <span className="grid h-12 place-items-center rounded-lg bg-[#005baa] px-3 text-sm font-bold text-white">
            VNPAY
          </span>
          <h1 className="text-lg">Thanh toán trực tuyến</h1>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-[950px] flex-1 items-start gap-7 px-4 py-8 md:grid-cols-[283px_1fr]">
        <aside className="rounded-lg border border-gray-200 bg-white p-6">{aside}</aside>
        <section className="rounded-lg border border-gray-200 bg-white p-7 text-center shadow-sm">
          {children}
        </section>
      </div>
      <footer className="mt-auto border-t bg-white px-5 py-6 text-center text-sm text-gray-500">
        Thanh toán an toàn qua cổng VNPAY: ứng dụng ngân hàng (VNPAY-QR), thẻ ATM nội địa, thẻ quốc
        tế.
      </footer>
    </main>
  )
}

export function ApiPaymentPage({ search }: { search: string }) {
  const params = new URLSearchParams(search)
  const orderId = params.get('orderId') || ''
  const attemptId = params.get('attemptId') || ''
  const orderType: PaymentOrderType = params.get('type') === 'retail' ? 'retail' : 'booking'
  const shop = orderType === 'retail'
  const navigate = useNavigate()
  const [attemptBusy, setAttemptBusy] = useState(false)
  const [error, setError] = useState('')
  const [loginOpen, setLoginOpen] = useState(false)
  const attemptKey = useRef<string | null>(null)
  const account = useApiResource('payment-account-session', () => publicApi.auth.session())
  const order = useApiResource(
    'payment-order:' + orderType + ':' + orderId,
    () => readPaymentOrder(orderType, orderId),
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
        orderType,
      )
      if (result.paymentUrl) {
        window.location.assign(result.paymentUrl)
        return
      }
      navigate(paymentPath(orderType, orderId) + '&attemptId=' + encodeURIComponent(result.data.id))
    } catch (cause) {
      setError(customerErrorMessage(cause, 'Chưa thể bắt đầu thanh toán. Vui lòng thử lại sau.'))
    }
    setAttemptBusy(false)
  }

  const aside = (
    <>
      <h2 className="text-xl font-semibold">Thông tin đơn hàng</h2>
      <ApiResourceMessage state={order} />
      {order.status === 'ready' && (
        <dl className="mt-4 space-y-4 text-left text-sm">
          <div>
            <dt className="text-gray-500">Mã đơn</dt>
            <dd className="mt-1 break-all font-semibold">{order.data.id}</dd>
          </div>
          <div>
            <dt className="text-gray-500">Trạng thái</dt>
            <dd className="mt-1 font-semibold">{label(orderStatusLabels, order.data.status)}</dd>
          </div>
          {order.data.seatIds.length > 0 && (
            <div>
              <dt className="text-gray-500">Ghế</dt>
              <dd className="mt-1 font-semibold">{order.data.seatIds.join(', ')}</dd>
            </div>
          )}
          {order.data.items.length > 0 && (
            <div>
              <dt className="text-gray-500">Sản phẩm</dt>
              {order.data.items.map((item) => (
                <dd key={item} className="mt-1 font-semibold">
                  {item}
                </dd>
              ))}
            </div>
          )}
          <div>
            <dt className="text-gray-500">Số tiền</dt>
            <dd className="mt-1 text-2xl font-bold text-[#005baa]">
              {money(order.data.totalAmount, order.data.currency)}
            </dd>
          </div>
          {order.data.status === 'awaiting_payment' && (
            <div>
              <dt className="text-gray-500">{shop ? 'Giữ hàng đến' : 'Giữ ghế đến'}</dt>
              <dd className="mt-1 font-semibold">
                {new Date(order.data.expiresAt).toLocaleTimeString('vi-VN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </dd>
            </div>
          )}
        </dl>
      )}
      <Link to={shop ? shopPath : '/booking'} className="mt-6 inline-block text-sm text-[#005baa]">
        {shop ? 'Quay lại CineTag' : 'Quay lại đặt vé'}
      </Link>
    </>
  )

  let content: ReactNode
  if (!account.data?.user) {
    content = (
      <>
        <h2 className="text-xl font-bold">Đăng nhập để tiếp tục</h2>
        <p className="mt-4 text-sm">Giao dịch thanh toán được gắn với tài khoản của bạn.</p>
        <button
          type="button"
          className="mt-5 text-[#005baa] underline"
          onClick={() => setLoginOpen(true)}
        >
          Đăng nhập
        </button>
        {account.status === 'error' && (
          <p role="alert" className="mt-4">
            Không thể tải trạng thái tài khoản.
          </p>
        )}
      </>
    )
  } else if (attemptId) {
    content = (
      <>
        <ApiResourceMessage state={attempt} />
        {attempt.status === 'ready' && (
          <>
            <h2 className="text-xl font-bold">
              {attempt.data.providerAvailable
                ? label(attemptStatusLabels, attempt.data.data.status)
                : 'Chưa cấu hình cổng thanh toán'}
            </h2>
            {attempt.data.paymentUrl ? (
              <>
                <p className="mt-4 text-sm">Giao dịch VNPAY của đơn hàng này vẫn đang mở.</p>
                <Button
                  className="mt-6"
                  onClick={() => window.location.assign(attempt.data.paymentUrl!)}
                >
                  Tiếp tục thanh toán VNPAY
                </Button>
              </>
            ) : (
              <p className="mt-4 text-sm">
                {attempt.data.providerAvailable
                  ? 'Giao dịch này không còn thanh toán được.'
                  : 'Đơn hàng và yêu cầu thanh toán đã được ghi nhận. Hệ thống chưa cấp liên kết thanh toán.'}
              </p>
            )}
          </>
        )}
      </>
    )
  } else if (order.status === 'ready' && order.data.status !== 'awaiting_payment') {
    content = <ClosedOrder status={order.data.status} orderType={orderType} />
  } else {
    content = (
      <>
        <h2 className="text-xl font-bold">Thanh toán qua VNPAY</h2>
        <p className="mt-4 text-sm">
          Bạn sẽ được chuyển sang cổng VNPAY để thanh toán bằng ứng dụng ngân hàng, thẻ ATM hoặc thẻ
          quốc tế. Sau khi thanh toán, hệ thống sẽ đưa bạn trở lại CineVerse.
        </p>
        {error && (
          <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <Button
          disabled={attemptBusy || order.status !== 'ready'}
          className="mt-6"
          onClick={startPayment}
        >
          {attemptBusy ? 'Đang chuyển sang VNPAY…' : 'Thanh toán với VNPAY'}
        </Button>
      </>
    )
  }

  return (
    <>
      <PaymentShell aside={aside}>{content}</PaymentShell>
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
    </>
  )
}
