import { useState } from 'react'
import { Button } from '../../components'
import type { BookingDraft } from './model'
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
    <section>
      <h1 className="section-title">Thanh toán</h1>
      <h2 className="mt-7 font-bold">Thông tin khách hàng</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <label className="ui-label">
          Họ tên
          <input className="ui-input" autoComplete="name" placeholder="Tên khách hàng" />
        </label>
        <label className="ui-label">
          Email
          <input
            type="email"
            className="ui-input"
            autoComplete="email"
            placeholder="email@example.com"
          />
        </label>
      </div>
      <details className="my-6 rounded border border-line p-4" open>
        <summary className="cursor-pointer font-bold">Mã khuyến mãi / Voucher</summary>
        <p className="my-3 text-xs text-muted">Mã thử nghiệm: CINE20 giảm 20.000 ₫.</p>
        <div className="flex gap-2">
          <input
            aria-label="Mã khuyến mãi"
            className="ui-input"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <Button
            onClick={() => {
              const valid = code.trim().toUpperCase() === 'CINE20'
              onChange({ voucher: valid ? 'CINE20' : '' })
              setMessage(
                valid ? 'Đã áp dụng ưu đãi mẫu.' : 'Mã không hợp lệ. Vui lòng kiểm tra lại.',
              )
            }}
          >
            Áp dụng
          </Button>
        </div>
        {message && (
          <p role="status" className="mt-3 text-sm">
            {message}
          </p>
        )}
        {draft.voucher && (
          <button
            className="mt-3 text-xs text-brand"
            onClick={() => {
              onChange({ voucher: '' })
              setCode('')
              setMessage('Đã gỡ mã ưu đãi.')
            }}
          >
            Gỡ mã
          </button>
        )}
      </details>
      <details className="my-6 rounded border border-line p-4">
        <summary className="cursor-pointer font-bold">Sử dụng Stars</summary>
        <p className="mt-4 text-sm">
          Số dư mẫu: 0 Stars. Đăng nhập để xem điểm tích lũy khi kết nối dịch vụ thành viên.
        </p>
      </details>
      <fieldset>
        <legend className="mb-4 font-bold">Phương thức thanh toán</legend>
        <div className="space-y-3">
          {['MoMo', 'VNPAY', 'ZaloPay', 'Thẻ ATM nội địa', 'Visa / Mastercard'].map((method, i) => (
            <label
              key={method}
              className={
                'flex cursor-pointer items-center gap-4 rounded border p-4 ' +
                (draft.payment === method ? 'border-brand bg-orange-50' : 'border-line')
              }
            >
              <input
                type="radio"
                aria-label={method}
                name="payment"
                value={method}
                checked={draft.payment === method}
                onChange={() => onChange({ payment: method })}
              />
              <span
                className={
                  'grid size-10 place-items-center rounded text-xs font-bold text-white ' +
                  ['bg-pink-700', 'bg-blue-700', 'bg-sky-500', 'bg-green-700', 'bg-indigo-700'][i]
                }
              >
                {['M', 'VN', 'Z', 'ATM', 'V'][i]}
              </span>
              <span className="text-sm font-bold">{method}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="mt-5 text-xs text-muted">
        Giao diện thanh toán mô phỏng. Không thu tiền hoặc gửi dữ liệu thẻ.
      </p>
    </section>
  )
}
