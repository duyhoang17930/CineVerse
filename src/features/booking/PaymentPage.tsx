import { useEffect, useState } from 'react'
import { Button, Link, useNavigate } from '../../components'
import { Dialog } from '../reference'
import { OrderSummary } from './OrderSummary'
import { initialDraft, readDraft, saveDraft, money, totals } from './model'
export function PaymentPage({ search }: { search: string }) {
  const [draft, setDraft] = useState(() => readDraft() || initialDraft('?snapshot=54'))
  const [cancel, setCancel] = useState(false)
  const [now, setNow] = useState(Date.now())
  const navigate = useNavigate()
  useEffect(() => {
    if (new URLSearchParams(search).has('snapshot')) {
      const demo = { ...initialDraft('?snapshot=54'), status: 'pending' as const }
      setDraft(demo)
      saveDraft(demo)
    }
  }, [search])
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const expired = draft.expires > 0 && draft.expires <= now
  const seconds = Math.max(0, Math.ceil((draft.expires - now) / 1000))
  const momo = draft.payment === 'MoMo'
  return (
    <main className="min-h-screen bg-[#f8f8f8]">
      <header className="border-b bg-white p-6">
        <div className="container-page flex items-center justify-between">
          <Link to="/" className="text-xl font-bold text-brand">
            CineVerse
          </Link>
          <h1 className={'text-xl font-bold ' + (momo ? 'text-pink-700' : 'text-blue-700')}>
            {draft.payment}
          </h1>
        </div>
      </header>
      <div className="mx-auto grid max-w-5xl gap-8 px-5 py-12 md:grid-cols-2">
        <div>
          <h2 className="mb-5 text-xl font-bold">Thông tin đơn hàng</h2>
          <OrderSummary draft={draft} />
          <dl className="mt-5 space-y-3 rounded border border-line bg-white p-5 text-sm">
            <div className="flex justify-between">
              <dt>Nhà cung cấp</dt>
              <dd>CineVerse</dd>
            </div>
            <div className="flex justify-between">
              <dt>Mã đơn hàng mẫu</dt>
              <dd>CV-DEMO-1027</dd>
            </div>
            <div className="flex justify-between">
              <dt>Số tiền</dt>
              <dd className="font-bold">{money(totals(draft).total)}</dd>
            </div>
          </dl>
        </div>
        <section className="rounded border border-line bg-white p-8 text-center">
          <h2 className="text-xl font-bold">
            {expired
              ? 'Giao dịch hết hạn'
              : draft.status === 'cancelled'
                ? 'Giao dịch đã hủy'
                : momo
                  ? 'Quét mã bằng ứng dụng MoMo'
                  : 'Thanh toán qua ' + draft.payment}
          </h2>
          {!expired && draft.status !== 'cancelled' && (
            <>
              <div
                className={
                  'mx-auto my-7 grid size-56 place-items-center rounded-xl border-4 border-dashed p-8 ' +
                  (momo ? 'border-pink-600 text-pink-700' : 'border-blue-600 text-blue-700')
                }
              >
                <div>
                  <span className="text-5xl font-black">{momo ? 'MoMo' : 'PAY'}</span>
                  <p className="mt-4 text-sm">Khu vực mã QR thanh toán</p>
                  <strong className="mt-2 block text-xs">BẢN XEM TRƯỚC</strong>
                </div>
              </div>
              <p className="text-sm text-muted">
                Chờ thanh toán · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
              </p>
              <p className="mt-5 text-xs leading-6 text-muted">
                Đây là giao diện mẫu. Mã thanh toán thật được cung cấp bởi dịch vụ thanh toán sau
                khi tích hợp.
              </p>
            </>
          )}
          <div className="mt-7 flex flex-col gap-3">
            <Button variant="outline" onClick={() => navigate('/booking?step=payment')}>
              Quay lại đơn hàng
            </Button>
            {!expired && draft.status !== 'cancelled' ? (
              <button className="text-sm text-red-600" onClick={() => setCancel(true)}>
                Hủy thanh toán
              </button>
            ) : (
              <Button
                onClick={() => {
                  const renewed = {
                    ...draft,
                    expires: expired ? 0 : draft.expires,
                    seats: expired ? [] : draft.seats,
                    quantities: expired ? {} : draft.quantities,
                    status: 'draft' as const,
                  }
                  saveDraft(renewed)
                  navigate('/booking?step=' + (expired ? 'selection' : 'payment'))
                }}
              >
                Thử lại
              </Button>
            )}
          </div>
        </section>
      </div>
      {cancel && (
        <Dialog title="Hủy thanh toán" onClose={() => setCancel(false)}>
          <p>Bạn muốn quay lại chọn phương thức thanh toán?</p>
          <div className="mt-6 flex gap-3">
            <Button variant="outline" onClick={() => setCancel(false)}>
              Đóng
            </Button>
            <Button
              onClick={() => {
                const next = { ...draft, status: 'cancelled' as const }
                saveDraft(next)
                setDraft(next)
                setCancel(false)
              }}
            >
              Xác nhận hủy
            </Button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
