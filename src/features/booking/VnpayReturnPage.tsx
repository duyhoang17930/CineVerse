import { Link } from '../../components'
import { InlineLoader } from '../../components/PageLoader'
import { publicApi } from '../../api/public-api'
import { useApiResource, ApiResourceMessage } from '../../api/use-resource'
import {
  PaymentShell,
  attemptStatusLabels,
  label,
  money,
  paymentPath,
  readPaymentOrder,
  shopPath,
} from './ApiPaymentPage'

function shopResultText(status: string): string {
  if (status === 'succeeded')
    return 'Thanh toán đã được xác nhận. Vui lòng lưu lại mã đơn hàng để đối chiếu khi cần.'
  if (status === 'late_success' || status === 'reconciliation_required')
    return 'Thanh toán đến sau khi đơn hàng đã đóng. Đơn hàng đang được đối soát để hoàn tiền. Vui lòng không thanh toán lại.'
  if (status === 'cancelled')
    return 'Bạn đã hủy giao dịch trên cổng VNPAY. Sản phẩm vẫn được giữ đến hết thời gian giữ hàng.'
  if (status === 'pending')
    return 'Giao dịch đang chờ VNPAY xác nhận. Vui lòng kiểm tra lại sau ít phút.'
  return 'Giao dịch không thành công. Bạn có thể thử thanh toán lại khi sản phẩm vẫn đang được giữ.'
}

/**
 * VNPay sends the customer back here (VNPAY_RETURN_URL) with a signed result in the query.
 * The result is verified by the Payments service; this page only shows the outcome.
 */
export function VnpayReturnPage({ search }: { search: string }) {
  const hasResult = new URLSearchParams(search).has('vnp_SecureHash')
  const result = useApiResource(
    'vnpay-return:' + search,
    () => publicApi.payments.vnpayReturn(search),
    hasResult,
  )
  const orderId = result.status === 'ready' ? result.data.data.orderId : ''
  const orderType = result.status === 'ready' ? result.data.data.orderType : 'booking'
  const shop = orderType === 'retail'
  const order = useApiResource(
    'vnpay-return-order:' + orderType + ':' + orderId,
    () => readPaymentOrder(orderType, orderId),
    Boolean(orderId),
  )

  const attempt = result.status === 'ready' ? result.data.data : null
  const status = attempt?.status ?? ''
  const succeeded = status === 'succeeded'
  const late = status === 'late_success' || status === 'reconciliation_required'
  const retryable = status === 'failed' || status === 'cancelled'

  const aside = (
    <>
      <h2 className="text-xl font-semibold">Thông tin đơn hàng</h2>
      {!hasResult && <p className="mt-4 text-sm">Không có kết quả thanh toán.</p>}
      <ApiResourceMessage state={result} />
      {attempt && (
        <dl className="mt-4 space-y-4 text-left text-sm">
          <div>
            <dt className="text-gray-500">Mã đơn</dt>
            <dd className="mt-1 break-all font-semibold">{attempt.orderId}</dd>
          </div>
          {order.status === 'ready' && order.data.seatIds.length > 0 && (
            <div>
              <dt className="text-gray-500">Ghế</dt>
              <dd className="mt-1 font-semibold">{order.data.seatIds.join(', ')}</dd>
            </div>
          )}
          {order.status === 'ready' && order.data.items.length > 0 && (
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
              {money(attempt.amount, attempt.currency)}
            </dd>
          </div>
          {result.status === 'ready' && result.data.provider.transactionNo && (
            <div>
              <dt className="text-gray-500">Mã giao dịch VNPAY</dt>
              <dd className="mt-1 font-semibold">{result.data.provider.transactionNo}</dd>
            </div>
          )}
        </dl>
      )}
    </>
  )

  return (
    <PaymentShell aside={aside}>
      {!hasResult ? (
        <>
          <h2 className="text-xl font-bold">Không tìm thấy kết quả thanh toán</h2>
          <Link to="/booking" className="mt-6 inline-block text-sm text-[#005baa]">
            Quay lại đặt vé
          </Link>
        </>
      ) : result.status === 'loading' ? (
        <InlineLoader label="Đang xác minh giao dịch…" />
      ) : result.status === 'error' ? (
        <p className="text-sm">Không thể xác minh kết quả thanh toán.</p>
      ) : (
        <div role="status">
          <p
            className={
              'mx-auto grid size-16 place-items-center rounded-full text-3xl font-bold text-white ' +
              (succeeded ? 'bg-green-600' : late ? 'bg-amber-500' : 'bg-red-600')
            }
            aria-hidden="true"
          >
            {succeeded ? '✓' : late ? '!' : '×'}
          </p>
          <h2 className="mt-4 text-xl font-bold">
            {succeeded
              ? shop
                ? 'Thanh toán thành công'
                : 'Đặt vé thành công'
              : label(attemptStatusLabels, status)}
          </h2>
          <p className="mt-4 text-sm">
            {shop
              ? shopResultText(status)
              : succeeded
                ? 'Thanh toán đã được xác nhận và ghế của bạn đã được giữ chắc chắn. Vui lòng xuất trình mã đơn tại quầy vé.'
                : late
                  ? 'Thanh toán đến sau khi thời gian giữ ghế kết thúc. Đơn hàng đang được đối soát; bộ phận hỗ trợ sẽ liên hệ để hoàn tiền hoặc xếp lại ghế. Vui lòng không thanh toán lại.'
                  : status === 'cancelled'
                    ? 'Bạn đã hủy giao dịch trên cổng VNPAY. Ghế vẫn được giữ đến hết thời gian giữ ghế.'
                    : status === 'pending'
                      ? 'Giao dịch đang chờ VNPAY xác nhận. Vui lòng kiểm tra lại sau ít phút.'
                      : 'Giao dịch không thành công. Bạn có thể thử thanh toán lại khi ghế vẫn đang được giữ.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {retryable && order.status === 'ready' && order.data.status === 'awaiting_payment' && (
              <Link
                to={paymentPath(orderType, attempt!.orderId)}
                className="rounded bg-[#005baa] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#004a8c]"
              >
                Thanh toán lại
              </Link>
            )}
            <Link
              to={
                shop
                  ? succeeded
                    ? '/membership/orders'
                    : shopPath
                  : succeeded
                    ? '/membership/tickets'
                    : '/booking'
              }
              className="rounded border border-[#005baa] px-6 py-2.5 text-sm font-semibold text-[#005baa]"
            >
              {shop
                ? succeeded
                  ? 'Xem đơn hàng'
                  : 'Quay lại CineTag'
                : succeeded
                  ? 'Xem vé đã đặt'
                  : 'Quay lại đặt vé'}
            </Link>
          </div>
        </div>
      )}
    </PaymentShell>
  )
}
