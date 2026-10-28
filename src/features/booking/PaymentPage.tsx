import { useEffect, useState } from 'react'
import { Button, Link, useNavigate } from '../../components'
import { Dialog } from '../../components/Dialog'
import { bookingMovies, readDraft, saveDraft, money, totals } from './model'
import { apiMode } from '../../api/mode'
import { ApiPaymentPage } from './ApiPaymentPage'

export function PaymentPage({ search }: { search: string }) {
  return apiMode ? <ApiPaymentPage search={search} /> : <FixturePaymentPage search={search} />
}

function FixturePaymentPage({ search }: { search: string }) {
  const [draft, setDraft] = useState(readDraft)
  const [cancel, setCancel] = useState(false)
  const [now, setNow] = useState(Date.now())
  const navigate = useNavigate()
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  if (!draft || !draft.seats.length)
    return (
      <main className="container-page py-20">
        <h1 className="text-2xl">Chưa có đơn hàng thanh toán</h1>
        <Link to="/booking">Chọn suất chiếu</Link>
      </main>
    )
  const expired = draft.expires <= now
  const failed = new URLSearchParams(search).get('state') === 'error'
  const seconds = Math.max(0, Math.ceil((draft.expires - now) / 1000))
  const momo = draft.payment === 'MoMo'
  const active = !expired && !failed && draft.status !== 'cancelled'
  const movie = bookingMovies.find((m) => m.slug === draft.movie)
  const returnToOrder = () => navigate('/booking?step=payment')
  return (
    <main className="flex min-h-screen flex-col bg-gradient-to-b from-[#fff8fc] to-white text-[#333]">
      <header className="border-b border-pink-100 bg-white px-5 py-3">
        <div className="mx-auto flex max-w-[1110px] items-center gap-5">
          <span className="grid size-12 place-items-center rounded-lg bg-[#a50064] font-bold text-white">
            {momo ? (
              <span className="text-center text-2xl font-black leading-[18px]">
                mo
                <br />
                mo
              </span>
            ) : (
              'PAY'
            )}
          </span>
          <h1 className="text-lg">Cổng thanh toán {draft.payment}</h1>
        </div>
      </header>
      <div className="mx-auto grid max-w-[950px] w-full items-start gap-7 px-5 py-7 md:grid-cols-[283px_1fr]">
        <aside>
          <section className="overflow-hidden rounded-lg border border-gray-200 bg-white">
            <h2 className="px-7 pt-4 text-xl font-semibold">Thông tin đơn hàng</h2>
            <dl className="px-7 text-base [&>div]:border-b [&>div]:border-gray-200 [&>div]:py-4 [&>div:last-child]:border-0">
              <div>
                <dt className="mb-2 text-gray-500">Nhà cung cấp</dt>
                <dd className="flex items-center gap-3 font-semibold">
                  <img
                    src="/assets/reference/image-2f071afa.jpg"
                    alt="Galaxy Cinema"
                    className="size-10 border border-gray-200"
                  />
                  Galaxy Cinema
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Mã đơn hàng mẫu</dt>
                <dd className="mt-2 font-semibold">CV-DEMO-1027</dd>
              </div>
              <div>
                <dt className="text-gray-500">Phí vận chuyển</dt>
                <dd className="mt-2 font-semibold">0đ</dd>
              </div>
              <div>
                <dt className="text-gray-500">Mô tả</dt>
                <dd
                  className="mt-2 truncate font-semibold"
                  title={
                    movie?.title +
                    ' · ' +
                    draft.day +
                    ' · ' +
                    draft.time +
                    ' · ' +
                    draft.seats.join(', ')
                  }
                >
                  {movie?.title} · {draft.time} · Ghế {draft.seats.join(', ')}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Số tiền</dt>
                <dd className="mt-2 text-[28px]" data-testid="order-total">
                  {money(totals(draft).total)}
                </dd>
              </div>
            </dl>
          </section>
          <div className="mt-5 rounded-lg bg-[#fbe5f1] p-5 text-center text-sm">
            <p>Đơn hàng sẽ hết hạn sau:</p>
            <div role="timer" className="mt-3 flex justify-center gap-3">
              {[Math.floor(seconds / 60), seconds % 60].map((n, i) => (
                <div key={i}>
                  <strong className="block rounded bg-[#f5c9e1] px-5 py-2 text-xl">
                    {String(n).padStart(2, '0')}
                  </strong>
                  <span className="text-xs">{i ? 'Giây' : 'Phút'}</span>
                </div>
              ))}
            </div>
          </div>
          <button onClick={returnToOrder} className="mt-6 w-full text-sm text-[#a50064]">
            ← Quay lại đơn hàng
          </button>
        </aside>
        <section className="overflow-hidden rounded-lg bg-gradient-to-b from-[#e31491] to-[#bf0e7b] text-center text-white shadow-md">
          {momo && (
            <img
              src="/assets/reference/top-banner-qr-889b1574.png"
              alt="Thanh toán với MoMo"
              className="mx-auto mt-7 w-[320px] max-w-[80%]"
            />
          )}
          <div className="px-6 pb-8 pt-3">
            <h2 className={active && momo ? 'sr-only' : 'text-xl font-bold'}>
              {expired
                ? 'Giao dịch hết hạn'
                : failed
                  ? 'Không thể kết nối thanh toán'
                  : draft.status === 'cancelled'
                    ? 'Giao dịch đã hủy'
                    : momo
                      ? 'Quét mã bằng ứng dụng MoMo'
                      : 'Thanh toán qua ' + draft.payment}
            </h2>
            {active && (
              <>
                <div className="mx-auto mb-6 mt-2 grid aspect-square w-full max-w-[280px] place-items-center rounded-xl bg-white p-6 text-[#a50064]">
                  <div className="flex h-full w-full flex-col items-center justify-center border-8 border-double border-pink-200">
                    <strong className="text-4xl">{momo ? 'MoMo' : draft.payment}</strong>
                    <span className="mt-5 text-sm font-bold">QR DEMO</span>
                    <span className="mt-2 text-xs">Không dùng để thanh toán</span>
                  </div>
                </div>
                <p className="text-sm leading-6">
                  Mở ứng dụng {draft.payment} để quét mã.
                  <br />
                  Bản xem trước — mã giao dịch thật chưa được cấp.
                </p>
                <p className="mt-5 text-sm">Đang chờ thanh toán…</p>
              </>
            )}
            {!active && (
              <p role="status" className="my-10">
                {expired
                  ? 'Vui lòng chọn lại suất và ghế để tạo đơn mới.'
                  : 'Bạn có thể quay lại đơn hàng để thử lại.'}
              </p>
            )}
            {active ? (
              <button className="mt-5 text-sm underline" onClick={() => setCancel(true)}>
                Hủy thanh toán
              </button>
            ) : (
              <Button
                className="mt-6"
                onClick={() => {
                  const next = {
                    ...draft,
                    expires: expired ? 0 : draft.expires,
                    seats: expired ? [] : draft.seats,
                    quantities: expired ? {} : draft.quantities,
                    status: 'draft' as const,
                  }
                  saveDraft(next)
                  navigate('/booking?step=' + (expired ? 'selection' : 'payment'))
                }}
              >
                Thử lại
              </Button>
            )}
          </div>
        </section>
      </div>
      <footer className="mt-auto border-t bg-[#f8f8f8] px-5 py-6 text-center text-sm text-gray-500">
        Bạn cần hỗ trợ? <a href="tel:1900545441">1900 5454 41</a> ·{' '}
        <a href="mailto:hotro@momo.vn">hotro@momo.vn</a>
      </footer>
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
