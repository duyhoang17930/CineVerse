import { auditoriumSeats } from '../../fixtures/auditorium'
import { toggleSeatGroup } from '../../domain/seating'
import { useEffect, useReducer, useState } from 'react'
import { Button, Link, useNavigate } from '../../components'
import { Dialog } from '../../components/Dialog'
import { Concessions } from './Concessions'
import { OrderSummary } from './OrderSummary'
import { PaymentOptions } from './PaymentOptions'
import { SeatPicker } from './SeatPicker'
import { Selection } from './Selection'
import {
  bookingReducer,
  initialDraft,
  saveDraft,
  selectedSession,
  steps,
  type BookingDraft,
} from './model'

export function BookingPage({ search }: { search: string }) {
  const navigate = useNavigate()
  const params = new URLSearchParams(search)
  const [draft, dispatch] = useReducer(bookingReducer, search, initialDraft)
  const [error, setError] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [terms, setTerms] = useState(false)
  const [now, setNow] = useState(Date.now())
  const requested = Math.max(0, steps.indexOf(params.get('step') as (typeof steps)[number]))
  const validSession = Boolean(selectedSession(draft))
  const step =
    !validSession || (requested > 0 && !draft.expires)
      ? 0
      : requested > 1 && !draft.seats.length
        ? 1
        : requested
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
    setConfirmed(
      new URLSearchParams(search).get('confirm') === '1' && validSession && draft.seats.length > 0,
    )
    setTerms(false)
    setError('')
  }, [search, validSession, draft.seats.length])
  const patch = (update: Partial<BookingDraft>) => dispatch({ type: 'patch', patch: update })
  const select = (update: Partial<BookingDraft>) => {
    dispatch({ type: 'select', patch: update })
    setError('')
    if (['city', 'movie', 'cinema', 'day', 'time'].some((key) => params.has(key)))
      navigate('/booking')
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
    if (expired) return
    if (step === 0) {
      if (!draft.expires) patch({ expires: Date.now() + 600000 })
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
    if (expired) return
    const group = auditoriumSeats.find((s) => s.id === seat)
    if (!group) return
    const seats = toggleSeatGroup(draft.seats, group)
    if (!seats) {
      setError('Bạn có thể chọn tối đa 8 ghế.')
      return
    }
    patch({ seats })
    setError('')
  }
  const pay = () => {
    if (!terms || expired) return
    const order = { ...draft, status: 'pending' as const }
    saveDraft(order)
    patch(order)
    navigate('/payment/' + (draft.payment === 'MoMo' ? 'momo' : 'preview'))
  }
  const expire = () => {
    dispatch({ type: 'expire' })
    go(0)
  }
  return (
    <div className="bg-[#f8f8f8]">
      <nav
        aria-label="Các bước đặt vé"
        className="flex justify-center overflow-x-auto border-t-4 border-gray-100 bg-white px-4 py-4"
      >
        <div className="flex border-b border-line">
          {['Chọn phim / Rạp / Suất', 'Chọn ghế', 'Chọn thức ăn', 'Thanh toán', 'Xác nhận'].map(
            (label, i) => (
              <button
                key={label}
                disabled={i > step || i === 4}
                onClick={() => go(i)}
                aria-current={step === i ? 'step' : undefined}
                className={
                  'shrink-0 border-b-2 px-3 pb-4 text-sm disabled:text-gray-300 ' +
                  (step === i ? 'border-[#034ea2] text-[#034ea2]' : 'border-transparent')
                }
              >
                {label}
              </button>
            ),
          )}
        </div>
      </nav>
      <div
        style={{
          width: step === 1 ? 'min(1390px, calc(100% - 40px))' : 'min(1248px, calc(100% - 40px))',
        }}
        className="mx-auto grid items-start gap-4 py-8 pb-20 lg:grid-cols-[minmax(0,2.1fr)_minmax(340px,1fr)]"
      >
        <div className="min-w-0">
          {step === 0 && <Selection draft={draft} onChange={select} />}
          {step === 1 && draft.cinema !== 'coop-da-nang' && (
            <p role="status" className="bg-white p-8">
              Sơ đồ phòng chiếu này chưa được cung cấp. Vui lòng chọn rạp khác.
            </p>
          )}
          {step === 1 && draft.cinema === 'coop-da-nang' && (
            <div>
              <SeatPicker
                seats={draft.seats}
                time={draft.time}
                onToggle={toggle}
                onTime={(time) => {
                  if (time !== draft.time) {
                    select({ time })
                    go(0)
                  }
                }}
              />
            </div>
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
        </div>
        <aside className="lg:pt-4">
          {step >= 2 && draft.expires > 0 && (
            <p role="timer" className="mb-4 text-center text-sm">
              Thời gian giữ ghế:{' '}
              <strong className="text-xl text-brand">
                {String(Math.floor(remaining / 60)).padStart(2, '0')}:
                {String(remaining % 60).padStart(2, '0')}
              </strong>
            </p>
          )}
          <OrderSummary draft={draft} />
          <div className="mt-8 grid grid-cols-2 gap-4">
            <button
              className="py-3 text-brand"
              onClick={() => (step ? go(step - 1) : navigate('/'))}
            >
              Quay lại
            </button>
            <button
              disabled={!validSession || expired || (step > 0 && !draft.seats.length)}
              className="rounded bg-brand py-3 text-white disabled:opacity-40"
              onClick={next}
            >
              {step === 3 ? 'Thanh toán' : 'Tiếp tục'}
            </button>
          </div>
        </aside>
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
        <Dialog title="Hết thời gian giữ ghế" onClose={expire}>
          <p>Phiên giữ ghế mẫu đã hết hạn. Vui lòng chọn lại suất và ghế.</p>
          <Button className="mt-5" onClick={expire}>
            Chọn lại suất chiếu
          </Button>
        </Dialog>
      )}
    </div>
  )
}
