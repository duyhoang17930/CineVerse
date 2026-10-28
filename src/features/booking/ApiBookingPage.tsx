import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '../../components'
import {
  publicApi,
  createIdempotencyKey,
  type ScheduleDto,
  type SeatLayoutDto,
} from '../../api/public-api'
import { useApiResource, ApiResourceMessage } from '../../api/use-resource'

type SeatState = 'available' | 'held' | 'sold' | 'blocked'
type Availability = {
  groups?: Array<{
    id?: string
    state?: SeatState
    places?: Array<{ id?: string; state?: SeatState }>
  }>
}

function today() {
  const date = new Date()
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function formatMoney(amount: number, currency = 'VND') {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function ApiBookingPage({ search }: { search: string }) {
  const navigate = useNavigate()
  const params = new URLSearchParams(search)
  const [date, setDate] = useState(params.get('date') || params.get('day') || today())
  const [sessionId, setSessionId] = useState(params.get('sessionId') || '')
  const [selected, setSelected] = useState<string[]>([])
  const [step, setStep] = useState(0)
  const [terms, setTerms] = useState(false)
  const [hold, setHold] = useState<{ id: string; expiresAt: string } | null>(null)
  const [quote, setQuote] = useState<{
    id: string
    totalAmount: number
    currency: string
    expiresAt: string
  } | null>(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now())
  const [error, setError] = useState('')
  const holdKey = useRef<string | null>(null)
  const quoteKey = useRef<string | null>(null)
  const orderKey = useRef<string | null>(null)
  const sessionResource = useApiResource(
    'booking-session:' + sessionId,
    () => publicApi.cinema.getSession(sessionId).then(({ data }) => data),
    Boolean(sessionId),
  )
  const scheduleResource = useApiResource('booking-schedules:' + date, () =>
    publicApi.cinema.listSchedules({ date, limit: 50 }).then((result) => result.data),
  )
  const movieResource = useApiResource('booking-movie-titles', () =>
    publicApi.catalog.listMovies({ limit: 50 }).then(({ data }) => data),
  )
  const authResource = useApiResource('booking-account-session', () => publicApi.auth.session())
  const layoutResource = useApiResource(
    'booking-layout:' + sessionId,
    () => publicApi.cinema.getSeatLayout(sessionId).then(({ data }) => data),
    Boolean(sessionId),
  )
  const availabilityResource = useApiResource(
    'booking-seat-state:' + sessionId,
    () => publicApi.booking.getSeats(sessionId).then(({ data }) => data as Availability),
    Boolean(sessionId) && Boolean(authResource.data?.user),
  )
  const schedule =
    sessionResource.data ?? scheduleResource.data?.find((item) => item.id === sessionId)
  const movieTitle =
    movieResource.data?.find((movie) => movie.slug === schedule?.movieId)?.title ||
    schedule?.movieId
  const quoteExpired = Boolean(quote && Date.parse(quote.expiresAt) <= now)
  const available = availabilityResource.data
  const placeStates = new Map<string, SeatState>()
  for (const group of available?.groups ?? []) {
    for (const place of group.places ?? []) {
      if (place.id && place.state) placeStates.set(place.id, place.state)
    }
  }

  useEffect(() => {
    const refreshAccount = () => authResource.retry()
    window.addEventListener('cine-auth-changed', refreshAccount)
    return () => window.removeEventListener('cine-auth-changed', refreshAccount)
  }, [authResource.retry])

  useEffect(() => {
    if (sessionId && params.get('sessionId') !== sessionId) {
      navigate('/booking?sessionId=' + encodeURIComponent(sessionId) + '&date=' + date)
    }
  }, [sessionId, date, navigate])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const resetSelection = () => {
    if (hold) void publicApi.booking.releaseHold(hold.id).catch(() => undefined)
    setSelected([])
    setHold(null)
    setQuote(null)
    setTerms(false)
    holdKey.current = null
    quoteKey.current = null
    orderKey.current = null
    setError('')
  }

  const toggleGroup = (group: SeatLayoutDto['layout']['groups'][number]) => {
    const isSelected = group.places.every((id) => selected.includes(id))
    const next = isSelected
      ? selected.filter((id) => !group.places.includes(id))
      : [...selected.filter((id) => !group.places.includes(id)), ...group.places]
    if (next.length > 8) {
      setError('You can select up to eight seats.')
      return
    }
    resetSelection()
    setSelected(next)
  }

  const createQuote = async () => {
    if (!schedule || !selected.length) return
    setBusy(true)
    setError('')
    try {
      const activeHold =
        hold ??
        (
          await publicApi.booking.createHold(
            { sessionId: schedule.id, seatIds: selected },
            (holdKey.current ??= createIdempotencyKey()),
          )
        ).data
      setHold(activeHold)
      const result = await publicApi.booking.createCheckoutQuote(
        {
          holdId: activeHold.id,
          locale: 'vi',
          tickets: [{ ticketClass: 'adult', quantity: selected.length }],
          concessions: [],
        },
        (quoteKey.current ??= createIdempotencyKey()),
      )
      const data = result.data as {
        id: string
        totalAmount: number
        currency: string
        expiresAt: string
      }
      setQuote(data)
      setStep(2)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The booking could not be priced.')
    } finally {
      setBusy(false)
    }
  }

  const createOrder = async () => {
    if (!quote) return
    if (Date.parse(quote.expiresAt) <= Date.now()) {
      resetSelection()
      setStep(1)
      setError('Báo giá đã hết hạn. Vui lòng chọn lại ghế để lấy giá mới.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await publicApi.booking.createOrder(
        quote.id,
        (orderKey.current ??= createIdempotencyKey()),
      )
      navigate('/payment/preview?orderId=' + encodeURIComponent(result.data.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The order could not be created.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="bg-[#f8f8f8]">
      <nav
        aria-label="Các bước đặt vé"
        className="flex justify-center overflow-x-auto border-t-4 border-gray-100 bg-white px-4 py-4"
      >
        <div className="flex border-b border-line">
          {['Chọn phim / Rạp / Suất', 'Chọn ghế', 'Chọn thức ăn', 'Thanh toán', 'Xác nhận'].map(
            (label, index) => (
              <button
                key={label}
                type="button"
                disabled={index > step || index === 4}
                onClick={() => setStep(index)}
                aria-current={step === index ? 'step' : undefined}
                className={
                  'shrink-0 border-b-2 px-3 pb-4 text-sm disabled:text-gray-300 ' +
                  (step === index ? 'border-[#034ea2] text-[#034ea2]' : 'border-transparent')
                }
              >
                {label}
              </button>
            ),
          )}
        </div>
      </nav>
      <div
        className="mx-auto grid items-start gap-4 py-8 pb-20 lg:grid-cols-[minmax(0,2.1fr)_minmax(340px,1fr)]"
        style={{
          width: step >= 1 ? 'min(1390px, calc(100% - 40px))' : 'min(1248px, calc(100% - 40px))',
        }}
      >
        <div className="min-w-0">
          {step === 0 && (
            <>
              <section className="bg-white p-5 shadow-sm">
                <h1 className="mb-4 text-xl font-semibold">Chọn phim / Rạp / Suất</h1>
                <label className="ui-label">
                  Ngày chiếu
                  <input
                    className="ui-input mt-2 max-w-xs"
                    type="date"
                    value={date}
                    min={today()}
                    onChange={(event) => {
                      setDate(event.target.value)
                      setSessionId('')
                      resetSelection()
                      navigate('/booking?date=' + encodeURIComponent(event.target.value))
                    }}
                  />
                </label>
                <ApiResourceMessage
                  state={scheduleResource}
                  isEmpty={
                    scheduleResource.status === 'ready' && scheduleResource.data.length === 0
                  }
                  empty="Chưa có suất chiếu được công bố cho ngày này."
                />
                {sessionId && sessionResource.status === 'error' && (
                  <ApiResourceMessage state={sessionResource} />
                )}
                {scheduleResource.status === 'ready' && scheduleResource.data.length > 0 && (
                  <div className="mt-5 grid gap-3">
                    {scheduleResource.data.map((item: ScheduleDto) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSessionId(item.id)
                          resetSelection()
                        }}
                        aria-pressed={sessionId === item.id}
                        className={
                          'flex flex-wrap items-center justify-between gap-3 rounded border p-4 text-left ' +
                          (sessionId === item.id ? 'border-brand bg-orange-50' : 'border-line')
                        }
                      >
                        <span>
                          <strong>
                            {movieResource.data?.find((movie) => movie.slug === item.movieId)
                              ?.title || item.movieId}
                          </strong>
                          <span className="ml-3 text-sm text-muted">
                            {item.cinemaName} · {item.city.name}
                          </span>
                        </span>
                        <span className="font-semibold">
                          {new Date(item.startsAt).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          · {item.format}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
          {step === 1 && sessionId && (
            <section className="bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-xl font-semibold">Chọn ghế</h2>
              {!authResource.data?.user ? (
                <div className="rounded bg-blue-50 p-5 text-sm">
                  <p>Đăng nhập để xem tình trạng ghế và giữ chỗ.</p>
                  <button
                    type="button"
                    className="mt-3 font-semibold text-brand"
                    onClick={() => window.dispatchEvent(new Event('cine-login'))}
                  >
                    Đăng nhập
                  </button>
                  {authResource.status === 'error' && (
                    <p role="alert" className="mt-3 text-red-700">
                      Không thể tải trạng thái tài khoản.
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <ApiResourceMessage state={layoutResource} />
                  <ApiResourceMessage state={availabilityResource} />
                  {layoutResource.status === 'ready' && availabilityResource.status === 'ready' && (
                    <div className="space-y-2 overflow-x-auto">
                      <div className="min-w-[580px] rounded bg-slate-100 py-2 text-center text-xs text-muted">
                        MÀN HÌNH
                      </div>
                      {layoutResource.data.layout.groups.map((group) => {
                        const state = group.places.map(
                          (place) => placeStates.get(place) ?? 'available',
                        )
                        const disabled =
                          group.status === 'blocked' ||
                          state.some(
                            (value) =>
                              value !== 'available' &&
                              !group.places.every((id) => selected.includes(id)),
                          )
                        const selectedGroup = group.places.every((place) =>
                          selected.includes(place),
                        )
                        return (
                          <div key={group.id} className="flex min-w-[580px] items-center gap-2">
                            <span className="w-12 text-sm text-muted">{group.row}</span>
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() => toggleGroup(group)}
                              aria-pressed={selectedGroup}
                              aria-label={`Seat group ${group.id}`}
                              className={
                                'min-w-14 rounded border px-3 py-2 text-xs disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600 ' +
                                (selectedGroup
                                  ? 'border-brand bg-brand text-white'
                                  : 'border-line bg-white')
                              }
                            >
                              {group.places.join(' · ')}
                            </button>
                            <span className="text-xs text-muted">{group.type}</span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                  <p className="mt-4 text-sm text-muted">
                    Ghế đã chọn: {selected.join(', ') || 'chưa chọn'} · tối đa 8 ghế
                  </p>
                  {error && (
                    <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">
                      {error}
                    </p>
                  )}
                  {hold && (
                    <p className="mt-4 text-xs text-muted">
                      Thời gian giữ ghế đến {new Date(hold.expiresAt).toLocaleTimeString('vi-VN')}
                    </p>
                  )}
                </>
              )}
            </section>
          )}
          {step === 2 && (
            <section className="bg-white p-6">
              <h2 className="text-xl font-semibold">Chọn thức ăn</h2>
              <p className="mt-4 text-sm text-muted">
                Chưa có sản phẩm đồ ăn được công bố cho suất chiếu này. Bạn có thể tiếp tục mà không
                chọn thêm.
              </p>
              {quote && (
                <p className="mt-5 rounded bg-blue-50 p-4 text-sm">
                  Tạm tính vé theo giá máy chủ:{' '}
                  <strong>{formatMoney(quote.totalAmount, quote.currency)}</strong>
                </p>
              )}
            </section>
          )}
          {step === 3 && (
            <section className="space-y-5">
              <div className="bg-white p-6">
                <h2 className="text-xl font-semibold">Thanh toán</h2>
                {quote && !quoteExpired ? (
                  <p className="mt-4 flex justify-between border-b border-dashed pb-4">
                    Tổng tiền vé <strong>{formatMoney(quote.totalAmount, quote.currency)}</strong>
                  </p>
                ) : (
                  <p role="alert" className="mt-4 text-red-700">
                    Báo giá đã hết hạn hoặc chưa được tạo. Vui lòng chọn ghế lại.
                  </p>
                )}
                <label className="mt-5 flex gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={terms}
                    onChange={(event) => setTerms(event.target.checked)}
                  />
                  Tôi đồng ý với{' '}
                  <Link to="/legal/terms" className="text-[#034ea2]">
                    quy định giao dịch trực tuyến
                  </Link>
                  .
                </label>
              </div>
              {error && (
                <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </p>
              )}
            </section>
          )}
        </div>
        <aside className="lg:pt-4">
          <section className="rounded-t-md border-t-[6px] border-brand bg-white p-4">
            <h2 className="font-semibold">{schedule ? movieTitle : 'Thông tin vé'}</h2>
            {schedule && (
              <>
                <p className="mt-5">
                  <strong>{schedule.cinemaName}</strong>
                </p>
                <p className="mt-3 text-sm">
                  Suất: <strong>{new Date(schedule.startsAt).toLocaleString('vi-VN')}</strong>
                </p>
              </>
            )}
            <div className="my-6 border-b border-dashed border-[#999] pb-4">
              <p className="text-sm">
                Ghế: <strong>{selected.join(', ') || '—'}</strong>
              </p>
            </div>
            <p className="flex justify-between">
              Tổng cộng{' '}
              <strong className="text-brand">
                {quote ? formatMoney(quote.totalAmount, quote.currency) : '—'}
              </strong>
            </p>
            <p className="mt-4 text-xs text-muted">
              Giá vé được máy chủ tính theo quy tắc đã công bố.
            </p>
          </section>
          <div className="mt-8 grid grid-cols-2 gap-4">
            <button
              className="py-3 text-brand"
              onClick={() => (step ? setStep(step - 1) : navigate('/'))}
            >
              Quay lại
            </button>
            {step < 3 ? (
              <button
                disabled={busy || (step === 0 && !sessionId) || (step === 1 && !selected.length)}
                className="rounded bg-brand py-3 text-white disabled:opacity-40"
                onClick={() =>
                  step === 0 ? setStep(1) : step === 1 ? void createQuote() : setStep(3)
                }
              >
                {busy ? 'Đang xử lý…' : 'Tiếp tục'}
              </button>
            ) : (
              <button
                disabled={!terms || !quote || quoteExpired || busy}
                className="rounded bg-brand py-3 text-white disabled:opacity-40"
                onClick={createOrder}
              >
                {busy ? 'Đang xử lý…' : 'Tạo đơn hàng'}
              </button>
            )}
          </div>
          <Link to="/movies/now-showing" className="mt-5 inline-block text-sm text-brand">
            Chọn phim khác
          </Link>
        </aside>
      </div>
    </main>
  )
}
