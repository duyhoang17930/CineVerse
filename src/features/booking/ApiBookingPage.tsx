import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '../../components'
import {
  publicApi,
  createIdempotencyKey,
  type ScheduleDto,
  type SeatLayoutDto,
} from '../../api/public-api'
import { useApiResource, ApiResourceMessage } from '../../api/use-resource'
import { listAllCatalogMovies, listAllSchedules } from '../../api/catalog-data'
import { customerErrorMessage } from '../../api/customer-errors'

type SeatState = 'available' | 'held' | 'sold' | 'blocked'
type SeatGroup = SeatLayoutDto['layout']['groups'][number]
type Availability = {
  groups?: Array<{
    id?: string
    state?: SeatState
    places?: Array<{ id?: string; state?: SeatState }>
  }>
}
type QuoteLine = {
  kind: string
  label: string
  quantity: number
  totalAmount: number
  currency: string
}
type Quote = {
  id: string
  totalAmount: number
  currency: string
  expiresAt: string
  lines?: QuoteLine[]
}

const MAX_SEATS = 8
/** Minimum viewer age for restricted ratings; the buyer must confirm it before ordering. */
const minimumAge: Record<string, number> = { T13: 13, T16: 16, T18: 18 }
const seatTypeLabels: Record<SeatGroup['type'], string> = {
  single: 'Ghế thường',
  vip: 'Ghế VIP',
  couple: 'Ghế đôi',
  triple: 'Ghế ba',
}

function isoDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

function today() {
  return isoDate(new Date())
}

function nextDays(count: number) {
  return Array.from({ length: count }, (_, offset) => {
    const date = new Date()
    date.setDate(date.getDate() + offset)
    const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'long' }).format(date)
    return {
      value: isoDate(date),
      label: offset === 0 ? 'Hôm nay' : weekday.charAt(0).toUpperCase() + weekday.slice(1),
      short: `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`,
    }
  })
}

function formatMoney(amount: number, currency = 'VND') {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

function bookingUrl(values: Record<string, string | undefined>) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) if (value) query.set(key, value)
  return '/booking?' + query.toString()
}

export function ApiBookingPage({ search }: { search: string }) {
  const navigate = useNavigate()
  const params = new URLSearchParams(search)
  const movieFilter = params.get('movie') || ''
  const cinemaFilter = params.get('cinema') || ''
  const [date, setDate] = useState(params.get('date') || params.get('day') || today())
  const [sessionId, setSessionId] = useState(params.get('sessionId') || '')
  const [selected, setSelected] = useState<string[]>([])
  const [food, setFood] = useState<Record<string, number>>({})
  const [step, setStep] = useState(0)
  const [terms, setTerms] = useState(false)
  const [ageConfirmed, setAgeConfirmed] = useState(false)
  const [hold, setHold] = useState<{ id: string; expiresAt: string } | null>(null)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [quotedFood, setQuotedFood] = useState('')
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
    listAllSchedules({ date }),
  )
  const movieResource = useApiResource('booking-movie-titles', listAllCatalogMovies)
  const authResource = useApiResource('booking-account-session', () => publicApi.auth.session())
  const concessionResource = useApiResource('booking-concessions', () =>
    publicApi.booking.listConcessions().then(({ data }) => data),
  )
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
  const movies = movieResource.data ?? []
  const movieOf = (slug: string) => movies.find((movie) => movie.slug === slug)
  const ageRating = schedule ? movieOf(schedule.movieId)?.age : undefined
  const requiredAge = ageRating ? minimumAge[ageRating] : undefined
  const movieTitle = (slug: string) => movieOf(slug)?.title || slug
  const quoteExpired = Boolean(quote && Date.parse(quote.expiresAt) <= now)
  const placeStates = new Map<string, SeatState>()
  for (const group of availabilityResource.data?.groups ?? []) {
    for (const place of group.places ?? []) {
      if (place.id && place.state) placeStates.set(place.id, place.state)
    }
  }
  const concessions = concessionResource.data ?? []
  const foodSelection = Object.entries(food)
    .filter(([, quantity]) => quantity > 0)
    .sort(([left], [right]) => left.localeCompare(right))
  const foodKey = JSON.stringify(foodSelection)
  const foodEstimate = foodSelection.reduce(
    (total, [code, quantity]) =>
      total + (concessions.find((item) => item.code === code)?.amount ?? 0) * quantity,
    0,
  )
  const holdSecondsLeft = hold
    ? Math.max(0, Math.floor((Date.parse(hold.expiresAt) - now) / 1000))
    : 0

  useEffect(() => {
    const refreshAccount = () => authResource.retry()
    window.addEventListener('cine-auth-changed', refreshAccount)
    return () => window.removeEventListener('cine-auth-changed', refreshAccount)
  }, [authResource.retry])

  useEffect(() => {
    if (sessionId && params.get('sessionId') !== sessionId) {
      navigate(bookingUrl({ sessionId, date, movie: movieFilter, cinema: cinemaFilter }))
    }
  }, [sessionId, date, navigate])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  // A link that already names a session (movie page, cinema page, quick booking) starts at seats.
  useEffect(() => {
    if (params.get('sessionId') && step === 0) setStep(1)
  }, [])

  const releaseHold = () => {
    if (hold) void publicApi.booking.releaseHold(hold.id).catch(() => undefined)
    setHold(null)
    setQuote(null)
    setQuotedFood('')
    setTerms(false)
    setAgeConfirmed(false)
    holdKey.current = null
    quoteKey.current = null
    orderKey.current = null
  }

  const resetSelection = () => {
    releaseHold()
    setSelected([])
    setError('')
  }

  const changeDate = (value: string) => {
    setDate(value)
    setSessionId('')
    resetSelection()
    navigate(bookingUrl({ date: value, movie: movieFilter, cinema: cinemaFilter }))
  }

  const clearFilter = (key: 'movie' | 'cinema') => {
    navigate(
      bookingUrl({
        date,
        movie: key === 'movie' ? '' : movieFilter,
        cinema: key === 'cinema' ? '' : cinemaFilter,
      }),
    )
  }

  const toggleGroup = (group: SeatGroup) => {
    const isSelected = group.places.every((id) => selected.includes(id))
    const next = isSelected
      ? selected.filter((id) => !group.places.includes(id))
      : [...selected.filter((id) => !group.places.includes(id)), ...group.places]
    if (next.length > MAX_SEATS) {
      setError(`Bạn chỉ có thể chọn tối đa ${MAX_SEATS} ghế cho một lần đặt.`)
      return
    }
    releaseHold()
    setError('')
    setSelected(next)
  }

  const requestQuote = async (activeHold: { id: string }) => {
    const result = await publicApi.booking.createCheckoutQuote(
      {
        holdId: activeHold.id,
        locale: 'vi',
        tickets: [{ ticketClass: 'adult', quantity: selected.length }],
        concessions: foodSelection.map(([code, quantity]) => ({ code, quantity })),
      },
      (quoteKey.current ??= createIdempotencyKey()),
    )
    setQuote(result.data as Quote)
    setQuotedFood(foodKey)
  }

  const holdSeats = async () => {
    if (!schedule || !selected.length) return
    setBusy(true)
    setError('')
    let newHold: { id: string } | null = null
    try {
      const activeHold =
        hold ??
        (newHold = (
          await publicApi.booking.createHold(
            { sessionId: schedule.id, seatIds: selected },
            (holdKey.current ??= createIdempotencyKey()),
          )
        ).data)
      setHold(activeHold)
      if (!quote || quotedFood !== foodKey) {
        quoteKey.current = null
        await requestQuote(activeHold)
      }
      setStep(2)
    } catch (cause) {
      // A hold we just created is useless if it cannot be priced: release it so the seats are not
      // blocked for other customers until the hold times out.
      if (newHold) {
        void publicApi.booking.releaseHold(newHold.id).catch(() => undefined)
        setHold(null)
        holdKey.current = null
      }
      setError(customerErrorMessage(cause, 'Không thể giữ ghế hoặc tính giá. Vui lòng thử lại.'))
      availabilityResource.retry()
    } finally {
      setBusy(false)
    }
  }

  const confirmFood = async () => {
    if (!hold) return setStep(1)
    if (quote && quotedFood === foodKey && !quoteExpired) return setStep(3)
    setBusy(true)
    setError('')
    try {
      quoteKey.current = null
      orderKey.current = null
      await requestQuote(hold)
      setTerms(false)
      setAgeConfirmed(false)
      setStep(3)
    } catch (cause) {
      setError(customerErrorMessage(cause, 'Không thể cập nhật giá bắp nước. Vui lòng thử lại.'))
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
      setError(customerErrorMessage(cause, 'Không thể tạo đơn hàng. Vui lòng thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  const visibleSessions = (scheduleResource.data ?? []).filter(
    (item) =>
      (!movieFilter || item.movieId === movieFilter) &&
      (!cinemaFilter || item.cinemaId === cinemaFilter),
  )
  const sessionsByMovie = [...new Set(visibleSessions.map((item) => item.movieId))].map(
    (movie) => ({
      movie,
      cinemas: [
        ...new Set(
          visibleSessions.filter((item) => item.movieId === movie).map((item) => item.cinemaId),
        ),
      ].map((cinema) => ({
        cinema,
        sessions: visibleSessions
          .filter((item) => item.movieId === movie && item.cinemaId === cinema)
          .sort((left, right) => left.startsAt.localeCompare(right.startsAt)),
      })),
    }),
  )
  const filterCinemaName =
    scheduleResource.data?.find((item) => item.cinemaId === cinemaFilter)?.cinemaName ||
    cinemaFilter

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
      <div className="mx-auto grid w-[min(1390px,calc(100%-32px))] items-start gap-4 py-8 pb-20 lg:grid-cols-[minmax(0,2.1fr)_minmax(320px,1fr)]">
        <div className="min-w-0">
          {step === 0 && (
            <section className="bg-white p-5 shadow-sm">
              <h1 className="mb-4 text-xl font-semibold">Chọn phim / Rạp / Suất</h1>
              <div
                role="group"
                aria-label="Ngày chiếu"
                className="relative flex gap-2 overflow-x-auto pb-2"
              >
                {nextDays(7).map((day) => (
                  <button
                    key={day.value}
                    type="button"
                    aria-pressed={date === day.value}
                    onClick={() => changeDate(day.value)}
                    className={
                      'min-w-[84px] shrink-0 rounded border px-3 py-2 text-sm ' +
                      (date === day.value
                        ? 'border-[#034ea2] bg-[#034ea2] text-white'
                        : 'border-line bg-white')
                    }
                  >
                    <span className="block">{day.label}</span>
                    <span className="block font-semibold">{day.short}</span>
                  </button>
                ))}
                <label className="flex shrink-0 items-center gap-2 text-sm text-muted">
                  <input
                    aria-label="Chọn ngày khác"
                    className="ui-input w-40"
                    type="date"
                    value={date}
                    min={today()}
                    onChange={(event) => event.target.value && changeDate(event.target.value)}
                  />
                </label>
              </div>
              {(movieFilter || cinemaFilter) && (
                <div className="mt-3 flex flex-wrap gap-2 text-sm" aria-label="Bộ lọc đang áp dụng">
                  {movieFilter && (
                    <button
                      type="button"
                      onClick={() => clearFilter('movie')}
                      className="rounded-full border border-brand px-3 py-1 text-brand"
                    >
                      Phim: {movieTitle(movieFilter)} <span aria-hidden="true">✕</span>
                      <span className="sr-only">(bỏ lọc phim)</span>
                    </button>
                  )}
                  {cinemaFilter && (
                    <button
                      type="button"
                      onClick={() => clearFilter('cinema')}
                      className="rounded-full border border-brand px-3 py-1 text-brand"
                    >
                      Rạp: {filterCinemaName} <span aria-hidden="true">✕</span>
                      <span className="sr-only">(bỏ lọc rạp)</span>
                    </button>
                  )}
                </div>
              )}
              <ApiResourceMessage
                state={scheduleResource}
                isEmpty={scheduleResource.status === 'ready' && visibleSessions.length === 0}
                empty={
                  movieFilter || cinemaFilter
                    ? 'Chưa có suất chiếu phù hợp vào ngày này. Hãy chọn ngày khác hoặc bỏ bộ lọc.'
                    : 'Chưa có suất chiếu được công bố cho ngày này.'
                }
              />
              {sessionId && sessionResource.status === 'error' && (
                <ApiResourceMessage state={sessionResource} />
              )}
              <div className="mt-5 space-y-6">
                {sessionsByMovie.map(({ movie, cinemas }) => (
                  <article
                    key={movie}
                    className="flex gap-4 border-b border-line pb-5 last:border-0"
                  >
                    {movieOf(movie)?.artwork.poster && (
                      <img
                        src={movieOf(movie)!.artwork.poster!}
                        alt=""
                        className="hidden aspect-[2/3] w-20 shrink-0 rounded object-cover sm:block"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <h2 className="font-semibold">{movieTitle(movie)}</h2>
                      {cinemas.map(({ cinema, sessions }) => (
                        <div key={cinema} className="mt-3">
                          <p className="text-sm text-muted">
                            {sessions[0]!.cinemaName} · {sessions[0]!.city.name}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {sessions.map((item: ScheduleDto) => (
                              <button
                                key={item.id}
                                type="button"
                                aria-pressed={sessionId === item.id}
                                aria-label={`${movieTitle(movie)}, ${item.cinemaName}, ${formatTime(item.startsAt)}, ${item.format.toUpperCase()}`}
                                onClick={() => {
                                  setSessionId(item.id)
                                  resetSelection()
                                }}
                                className={
                                  'rounded border px-4 py-2 text-sm ' +
                                  (sessionId === item.id
                                    ? 'border-brand bg-brand text-white'
                                    : 'border-[#ccc] bg-white hover:border-brand hover:text-brand')
                                }
                              >
                                {formatTime(item.startsAt)}{' '}
                                <span className="text-xs uppercase opacity-80">{item.format}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </section>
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
                    <SeatMap
                      groups={layoutResource.data.layout.groups}
                      placeStates={placeStates}
                      selected={selected}
                      onToggle={toggleGroup}
                    />
                  )}
                  <p className="mt-4 text-sm text-muted" aria-live="polite">
                    Ghế đã chọn:{' '}
                    <strong className="text-ink">{selected.join(', ') || 'chưa chọn'}</strong> · tối
                    đa {MAX_SEATS} ghế
                  </p>
                  {error && (
                    <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">
                      {error}
                    </p>
                  )}
                </>
              )}
            </section>
          )}
          {step === 2 && (
            <section className="bg-white p-5 shadow-sm md:p-6">
              <h2 className="text-xl font-semibold">Chọn thức ăn</h2>
              <p className="mt-2 text-sm text-muted">
                Không bắt buộc. Giá cuối cùng được tính lại khi bạn tiếp tục.
              </p>
              <ApiResourceMessage
                state={concessionResource}
                isEmpty={concessionResource.status === 'ready' && concessions.length === 0}
                empty="Hiện chưa có combo bắp nước bán trực tuyến. Bạn có thể tiếp tục mà không chọn thêm."
              />
              <ul className="mt-5 divide-y divide-line">
                {concessions.map((item) => {
                  const quantity = food[item.code] ?? 0
                  const distinct = foodSelection.length
                  const set = (value: number) =>
                    setFood({ ...food, [item.code]: Math.max(0, Math.min(8, value)) })
                  return (
                    <li key={item.code} className="flex items-center justify-between gap-4 py-4">
                      <div>
                        <p className="font-semibold">{item.label}</p>
                        <p className="text-sm text-muted">
                          {formatMoney(item.amount, item.currency)}
                        </p>
                      </div>
                      <div
                        className="flex items-center gap-3"
                        role="group"
                        aria-label={'Số lượng ' + item.label}
                      >
                        <button
                          type="button"
                          aria-label={'Bớt ' + item.label}
                          disabled={quantity === 0}
                          onClick={() => set(quantity - 1)}
                          className="grid size-9 place-items-center rounded-full border border-line text-lg disabled:opacity-30"
                        >
                          −
                        </button>
                        <span className="w-5 text-center font-semibold" aria-live="polite">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={'Thêm ' + item.label}
                          disabled={quantity >= 8 || (quantity === 0 && distinct >= 7)}
                          onClick={() => set(quantity + 1)}
                          className="grid size-9 place-items-center rounded-full border border-brand text-lg text-brand disabled:opacity-30"
                        >
                          +
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
              {foodSelection.length > 0 && quotedFood !== foodKey && (
                <p className="mt-4 rounded bg-blue-50 p-3 text-sm">
                  Bắp nước tạm tính: <strong>{formatMoney(foodEstimate)}</strong>
                </p>
              )}
              {error && (
                <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </p>
              )}
            </section>
          )}
          {step === 3 && (
            <section className="space-y-5">
              <div className="bg-white p-5 shadow-sm md:p-6">
                <h2 className="text-xl font-semibold">Thanh toán</h2>
                {quote && !quoteExpired ? (
                  <QuoteLines quote={quote} />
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
                  <span>
                    Tôi đồng ý với{' '}
                    <Link to="/legal/terms" className="text-[#034ea2] underline">
                      quy định giao dịch trực tuyến
                    </Link>
                    .
                  </span>
                </label>
                {requiredAge && (
                  <label className="mt-3 flex gap-2 rounded border border-orange-200 bg-orange-50 p-3 text-sm">
                    <input
                      type="checkbox"
                      checked={ageConfirmed}
                      onChange={(event) => setAgeConfirmed(event.target.checked)}
                    />
                    <span>
                      <strong>Phim {ageRating}:</strong> Tôi xác nhận tất cả người xem từ đủ{' '}
                      {requiredAge} tuổi trở lên và đồng ý xuất trình giấy tờ tùy thân có ảnh khi
                      được nhân viên rạp yêu cầu. Rạp có quyền từ chối phục vụ khán giả không đủ độ
                      tuổi và không hoàn tiền trong trường hợp này.
                    </span>
                  </label>
                )}
              </div>
              {error && (
                <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </p>
              )}
            </section>
          )}
        </div>
        <aside className="lg:sticky lg:top-4 lg:pt-4">
          <section className="rounded-t-md border-t-[6px] border-brand bg-white p-4">
            <div className="flex gap-3">
              {schedule && movieOf(schedule.movieId)?.artwork.poster && (
                <img
                  src={movieOf(schedule.movieId)!.artwork.poster!}
                  alt=""
                  className="aspect-[2/3] w-20 shrink-0 rounded object-cover"
                />
              )}
              <div>
                <h2 className="font-semibold">
                  {schedule ? movieTitle(schedule.movieId) : 'Thông tin vé'}
                </h2>
                {schedule && <p className="mt-1 text-xs uppercase text-muted">{schedule.format}</p>}
              </div>
            </div>
            {schedule && (
              <>
                <p className="mt-4">
                  <strong>{schedule.cinemaName}</strong>
                </p>
                <p className="mt-2 text-sm">
                  Suất: <strong>{formatTime(schedule.startsAt)}</strong> -{' '}
                  {new Date(schedule.startsAt).toLocaleDateString('vi-VN', {
                    weekday: 'long',
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  })}
                </p>
              </>
            )}
            <div className="my-5 border-b border-dashed border-[#999] pb-4 text-sm">
              <p>
                Ghế: <strong>{selected.join(', ') || '—'}</strong>
              </p>
              {foodSelection.length > 0 && (
                <p className="mt-2">
                  Bắp nước:{' '}
                  <strong>
                    {foodSelection
                      .map(
                        ([code, quantity]) =>
                          `${quantity} × ${concessions.find((item) => item.code === code)?.label ?? code}`,
                      )
                      .join(', ')}
                  </strong>
                </p>
              )}
            </div>
            <p className="flex items-baseline justify-between gap-3">
              <span>
                Tổng cộng
                {quote && quotedFood !== foodKey && (
                  <span className="ml-1 text-xs text-muted">(tạm tính)</span>
                )}
              </span>
              <strong className="text-brand">
                {quote
                  ? formatMoney(
                      quotedFood === foodKey
                        ? quote.totalAmount
                        : quote.totalAmount -
                            (quote.lines ?? [])
                              .filter((line) => line.kind === 'concession')
                              .reduce((sum, line) => sum + line.totalAmount, 0) +
                            foodEstimate,
                      quote.currency,
                    )
                  : '—'}
              </strong>
            </p>
            {hold && !quoteExpired && (
              <p className="mt-3 text-xs text-muted" aria-live="off">
                Thời gian giữ ghế còn lại:{' '}
                <strong className={holdSecondsLeft < 60 ? 'text-red-700' : ''}>
                  {Math.floor(holdSecondsLeft / 60)}:{String(holdSecondsLeft % 60).padStart(2, '0')}
                </strong>
              </p>
            )}
            <p className="mt-3 text-xs text-muted">
              Giá vé được hệ thống tính theo quy định giá đang áp dụng.
            </p>
          </section>
          <div className="mt-6 grid grid-cols-2 gap-4">
            <button
              type="button"
              className="py-3 text-brand"
              onClick={() => (step ? setStep(step - 1) : navigate('/'))}
            >
              Quay lại
            </button>
            {step < 3 ? (
              <button
                type="button"
                disabled={busy || (step === 0 && !sessionId) || (step === 1 && !selected.length)}
                className="rounded bg-brand py-3 text-white disabled:opacity-40"
                onClick={() =>
                  step === 0 ? setStep(1) : step === 1 ? void holdSeats() : void confirmFood()
                }
              >
                {busy ? 'Đang xử lý…' : 'Tiếp tục'}
              </button>
            ) : (
              <button
                type="button"
                disabled={
                  !terms || (requiredAge && !ageConfirmed) || !quote || quoteExpired || busy
                }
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

function QuoteLines({ quote }: { quote: Quote }) {
  return (
    <div className="mt-4 border-b border-dashed pb-4">
      {(quote.lines ?? []).map((line, index) => (
        <p key={index} className="flex justify-between py-1 text-sm">
          <span>
            {line.kind === 'ticket' ? 'Vé xem phim' : line.label} × {line.quantity}
          </span>
          <span>{formatMoney(line.totalAmount, line.currency)}</span>
        </p>
      ))}
      <p className="mt-2 flex justify-between font-semibold">
        Tổng tiền{' '}
        <span className="text-brand">{formatMoney(quote.totalAmount, quote.currency)}</span>
      </p>
    </div>
  )
}

const seatClass: Record<SeatGroup['type'], string> = {
  single: 'border-[#9a9a9a] bg-white',
  vip: 'border-[#f58020] bg-[#fff4ea]',
  couple: 'border-[#e2468b] bg-[#fdeef4]',
  triple: 'border-[#7b4ae2] bg-[#f3eefd]',
}

function SeatMap({
  groups,
  placeStates,
  selected,
  onToggle,
}: {
  groups: SeatGroup[]
  placeStates: Map<string, SeatState>
  selected: string[]
  onToggle: (group: SeatGroup) => void
}) {
  const rows = [...new Set(groups.map((group) => group.row))].sort((left, right) =>
    left.localeCompare(right, 'vi', { numeric: true }),
  )
  const types = [...new Set(groups.map((group) => group.type))]
  const scroller = useRef<HTMLDivElement>(null)
  // On narrow screens start with the middle of the auditorium in view.
  useEffect(() => {
    const element = scroller.current
    if (element) element.scrollLeft = (element.scrollWidth - element.clientWidth) / 2
  }, [groups.length])
  return (
    <div>
      <div ref={scroller} className="overflow-x-auto pb-3 [--seat:24px] sm:[--seat:30px]">
        <div className="mx-auto w-max min-w-full px-2">
          <div className="mx-auto mb-8 w-[85%] max-w-[640px]">
            <div className="h-2 rounded-[50%] border-t-4 border-[#034ea2]" />
            <p className="mt-1 text-center text-xs tracking-widest text-muted">MÀN HÌNH</p>
          </div>
          <div className="space-y-1.5" role="grid" aria-label="Sơ đồ ghế">
            {rows.map((row) => {
              const rowGroups = groups
                .filter((group) => group.row === row)
                .sort((left, right) => left.column - right.column)
              return (
                <div
                  key={row}
                  role="row"
                  className="flex items-center justify-center gap-1 sm:gap-1.5"
                >
                  <span
                    className="w-6 shrink-0 text-center text-xs font-semibold text-muted"
                    aria-hidden="true"
                  >
                    {row}
                  </span>
                  {rowGroups.map((group, index) => {
                    const gap = index > 0 && group.column - rowGroups[index - 1]!.column > 1
                    const isSelected = group.places.every((place) => selected.includes(place))
                    const states = group.places.map(
                      (place) => placeStates.get(place) ?? 'available',
                    )
                    const taken = !isSelected && states.some((state) => state !== 'available')
                    const blocked = group.status === 'blocked'
                    const disabled = blocked || taken
                    const label = `${seatTypeLabels[group.type]} ${group.places.join(' và ')}${blocked ? ', không khả dụng' : taken ? ', đã có người đặt' : isSelected ? ', đang chọn' : ''}`
                    return (
                      <span
                        key={group.id}
                        role="gridcell"
                        className={'flex ' + (gap ? 'ml-3 sm:ml-5' : '')}
                      >
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => onToggle(group)}
                          aria-pressed={isSelected}
                          aria-label={label}
                          title={label}
                          style={{
                            width: `calc(var(--seat) * ${group.places.length} + ${(group.places.length - 1) * 2}px)`,
                          }}
                          className={
                            'h-[var(--seat)] rounded-t-md border text-[9px] sm:text-[10px] font-semibold leading-none transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#034ea2] ' +
                            (isSelected
                              ? 'border-brand bg-brand text-white'
                              : disabled
                                ? 'cursor-not-allowed border-gray-300 bg-gray-300 text-gray-500'
                                : seatClass[group.type] + ' hover:border-brand hover:text-brand')
                          }
                        >
                          {blocked
                            ? '✕'
                            : group.places.map((place) => place.replace(/^[A-Z]+/i, '')).join(' ')}
                        </button>
                      </span>
                    )
                  })}
                  <span
                    className="w-6 shrink-0 text-center text-xs font-semibold text-muted"
                    aria-hidden="true"
                  >
                    {row}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
      <ul
        className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4 text-xs"
        aria-label="Chú thích ghế"
      >
        {types.map((type) => (
          <li key={type} className="flex items-center gap-2">
            <span
              className={
                'h-4 rounded-t border ' + seatClass[type] + (type === 'couple' ? ' w-8' : ' w-4')
              }
            />
            {seatTypeLabels[type]}
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span className="size-4 rounded-t border border-brand bg-brand" />
          Ghế đang chọn
        </li>
        <li className="flex items-center gap-2">
          <span className="size-4 rounded-t border border-gray-300 bg-gray-300" />
          Ghế đã đặt
        </li>
      </ul>
    </div>
  )
}
