import { useEffect, useState, type FormEvent } from 'react'
import { listAdminCatalogMovies, listAdminCinemaVenues } from '../../../api/admin'
import {
  createAdminCinemaSession,
  readAdminCinemaVenueManage,
  updateAdminCinemaSession,
  type AdminCinemaSession,
} from '../../../api/admin-cinema'
import {
  Drawer,
  ErrorNotice,
  Field,
  FormGrid,
  Notice,
  fromLocalInputValue,
  inputClass,
  toLocalInputValue,
  useAdminMutation,
  useAdminResource,
} from '../ui'
import { statusLabel } from './shared'

export const formatOptions = ['2d', '3d', 'imax-2d', 'imax-3d', '4dx', 'screenx', 'dolby-atmos']

export function SessionFormDrawer({
  session,
  defaultStart,
  onClose,
  onSaved,
}: {
  session: AdminCinemaSession | null
  defaultStart?: string
  onClose: () => void
  onSaved: (session: AdminCinemaSession) => void
}) {
  const [venueId, setVenueId] = useState(session?.venueId ?? '')
  const [auditoriumId, setAuditoriumId] = useState(session?.auditoriumId ?? '')
  const [layoutVersion, setLayoutVersion] = useState<number | ''>(session?.layoutVersion ?? '')
  const [movieSlug, setMovieSlug] = useState(session?.movieSlug ?? '')
  const [formatSlug, setFormatSlug] = useState(session?.formatSlug ?? '2d')
  const [startsAt, setStartsAt] = useState(toLocalInputValue(session?.startsAt ?? defaultStart ?? null))
  const [endsAt, setEndsAt] = useState(toLocalInputValue(session?.endsAt ?? null))
  const [durationTouched, setDurationTouched] = useState(Boolean(session))
  const mutation = useAdminMutation()

  const venues = useAdminResource(() => listAdminCinemaVenues({ limit: 50 }), [], 'Không tải được danh sách rạp.')
  const venue = useAdminResource(
    () => (venueId ? readAdminCinemaVenueManage(venueId) : Promise.resolve(null)),
    [venueId],
    'Không tải được phòng chiếu.',
  )
  const auditoriums = (venue.data?.data.auditoriums ?? []).filter(
    (item) => item.status !== 'archived' || item.id === auditoriumId,
  )
  const auditorium = auditoriums.find((item) => item.id === auditoriumId)
  const layouts = (auditorium?.layouts ?? []).filter(
    (item) => item.status !== 'archived' || item.version === layoutVersion,
  )

  useEffect(() => {
    if (!auditorium || layoutVersion) return
    const preferred = auditorium.layouts.find((item) => item.status === 'published') ?? auditorium.layouts[0]
    if (preferred) setLayoutVersion(preferred.version)
  }, [auditorium, layoutVersion])

  function changeStart(value: string) {
    setStartsAt(value)
    if (!durationTouched && value) {
      const start = new Date(value)
      if (!Number.isNaN(start.getTime())) {
        setEndsAt(toLocalInputValue(new Date(start.getTime() + 2 * 60 * 60 * 1000).toISOString()))
      }
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const start = fromLocalInputValue(startsAt)
    const end = fromLocalInputValue(endsAt)
    if (!start || !end || !layoutVersion) {
      mutation.setError('Hãy nhập đủ thời gian bắt đầu, kết thúc và sơ đồ ghế.')
      return
    }
    if (new Date(end) <= new Date(start)) {
      mutation.setError('Giờ kết thúc phải sau giờ bắt đầu.')
      return
    }
    const input = {
      movieSlug,
      auditoriumId,
      layoutVersion: Number(layoutVersion),
      formatSlug,
      startsAt: start,
      endsAt: end,
    }
    const result = await mutation.run(() =>
      session
        ? updateAdminCinemaSession(session.id, input, session.updatedAt)
        : createAdminCinemaSession(input),
    )
    if (result) onSaved(result.data)
  }

  return (
    <Drawer
      open
      width="max-w-2xl"
      title={session ? 'Sửa suất chiếu nháp' : 'Tạo suất chiếu'}
      description="Suất chiếu mới ở trạng thái nháp và chưa mở bán. Hệ thống kiểm tra trùng lịch trong cùng phòng chiếu."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" form="session-form" className="admin-button admin-button-primary" disabled={mutation.pending}>
            {mutation.pending ? 'Đang lưu…' : 'Lưu suất chiếu'}
          </button>
        </>
      }
    >
      <form id="session-form" className="space-y-4" onSubmit={(event) => void submit(event)}>
        <ErrorNotice error={mutation.error ?? (venues.error || venue.error || null)} />
        <MoviePicker value={movieSlug} onChange={setMovieSlug} />
        <FormGrid>
          <Field label="Rạp" required>
            <select
              className={inputClass}
              required
              value={venueId}
              onChange={(event) => {
                setVenueId(event.target.value)
                setAuditoriumId('')
                setLayoutVersion('')
              }}
            >
              <option value="">Chọn rạp…</option>
              {(venues.data?.data ?? [])
                .filter((item) => item.status !== 'archived' || item.id === venueId)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.cityName} ({statusLabel(item.status)})
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Phòng chiếu" required>
            <select
              className={inputClass}
              required
              disabled={!venueId}
              value={auditoriumId}
              onChange={(event) => {
                setAuditoriumId(event.target.value)
                setLayoutVersion('')
              }}
            >
              <option value="">{venue.loading ? 'Đang tải…' : 'Chọn phòng chiếu…'}</option>
              {auditoriums.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} · {item.name} ({statusLabel(item.status)})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Phiên bản sơ đồ ghế" required>
            <select
              className={inputClass}
              required
              disabled={!auditorium}
              value={layoutVersion}
              onChange={(event) => setLayoutVersion(event.target.value ? Number(event.target.value) : '')}
            >
              <option value="">Chọn sơ đồ…</option>
              {layouts.map((item) => (
                <option key={item.id} value={item.version}>
                  v{item.version} · {item.seatCount} ghế ({statusLabel(item.status)})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Định dạng" hint="Ví dụ: 2d, 3d, imax-2d" required>
            <input
              className={inputClass}
              list="cinema-formats"
              required
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              value={formatSlug}
              onChange={(event) => setFormatSlug(event.target.value.toLowerCase())}
            />
            <datalist id="cinema-formats">
              {formatOptions.map((item) => <option key={item} value={item} />)}
            </datalist>
          </Field>
          <Field label="Bắt đầu" hint="Theo giờ của trình duyệt" required>
            <input type="datetime-local" className={inputClass} required value={startsAt} onChange={(event) => changeStart(event.target.value)} />
          </Field>
          <Field label="Kết thúc" hint="Mặc định 2 giờ sau khi bắt đầu" required>
            <input
              type="datetime-local"
              className={inputClass}
              required
              value={endsAt}
              onChange={(event) => {
                setDurationTouched(true)
                setEndsAt(event.target.value)
              }}
            />
          </Field>
        </FormGrid>
        {auditorium && auditorium.status !== 'published' && (
          <Notice tone="warning">Phòng chiếu chưa xuất bản: có thể lưu nháp nhưng chưa thể xuất bản suất chiếu.</Notice>
        )}
      </form>
    </Drawer>
  )
}

function MoviePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [includeUnpublished, setIncludeUnpublished] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(q.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [q])
  const movies = useAdminResource(
    () =>
      listAdminCatalogMovies({
        locale: 'vi',
        limit: 50,
        ...(includeUnpublished ? {} : { status: 'published' as const }),
        ...(debounced ? { q: debounced } : {}),
      }),
    [debounced, includeUnpublished],
    'Không tải được danh sách phim.',
  )
  // One option per movie slug: keep the newest version, and never offer archived rows.
  const options = [
    ...(movies.data?.data ?? [])
      .filter((movie) => movie.status !== 'archived')
      .reduce((bySlug, movie) => {
        const current = bySlug.get(movie.slug)
        if (!current || movie.version > current.version) bySlug.set(movie.slug, movie)
        return bySlug
      }, new Map<string, NonNullable<typeof movies.data>['data'][number]>())
      .values(),
  ].sort((left, right) => left.title.localeCompare(right.title, 'vi'))
  const selectedListed = options.some((movie) => movie.slug === value)
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_1.3fr]">
      <Field label="Tìm phim" hint="Theo tên phim trong danh mục">
        <input className={inputClass} value={q} maxLength={100} placeholder="Nhập tên phim…" onChange={(event) => setQ(event.target.value)} />
      </Field>
      <Field
        label="Phim"
        required
        error={movies.error || undefined}
        hint={includeUnpublished ? 'Đang hiển thị cả phim chưa xuất bản (bản mới nhất của mỗi phim).' : 'Chỉ phim đã xuất bản, mỗi phim một dòng.'}
      >
        <select className={inputClass} required value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">{movies.loading ? 'Đang tải…' : 'Chọn phim…'}</option>
          {value && !selectedListed && <option value={value}>{value}</option>}
          {options.map((movie) => (
            <option key={movie.slug} value={movie.slug}>
              {movie.title}
              {movie.status === 'published' ? '' : ` (${statusLabel(movie.status)})`}
            </option>
          ))}
        </select>
      </Field>
      <label className="flex items-center gap-2 text-xs font-bold text-[#3b4152] sm:col-span-2">
        <input
          type="checkbox"
          checked={includeUnpublished}
          onChange={(event) => setIncludeUnpublished(event.target.checked)}
        />
        Gồm cả phim chưa xuất bản (bản nháp, chờ duyệt)
      </label>
    </div>
  )
}
