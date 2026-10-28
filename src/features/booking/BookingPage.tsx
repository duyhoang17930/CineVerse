import { useEffect, useState } from 'react'
import { Button, Link, useNavigate } from '../../components'
import { Dialog } from '../../components/Dialog'
import { Concessions } from './Concessions'
import { OrderSummary } from './OrderSummary'
import { PaymentOptions } from './PaymentOptions'
import { SeatPicker } from './SeatPicker'
import { Selection } from './Selection'
import { initialDraft, saveDraft, steps, type BookingDraft } from './model'

export function BookingPage({ search }: { search: string }) {
  const navigate = useNavigate()
  const params = new URLSearchParams(search)
  const [draft, setDraft] = useState(() => initialDraft(search))
  const [error, setError] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [cancel, setCancel] = useState(false)
  const [terms, setTerms] = useState(false)
  const [now, setNow] = useState(Date.now())
  const requested = Math.max(0, steps.indexOf(params.get('step') as (typeof steps)[number]))
  const validSession = Boolean(draft.city && draft.movie && draft.cinema && draft.time)
  const step = !validSession ? 0 : requested > 1 && !draft.seats.length ? 1 : requested
  const expired = draft.expires > 0 && draft.expires <= now
  const remaining = Math.max(0, Math.ceil((draft.expires - now) / 1000))
  useEffect(() => {
    saveDraft(draft)
  }, [draft])
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    setConfirmed(new URLSearchParams(search).get('confirm') === '1')
    setTerms(false)
    setError('')
  }, [search])
  const patch = (update: Partial<BookingDraft>) => setDraft((d) => ({ ...d, ...update }))
  const select = (update: Partial<BookingDraft>) => {
    patch({ ...update, seats: [], quantities: {}, voucher: '', expires: 0, status: 'draft' })
    setError('')
  }
  const go = (index: number) => {
    setConfirmed(false)
    setError('')
    navigate('/booking?step=' + steps[index])
  }
  const next = () => {
    if (!validSession) {
      setError('Vui lòng chọn khu vực, phim và suất chiếu.')
      return
    }
    if (step === 0) {
      patch({ expires: Date.now() + 600000 })
      go(1)
      return
    }
    if (!draft.seats.length) {
      setError('Vui lòng chọn ít nhất một ghế.')
      return
    }
    if (step === 3) {
      setTerms(false)
      setConfirmed(true)
    } else go(step + 1)
  }
  const toggle = (seat: string) => {
    if (draft.seats.includes(seat)) patch({ seats: draft.seats.filter((s) => s !== seat) })
    else if (draft.seats.length >= 8) setError('Bạn có thể chọn tối đa 8 ghế.')
    else {
      patch({ seats: [...draft.seats, seat] })
      setError('')
    }
  }
  const pay = () => {
    if (!terms || expired) return
    const order = { ...draft, status: 'pending' as const }
    saveDraft(order)
    setDraft(order)
    navigate('/payment/' + (draft.payment === 'MoMo' ? 'momo' : 'preview'))
  }
  return (
    <div className="container-page py-8">
      <div className="mb-7 flex items-center justify-between gap-4">
        <p className="text-xs text-muted">Đặt vé trực tuyến · Giao diện mẫu</p>
        <button onClick={() => setCancel(true)} className="text-sm text-muted">
          Hủy giao dịch
        </button>
      </div>
      <nav
        aria-label="Các bước đặt vé"
        className="mb-8 flex gap-4 overflow-x-auto border-b border-line"
      >
        {['Chọn phim / Rạp / Suất', 'Chọn ghế', 'Chọn thức ăn', 'Thanh toán'].map((label, i) => (
          <button
            key={label}
            disabled={i > step}
            onClick={() => go(i)}
            aria-current={step === i ? 'step' : undefined}
            className={
              'shrink-0 border-b-2 px-3 pb-4 text-sm font-bold disabled:opacity-40 ' +
              (step === i ? 'border-brand text-brand' : 'border-transparent')
            }
          >
            {i + 1}. {label}
          </button>
        ))}
      </nav>
      {draft.expires > 0 && (
        <p role="timer" className="mb-5 text-right text-sm">
          Thời gian giữ ghế:{' '}
          <strong className="text-brand">
            {String(Math.floor(remaining / 60)).padStart(2, '0')}:
            {String(remaining % 60).padStart(2, '0')}
          </strong>
        </p>
      )}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="min-w-0 rounded border border-line bg-white p-4 sm:p-6">
          {step === 0 && <Selection draft={draft} onChange={select} />}
          {step === 1 && (
            <SeatPicker
              seats={draft.seats}
              time={draft.time}
              onToggle={toggle}
              onTime={(time) => {
                if (time !== draft.time)
                  patch({ time, seats: [], quantities: {}, expires: Date.now() + 600000 })
              }}
            />
          )}
          {step === 2 && (
            <Concessions
              quantities={draft.quantities}
              onChange={(id, quantity) =>
                patch({ quantities: { ...draft.quantities, [id]: quantity } })
              }
            />
          )}
          {step === 3 && <PaymentOptions draft={draft} onChange={patch} />}
          {error && (
            <p role="alert" className="mt-5 rounded bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="mt-8 flex justify-between border-t border-line pt-5">
            <Button variant="outline" onClick={() => (step ? go(step - 1) : navigate('/'))}>
              Quay lại
            </Button>
            <Button onClick={next}>{step === 3 ? 'Thanh toán' : 'Tiếp tục'}</Button>
          </div>
        </div>
        <OrderSummary draft={draft} />
      </div>
      {confirmed && !expired && (
        <Dialog title="Xác nhận thông tin đặt vé" onClose={() => setConfirmed(false)}>
          <OrderSummary draft={draft} />
          <p className="my-4 text-sm">
            Phương thức: <strong>{draft.payment}</strong>
          </p>
          <p className="my-4 text-sm text-muted">
            Vui lòng kiểm tra phim, ngày chiếu, rạp và ghế trước khi tiếp tục.
          </p>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
            />
            <span>
              Tôi đồng ý với{' '}
              <Link to="/legal/terms" className="text-brand">
                điều khoản sử dụng
              </Link>{' '}
              và xác nhận thông tin đặt vé.
            </span>
          </label>
          <Button className="mt-6 w-full" disabled={!terms} onClick={pay}>
            Xác nhận thanh toán
          </Button>
        </Dialog>
      )}
      {expired && (
        <Dialog
          title="Hết thời gian giữ ghế"
          onClose={() => {
            patch({ seats: [], quantities: {}, expires: 0 })
            go(0)
          }}
        >
          <p>Phiên giữ ghế mẫu đã hết hạn. Vui lòng chọn lại suất và ghế.</p>
          <Button
            className="mt-5"
            onClick={() => {
              patch({ seats: [], quantities: {}, expires: 0 })
              go(0)
            }}
          >
            Chọn lại suất chiếu
          </Button>
        </Dialog>
      )}
      {cancel && (
        <Dialog title="Hủy giao dịch?" onClose={() => setCancel(false)}>
          <p>Ghế và thức ăn đã chọn sẽ được bỏ khỏi giao dịch này.</p>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="outline" onClick={() => setCancel(false)}>
              Tiếp tục đặt vé
            </Button>
            <Button
              onClick={() => {
                sessionStorage.removeItem('cine-booking')
                navigate('/')
              }}
            >
              Hủy giao dịch
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
