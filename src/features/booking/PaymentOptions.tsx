import { useState } from 'react'
import { Link } from '../../components'
import type { BookingDraft } from './model'
import { paymentMethods } from '../../fixtures/payment'
export function PaymentOptions({
  draft,
  onChange,
}: {
  draft: BookingDraft
  onChange: (patch: Partial<BookingDraft>) => void
}) {
  const [code, setCode] = useState(draft.voucher)
  const [message, setMessage] = useState('')
  return (
    <div className="space-y-8">
      <section className="bg-white p-4">
        <h1 className="mb-6 text-lg">Khuyến mãi</h1>
        <label className="block text-sm font-semibold">Mã khuyến mãi</label>
        <div className="mt-2 flex max-w-[460px] gap-4">
          <input
            aria-label="Mã khuyến mãi"
            className="min-w-0 flex-1 border border-line px-3 py-3"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button
            className="rounded bg-brand px-10 text-white"
            onClick={() => {
              const valid = code.trim().toUpperCase() === 'CINE20'
              onChange({ voucher: valid ? 'CINE20' : '' })
              setMessage(
                valid
                  ? 'Đã áp dụng ưu đãi mẫu 20.000 ₫.'
                  : 'Mã không hợp lệ. Vui lòng kiểm tra lại.',
              )
            }}
          >
            Áp Dụng
          </button>
        </div>
        <p className="mt-2 text-xs text-muted">
          Lưu ý: Có thể áp dụng nhiều vouchers vào 1 lần thanh toán
        </p>
        {message && (
          <p role="status" className="mt-3 text-sm">
            {message}
          </p>
        )}
        {draft.voucher && (
          <button
            className="mt-3 text-sm text-brand"
            onClick={() => {
              onChange({ voucher: '' })
              setCode('')
              setMessage('Đã gỡ mã ưu đãi.')
            }}
          >
            Gỡ mã
          </button>
        )}
        <details className="mt-5 text-sm">
          <summary className="cursor-pointer font-semibold">Khuyến mãi của bạn</summary>
          <p className="py-4 text-muted">
            Chưa có khuyến mãi cá nhân. Mã dùng thử CINE20 giảm 20.000 ₫ trong giao diện mẫu.
          </p>
        </details>
        <details className="mb-1 mt-8 text-sm">
          <summary className="cursor-pointer font-semibold">Bạn đang có 0 Stars</summary>
          <p className="py-4 text-muted">Bạn chưa có Stars để sử dụng.</p>
          <button disabled className="rounded border px-4 py-2 text-muted">
            Sử dụng Stars
          </button>
        </details>
      </section>
      <section className="bg-white p-4">
        <fieldset>
          <legend className="mb-4 text-lg">Phương thức thanh toán</legend>
          <div className="space-y-7">
            {paymentMethods.map((method) => (
              <label
                key={method.id}
                className="flex cursor-pointer items-center gap-4 text-sm leading-6"
              >
                <input
                  aria-label={method.id}
                  type="radio"
                  name="payment"
                  checked={draft.payment === method.id}
                  onChange={() => onChange({ payment: method.id })}
                />
                <img src={method.logo} alt="" className="h-10 w-[50px] object-contain" />
                <span>{method.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="mt-12 text-sm leading-6">
          <span className="text-red-500">(*)</span> Bằng việc click/chạm vào THANH TOÁN bên phải,
          bạn đã xác nhận hiểu rõ các{' '}
          <Link to="/legal/terms" className="text-[#034ea2]">
            Quy Định Giao Dịch Trực Tuyến
          </Link>{' '}
          của CineVerse Cinema.
        </p>
      </section>
    </div>
  )
}
