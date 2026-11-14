import { useEffect, useRef, useState, type ReactNode } from 'react'
import { listAllCatalogMovies, listAllSchedules, listAllVenues } from '../../api/catalog-data'
import { publicApi, type ScheduleDto } from '../../api/public-api'
import { ApiResourceMessage, useApiResource } from '../../api/use-resource'
import { AgeBadge } from '../../components/CinemaControls'
import { orderForBooking } from '../../components/QuickBooking'

export interface PickerSelection {
  city: string
  movie: string
  cinema: string
  date: string
}

const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
const leadingCities = ['ho-chi-minh', 'ha-noi', 'da-nang']
const MOVIES_PER_PAGE = 8
const formatLabels: Record<string, string> = { '2d': '2D', '3d': '3D', imax: 'IMAX', '4dx': '4DX' }

function dayParts(value: string) {
  const [year, month, day] = value.split('-').map(Number) as [number, number, number]
  const date = new Date(year, month - 1, day)
  const now = new Date()
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  return {
    weekday: isToday ? 'Hôm Nay' : weekdays[date.getDay()]!,
    short: `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`,
  }
}

/** CineVerse-style accordion: Chọn vị trí → Chọn phim → Chọn suất. */
export function ShowtimePicker({
  selection,
  sessionId,
  onChange,
  onPickSession,
}: {
  selection: PickerSelection
  sessionId: string
  onChange: (next: Partial<PickerSelection>) => void
  onPickSession: (session: ScheduleDto) => void
}) {
  const { city, movie, cinema, date } = selection
  const venuesApi = useApiResource('picker-venues', listAllVenues)
  const venues = venuesApi.data ?? []
  const cinemaVenue = venues.find((venue) => venue.slug === cinema)
  // A cinema in the link fixes the city.
  const activeCity =
    cinemaVenue?.city.slug ?? venues.find((venue) => venue.city.name === city)?.city.slug ?? city
  const cityReady = venuesApi.status === 'ready' && (!cinema || Boolean(cinemaVenue))
  const cities = [
    ...new Map(venues.map((venue) => [venue.city.slug, venue.city.name])).entries(),
  ].sort(([leftSlug, leftName], [rightSlug, rightName]) => {
    const left = leadingCities.indexOf(leftSlug)
    const right = leadingCities.indexOf(rightSlug)
    if (left !== -1 || right !== -1) return (left === -1 ? 99 : left) - (right === -1 ? 99 : right)
    return leftName.localeCompare(rightName, 'vi')
  })
  const cityName = cities.find(([slug]) => slug === activeCity)?.[1]

  const moviesApi = useApiResource(
    'picker-movies:' + activeCity + ':' + cinema,
    async () => {
      const [showing, coming, available] = await Promise.all([
        listAllCatalogMovies({ releaseStatus: 'now_showing' }),
        listAllCatalogMovies({ releaseStatus: 'coming_soon' }),
        publicApi.cinema
          .getScheduleAvailability({
            citySlug: activeCity,
            ...(cinema ? { venueSlug: cinema } : {}),
          })
          .then(({ data }) => new Set(data.movies)),
      ])
      return orderForBooking(showing, coming).filter((item) => available.has(item.slug))
    },
    Boolean(activeCity && cityReady),
  )
  const movies = moviesApi.data ?? []
  const movieInfo = movies.find((item) => item.slug === movie)
  // A link can name a film that is not (or no longer) on sale here: let the customer pick another.
  const movieUnavailable = Boolean(movie) && moviesApi.status === 'ready' && !movieInfo
  const pageCount = Math.max(1, Math.ceil(movies.length / MOVIES_PER_PAGE))
  const [moviePage, setMoviePage] = useState(0)
  useEffect(() => setMoviePage(0), [activeCity, cinema])
  const currentPage = Math.min(moviePage, pageCount - 1)
  const pageMovies = movies.slice(
    currentPage * MOVIES_PER_PAGE,
    (currentPage + 1) * MOVIES_PER_PAGE,
  )

  const datesApi = useApiResource(
    'picker-dates:' + activeCity + ':' + movie + ':' + cinema,
    () =>
      publicApi.cinema
        .getScheduleAvailability({
          citySlug: activeCity,
          movieSlug: movie,
          ...(cinema ? { venueSlug: cinema } : {}),
        })
        .then(({ data }) => data.dates),
    Boolean(activeCity && cityReady && movie),
  )
  const dates = datesApi.data ?? []
  const activeDate = dates.includes(date) ? date : (dates[0] ?? '')

  const sessionsApi = useApiResource(
    'picker-sessions:' + activeCity + ':' + movie + ':' + cinema + ':' + activeDate,
    () =>
      listAllSchedules({
        citySlug: activeCity,
        movieSlug: movie,
        date: activeDate,
        ...(cinema ? { venueSlug: cinema } : {}),
      }),
    Boolean(activeCity && cityReady && movie && activeDate),
  )
  const byCinema = [
    ...(sessionsApi.data ?? [])
      .reduce((groups, item) => {
        const list = groups.get(item.cinemaId) ?? []
        list.push(item)
        return groups.set(item.cinemaId, list)
      }, new Map<string, ScheduleDto[]>())
      .entries(),
  ]

  const dateStrip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    dateStrip.current
      ?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activeDate, dates.length])

  return (
    <div className="space-y-8">
      <Panel
        title={'Chọn vị trí' + (cityName ? ' - ' + cityName : '')}
        open={!activeCity}
        onToggle={() => onChange({ city: '', cinema: '' })}
        toggleLabel="Đổi vị trí"
      >
        <ApiResourceMessage state={venuesApi} />
        <div className="flex flex-wrap gap-3">
          {cities.map(([slug, name]) => (
            <button
              key={slug}
              type="button"
              aria-pressed={slug === activeCity}
              onClick={() => onChange({ city: slug, cinema: '' })}
              className={
                'rounded border px-4 py-2 text-sm transition-colors ' +
                (slug === activeCity
                  ? 'border-[#034ea2] bg-[#034ea2] text-white'
                  : 'border-[#d9d9d9] bg-white text-[#333] hover:border-[#034ea2] hover:text-[#034ea2]')
              }
            >
              {name}
            </button>
          ))}
        </div>
      </Panel>

      <Panel
        title={'Chọn phim' + (movieInfo ? ' - ' + movieInfo.title : '')}
        open={Boolean(activeCity) && (!movie || movieUnavailable)}
        disabled={!activeCity}
        onToggle={() => onChange({ movie: '' })}
        toggleLabel="Đổi phim"
      >
        {cinemaVenue && (
          <p className="mb-4 text-sm">
            Rạp: <strong>{cinemaVenue.name}</strong>{' '}
            <button
              type="button"
              className="ml-2 text-brand underline"
              onClick={() => onChange({ cinema: '' })}
            >
              Xem tất cả rạp
            </button>
          </p>
        )}
        {movieUnavailable && movies.length > 0 && (
          <p role="status" className="mb-4 rounded bg-[#fff4e8] px-4 py-3 text-sm text-[#8a4b0f]">
            Phim bạn chọn hiện chưa mở bán vé{cityName ? ' tại ' + cityName : ''}. Vui lòng chọn phim
            khác bên dưới.
          </p>
        )}
        <ApiResourceMessage
          state={moviesApi}
          isEmpty={moviesApi.status === 'ready' && movies.length === 0}
          empty="Khu vực này chưa có phim mở bán vé."
        />
        <div className="relative">
          {pageCount > 1 && (
            <>
              <PageArrow
                direction={-1}
                disabled={currentPage === 0}
                onClick={() => setMoviePage(currentPage - 1)}
              />
              <PageArrow
                direction={1}
                disabled={currentPage === pageCount - 1}
                onClick={() => setMoviePage(currentPage + 1)}
              />
            </>
          )}
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
            {pageMovies.map((item) => (
              <button
                key={item.slug}
                type="button"
                aria-pressed={item.slug === movie}
                onClick={() => onChange({ movie: item.slug })}
                className="group text-left"
              >
                <span className="relative block aspect-[2/3] overflow-hidden rounded bg-[#eee]">
                  {item.artwork.poster && (
                    <img
                      src={item.artwork.poster}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  )}
                  {item.age && (
                    <span className="absolute bottom-2 right-2">
                      <AgeBadge age={item.age} />
                    </span>
                  )}
                </span>
                <span className="mt-2 line-clamp-2 block text-sm font-semibold text-[#333] group-hover:text-brand">
                  {item.title}
                </span>
              </button>
            ))}
          </div>
        </div>
        {pageCount > 1 && (
          <p className="mt-4 text-center text-xs text-muted" aria-live="polite">
            Trang {currentPage + 1}/{pageCount} · {movies.length} phim
          </p>
        )}
      </Panel>

      <Panel
        title="Chọn suất"
        open={Boolean(movie && activeCity) && !movieUnavailable}
        disabled={!movie || !activeCity || movieUnavailable}
      >
        <ApiResourceMessage
          state={datesApi}
          isEmpty={datesApi.status === 'ready' && dates.length === 0}
          empty="Phim chưa có suất chiếu ở khu vực này."
        />
        {dates.length > 0 && (
          <div className="flex items-center gap-2">
            <ScrollButton direction={-1} target={dateStrip} />
            <div
              ref={dateStrip}
              role="group"
              aria-label="Ngày chiếu"
              className="flex min-w-0 flex-1 gap-2 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none]"
            >
              {dates.map((value) => {
                const parts = dayParts(value)
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={value === activeDate}
                    onClick={() => onChange({ date: value })}
                    className={
                      'min-w-[76px] shrink-0 rounded border px-2 py-2 text-center text-sm transition-colors ' +
                      (value === activeDate
                        ? 'border-[#034ea2] bg-[#034ea2] text-white'
                        : 'border-[#d9d9d9] bg-white text-[#333] hover:border-[#034ea2]')
                    }
                  >
                    <span className="block">{parts.weekday}</span>
                    <span className="block font-semibold">{parts.short}</span>
                  </button>
                )
              })}
            </div>
            <ScrollButton direction={1} target={dateStrip} />
          </div>
        )}
        {activeDate && (
          <div className="mt-5">
            <ApiResourceMessage
              state={sessionsApi}
              isEmpty={sessionsApi.status === 'ready' && byCinema.length === 0}
              empty="Không còn suất chiếu trong ngày này."
            />
            <ul className="divide-y divide-[#eee]">
              {byCinema.map(([slug, items]) => (
                <li key={slug} className="py-5 first:pt-1">
                  <h3 className="font-semibold text-[#333]">{items[0]!.cinemaName}</h3>
                  {[...new Set(items.map((item) => item.format))].map((format) => (
                    <div
                      key={format}
                      className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-6"
                    >
                      <p className="w-28 shrink-0 pt-2 text-sm text-[#555]">
                        {formatLabels[format] ?? format.toUpperCase()}
                      </p>
                      <div className="flex flex-wrap gap-3">
                        {items
                          .filter((item) => item.format === format)
                          .map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={item.id === sessionId}
                              aria-label={`${movieInfo?.title ?? item.movieId}, ${item.cinemaName}, ${item.time}, ${item.format.toUpperCase()}`}
                              onClick={() => onPickSession(item)}
                              className={
                                'min-w-[76px] rounded border px-4 py-2 text-sm transition-colors ' +
                                (item.id === sessionId
                                  ? 'border-brand bg-brand text-white'
                                  : 'border-[#d9d9d9] bg-white text-[#333] hover:border-brand hover:text-brand')
                              }
                            >
                              {item.time}
                            </button>
                          ))}
                      </div>
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>
    </div>
  )
}

function Panel({
  title,
  open,
  disabled = false,
  onToggle,
  toggleLabel,
  children,
}: {
  title: string
  open: boolean
  disabled?: boolean
  onToggle?: () => void
  toggleLabel?: string
  children: ReactNode
}) {
  return (
    <section className="bg-white shadow-[0_1px_6px_rgba(0,0,0,0.08)]">
      <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-5">
        <h2
          className={
            'text-lg font-semibold md:text-xl ' + (disabled ? 'text-[#999]' : 'text-[#333]')
          }
        >
          {title}
        </h2>
        {!open && !disabled && onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-label={toggleLabel}
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#034ea2] text-white"
          >
            <Chevron up={false} />
          </button>
        ) : (
          <span
            aria-hidden="true"
            className={
              'grid h-6 w-6 shrink-0 place-items-center rounded-full ' +
              (open ? 'bg-[#034ea2] text-white' : 'bg-[#e5e5e5] text-[#034ea2]')
            }
          >
            <Chevron up={open} />
          </span>
        )}
      </div>
      {open && <div className="px-4 pb-5 pt-1 md:px-5">{children}</div>}
    </section>
  )
}

function Chevron({ up }: { up: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={'h-3.5 w-3.5 ' + (up ? 'rotate-180' : '')}
      aria-hidden="true"
    >
      <path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  )
}

function ScrollButton({
  direction,
  target,
}: {
  direction: 1 | -1
  target: React.RefObject<HTMLDivElement | null>
}) {
  return (
    <button
      type="button"
      aria-label={direction < 0 ? 'Ngày trước' : 'Ngày sau'}
      onClick={() => target.current?.scrollBy({ left: direction * 320, behavior: 'smooth' })}
      className="hidden h-9 w-9 shrink-0 place-items-center rounded-full border border-[#d9d9d9] bg-white text-[#555] hover:border-[#034ea2] hover:text-[#034ea2] sm:grid"
    >
      <svg
        viewBox="0 0 20 20"
        className={'h-4 w-4 ' + (direction < 0 ? 'rotate-90' : '-rotate-90')}
      >
        <path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    </button>
  )
}

function PageArrow({
  direction,
  disabled,
  onClick,
}: {
  direction: 1 | -1
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={direction < 0 ? 'Trang phim trước' : 'Trang phim sau'}
      disabled={disabled}
      onClick={onClick}
      className={
        'absolute top-[38%] z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-[#333] shadow-md transition-opacity hover:text-brand disabled:pointer-events-none disabled:opacity-0 ' +
        (direction < 0 ? '-left-3 md:-left-5' : '-right-3 md:-right-5')
      }
    >
      <svg
        viewBox="0 0 20 20"
        className={'h-5 w-5 ' + (direction < 0 ? 'rotate-90' : '-rotate-90')}
      >
        <path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    </button>
  )
}
