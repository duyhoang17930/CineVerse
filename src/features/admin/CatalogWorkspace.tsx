import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { PublicApiError } from '../../api/client'
import {
  createAdminCatalogMovieDraft,
  listAdminCatalogMovies,
  readAdminCatalogMovie,
  updateAdminCatalogMovieDraft,
  type AdminCatalogMovieDetail,
  type AdminCatalogMovieSummary,
  type CatalogMovieStatus,
} from '../../api/admin'
import type { AdminCatalogMovieDraftInput } from '@cineverse/contracts'
import { AdminMutationForm } from './AdminMutationForm'
import { CatalogAuditHistory } from './AdminAuditTimeline'
import { CatalogWorkflowActions } from './CatalogWorkflowActions'
import {
  CatalogVersionDiff,
  CatalogVersionHistory,
  type CatalogVersionDiffField,
} from './CatalogVersionHistory'
import type { AdminPermission } from '../../api/admin'
import { CatalogMediaManager } from './CatalogMediaManager'
import { SourceMediaManager } from './media/SourceMediaManager'
import { listAdminMoviePosterThumbnails } from '../../api/admin-catalog-media'
import { statusLabels } from './ui'

const statuses: CatalogMovieStatus[] = [
  'draft',
  'in_review',
  'changes_requested',
  'published',
  'archived',
]

export function CatalogWorkspace({
  movieId,
  create = false,
  edit = false,
  canEdit = false,
  permissions = [],
}: {
  movieId?: string
  create?: boolean
  edit?: boolean
  canEdit?: boolean
  permissions?: AdminPermission[]
}) {
  if (create || edit) {
    return <CatalogMovieDraftForm movieId={edit ? movieId : undefined} canEdit={canEdit} />
  }
  return movieId ? (
    <CatalogMovieDetailView movieId={movieId} permissions={permissions} />
  ) : (
    <CatalogMovieQueue canEdit={canEdit} />
  )
}

function CatalogMovieQueue({ canEdit }: { canEdit: boolean }) {
  const [locale, setLocale] = useState('vi')
  const [status, setStatus] = useState<CatalogMovieStatus | ''>('')
  const [queryInput, setQueryInput] = useState('')
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState<string | undefined>()
  const [previousCursors, setPreviousCursors] = useState<Array<string | undefined>>([])
  const [movies, setMovies] = useState<AdminCatalogMovieSummary[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [posters, setPosters] = useState<Record<string, string | null>>({})

  useEffect(() => {
    const ids = movies.map((movie) => movie.id)
    if (ids.length === 0) return
    let active = true
    void listAdminMoviePosterThumbnails(ids)
      .then((result) => {
        if (!active) return
        setPosters((current) => {
          const next = { ...current }
          for (const entry of result.data) next[entry.movieId] = entry.posterUrl
          return next
        })
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [movies])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const input = {
      locale,
      limit: 20,
      ...(status ? { status } : {}),
      ...(query ? { q: query } : {}),
      ...(cursor ? { cursor } : {}),
    }
    void listAdminCatalogMovies(input)
      .then((result) => {
        if (!active) return
        setMovies(result.data)
        setNextCursor(result.page.nextCursor)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setMovies([])
        setNextCursor(null)
        setError(
          reason instanceof PublicApiError
            ? reason.message
            : 'Không thể tải danh sách phim. Vui lòng thử lại.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [locale, status, query, cursor, reloadKey])

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setQuery(queryInput.trim())
    setCursor(undefined)
    setPreviousCursors([])
  }

  return (
    <section aria-labelledby="catalog-heading">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#034ea2]">
          Quản lý danh mục
        </p>
        <h1 id="catalog-heading" className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
          Danh sách phim
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6b7080]">
          Xem hồ sơ phim và quản lý các bản nháp chưa gửi duyệt. Việc duyệt và xuất bản dùng các quyền
          riêng biệt.
        </p>
      </div>

      {canEdit && (
        <a className="admin-button admin-button-primary mt-5" href="/admin/catalog/movies/new">
          Tạo bản nháp phim
        </a>
      )}

      <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={submitSearch}>
        <label className="text-xs font-bold">
          Ngôn ngữ
          <select
            className="mt-1.5 block h-10 min-w-28 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
            value={locale}
            onChange={(event) => {
              setLocale(event.target.value)
              setCursor(undefined)
              setPreviousCursors([])
            }}
          >
            <option value="vi">Tiếng Việt (vi)</option>
            <option value="en">Tiếng Anh (en)</option>
          </select>
        </label>
        <label className="text-xs font-bold">
          Lọc theo trạng thái xuất bản
          <select
            className="mt-1.5 block h-10 min-w-48 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as CatalogMovieStatus | '')
              setCursor(undefined)
              setPreviousCursors([])
            }}
          >
            <option value="">Tất cả trạng thái</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {statusLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold">
          Tìm theo tên phim hoặc slug
          <input
            className="mt-1.5 block h-10 w-72 max-w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15"
            maxLength={100}
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
          />
        </label>
        <button className="admin-button admin-button-primary" type="submit">
          Tìm kiếm
        </button>
        {(status || query) && (
          <button
            className="admin-button admin-button-secondary"
            type="button"
            onClick={() => {
              setStatus('')
              setLocale('vi')
              setQuery('')
              setQueryInput('')
              setCursor(undefined)
              setPreviousCursors([])
            }}
          >
            Xóa bộ lọc
          </button>
        )}
      </form>

      {error && (
        <div
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          <span>{error}</span>
          <button
            className="font-extrabold underline"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Thử lại
          </button>
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl border border-[#e3e7ef] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ededf0] px-5 py-4">
          <p className="text-sm font-extrabold">Danh sách phim</p>
          <p className="text-xs text-[#6b7080]" aria-live="polite">
            {loading ? 'Đang tải…' : `${movies.length} phim trên trang này`}
          </p>
        </div>
        {loading ? (
          <p className="px-5 py-12 text-center text-sm text-[#6b7080]" role="status">
            Đang tải danh sách phim…
          </p>
        ) : movies.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#6b7080]">
                <tr>
                  <th className="w-16 px-5 py-3 font-black">Poster</th>
                  <th className="px-5 py-3 font-black">Tên phim và slug</th>
                  <th className="px-5 py-3 font-black">Phiên bản</th>
                  <th className="px-5 py-3 font-black">Khởi chiếu</th>
                  <th className="px-5 py-3 font-black">Xuất bản</th>
                  <th className="px-5 py-3 font-black">Cập nhật</th>
                  <th className="px-5 py-3">
                    <span className="sr-only">Mở phim</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {movies.map((movie) => (
                  <tr key={movie.id} className="hover:bg-[#fcfcfd]">
                    <td className="px-5 py-3">
                      {posters[movie.id] ? (
                        <img
                          src={posters[movie.id]!}
                          alt=""
                          loading="lazy"
                          className="h-14 w-10 rounded border border-[#e3e7ef] bg-[#f1f3f7] object-cover"
                        />
                      ) : (
                        <span
                          className="grid h-14 w-10 place-items-center rounded border border-dashed border-[#cfd6e3] text-[9px] text-[#9aa1b1]"
                          title="Chưa có poster"
                        >
                          —
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <a
                        href={`/admin/catalog/movies/${encodeURIComponent(movie.id)}`}
                        className="font-bold text-[#034ea2] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#034ea2]"
                      >
                        {movie.title}
                      </a>
                      <p className="mt-1 font-mono text-[10px] text-[#85858e]">
                        {movie.slug} · {movie.locale}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">v{movie.version}</td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">
                      {movie.releaseDate || 'Chưa có ngày'}
                      <span className="mt-1 block text-[10px] text-[#85858e]">
                        {statusLabel(movie.releaseStatus)}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={movie.status} />
                    </td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">
                      {formatDate(movie.updatedAt)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <a
                        href={`/admin/catalog/movies/${encodeURIComponent(movie.id)}`}
                        className="text-xs font-extrabold text-[#034ea2] hover:underline"
                      >
                        Xem chi tiết
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-bold">Không tìm thấy phim nào</p>
            <p className="mt-1 text-xs text-[#6b7080]">
              Hãy thử tên phim, slug hoặc bộ lọc trạng thái khác.
            </p>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#ededf0] px-5 py-3">
          <button
            className="admin-button admin-button-secondary"
            disabled={loading || previousCursors.length === 0}
            onClick={() => {
              const previous = [...previousCursors]
              setCursor(previous.pop())
              setPreviousCursors(previous)
            }}
          >
            Trang trước
          </button>
          <button
            className="admin-button admin-button-secondary"
            disabled={loading || !nextCursor}
            onClick={() => {
              if (!nextCursor) return
              setPreviousCursors((items) => [...items, cursor])
              setCursor(nextCursor)
            }}
          >
            Trang sau
          </button>
        </div>
      </div>
      <p className="mt-4 text-xs leading-5 text-[#6b7080]">
        Poster lấy từ media công khai của phim; URL ảnh riêng tư không được hiển thị tại đây. Các thao tác bản nháp và vòng đời được
        dịch vụ danh mục kiểm tra.
      </p>
    </section>
  )
}

function CatalogMovieDetailView({
  movieId,
  permissions,
}: {
  movieId: string
  permissions: AdminPermission[]
}) {
  const canEdit = permissions.includes('catalog.content.edit')
  const [movie, setMovie] = useState<AdminCatalogMovieDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [comparison, setComparison] = useState<AdminCatalogMovieDetail | null>(null)
  const [comparisonError, setComparisonError] = useState('')
  const [comparisonLoading, setComparisonLoading] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void readAdminCatalogMovie(movieId)
      .then((result) => {
        if (active) setMovie(result.data)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setMovie(null)
        setError(
          reason instanceof PublicApiError
            ? reason.message
            : 'Không thể tải hồ sơ phim.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [movieId, reloadKey])

  async function compareVersion(id: string) {
    setComparisonLoading(true)
    setComparisonError('')
    try {
      const result = await readAdminCatalogMovie(id)
      setComparison(result.data)
    } catch (reason) {
      setComparisonError(
        reason instanceof PublicApiError
          ? reason.message
          : 'Không thể tải phiên bản phim đã chọn.',
      )
    } finally {
      setComparisonLoading(false)
    }
  }

  return (
    <section aria-labelledby="catalog-movie-heading">
      <a
        href="/admin/catalog/movies"
        className="text-xs font-extrabold text-[#034ea2] hover:underline"
      >
        ← Quay lại danh sách phim
      </a>
      {error && (
        <div
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          <span>{error}</span>
          <button
            className="font-extrabold underline"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Thử lại
          </button>
        </div>
      )}
      {loading ? (
        <p className="py-16 text-center text-sm text-[#6b7080]" role="status">
          Đang tải hồ sơ phim…
        </p>
      ) : !movie ? (
        <div className="mt-6 rounded-2xl border border-[#e3e7ef] bg-white p-8 text-center">
          <h1 id="catalog-movie-heading" className="text-lg font-black">
            Không có hồ sơ
          </h1>
          <p className="mt-2 text-sm text-[#6b7080]">
            Hồ sơ có thể đã bị xóa hoặc quyền truy cập của bạn đã thay đổi.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#034ea2]">
                Hồ sơ phim · {movie.locale}
              </p>
              <h1
                id="catalog-movie-heading"
                className="mt-2 text-2xl font-black tracking-tight sm:text-3xl"
              >
                {movie.title}
              </h1>
              <p className="mt-2 font-mono text-xs text-[#6b7080]">
                {movie.slug} · phiên bản {movie.version}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {canEdit && ['draft', 'changes_requested'].includes(movie.status) && (
                <a
                  className="admin-button admin-button-secondary"
                  href={`/admin/catalog/movies/${encodeURIComponent(movie.id)}/edit`}
                >
                  Sửa bản nháp
                </a>
              )}
              <StatusBadge status={movie.status} />
            </div>
          </div>

          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-5">
              <section className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Nội dung phim</h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#4d4d57]">
                  {movie.synopsis || 'Chưa có nội dung phim.'}
                </p>
              </section>
              <section className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Đoàn làm phim</h2>
                {movie.credits.length ? (
                  <div className="mt-3 divide-y divide-[#ededf0]">
                    {movie.credits.map((credit, index) => (
                      <div
                        key={`${credit.role}-${credit.displayName}-${index}`}
                        className="flex flex-wrap justify-between gap-2 py-3 text-sm"
                      >
                        <span className="font-semibold text-[#4d4d57]">
                          {credit.displayName}
                          {credit.characterName ? ` · ${credit.characterName}` : ''}
                        </span>
                        <span className="text-xs capitalize text-[#6b7080]">
                          {creditRoleLabels[credit.role] ?? credit.role}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-[#6b7080]">Chưa thêm thông tin đoàn làm phim.</p>
                )}
              </section>
              <section className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Thể loại</h2>
                {movie.genres.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {movie.genres.map((genre) => (
                      <span
                        key={`${genre.slug}-${genre.name}`}
                        className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f6] px-3 py-1.5 text-xs font-semibold text-[#55555f]"
                      >
                        {genre.name}
                        <span className="text-[9px] uppercase tracking-wide text-[#85858e]">
                          {statusLabel(genre.status)}
                        </span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-[#6b7080]">Phim chưa được gắn thể loại nào.</p>
                )}
              </section>
              <SourceMediaManager owner="movies" recordId={movie.id} permissions={permissions} />
              <CatalogMediaManager
                entityType="movie"
                recordId={movie.id}
                status={movie.status}
                updatedAt={movie.updatedAt}
                artworks={movie.artworks.map((asset) => ({ ...asset, id: asset.assetId }))}
                permissions={permissions}
                onRefresh={() => setReloadKey((key) => key + 1)}
              />
            </div>

            <aside className="space-y-5">
              <section className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Thông tin phát hành</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Ngày khởi chiếu" value={movie.releaseDate || 'Chưa đặt'} />
                  <InfoRow label="Trạng thái chiếu" value={statusLabel(movie.releaseStatus)} />
                  <InfoRow label="Phân loại độ tuổi" value={movie.ageRating || 'Chưa đặt'} />
                  <InfoRow
                    label="Thời lượng"
                    value={movie.durationMinutes ? `${movie.durationMinutes} phút` : 'Chưa đặt'}
                  />
                  <InfoRow
                    label="Điểm đánh giá"
                    value={movie.score === null ? 'Chưa đặt' : `${movie.score} / 10`}
                  />
                  <InfoRow label="Nguồn điểm" value={movie.scoreSource || 'Chưa ghi nhận'} />
                  <InfoRow label="Ngày tạo" value={formatDate(movie.createdAt)} />
                  <InfoRow label="Cập nhật" value={formatDate(movie.updatedAt)} />
                  <InfoRow
                    label="Xuất bản"
                    value={movie.publishedAt ? formatDate(movie.publishedAt) : 'Chưa xuất bản'}
                  />
                </dl>
              </section>
              <CatalogVersionHistory
                entityType="movie"
                currentId={movie.id}
                versions={movie.versionHistory}
                onCompare={(id) => void compareVersion(id)}
              />
              {comparisonLoading && (
                <p className="text-xs text-[#6b7080]" role="status">
                  Đang tải so sánh phiên bản…
                </p>
              )}
              {comparisonError && (
                <p className="text-xs text-red-700" role="alert">
                  {comparisonError}
                </p>
              )}
              <section className="rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Nguồn dữ liệu</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Chủ sở hữu" value={movie.sourceOwner || 'Chưa ghi nhận'} />
                  <InfoRow label="Tham chiếu" value={movie.sourceReference || 'Chưa ghi nhận'} />
                </dl>
              </section>
              <CatalogWorkflowActions
                recordId={movie.id}
                recordType="movie"
                status={movie.status}
                updatedAt={movie.updatedAt}
                permissions={permissions}
                onRefresh={() => setReloadKey((key) => key + 1)}
                version={movie.version}
                publishedAt={movie.publishedAt}
                versionHistory={movie.versionHistory}
              />
            </aside>
          </div>
          {comparison && (
            <CatalogVersionDiff
              currentVersion={movie.version}
              previousVersion={comparison.version}
              fields={movieVersionDiff(comparison, movie)}
              onClose={() => setComparison(null)}
            />
          )}
          <CatalogAuditHistory entityType="movie" recordId={movie.id} reloadKey={reloadKey} />
        </>
      )}
    </section>
  )
}

function movieVersionDiff(
  previous: AdminCatalogMovieDetail,
  current: AdminCatalogMovieDetail,
): CatalogVersionDiffField[] {
  const text = (value: unknown) =>
    typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value, null, 2)
  return [
    { label: 'Tên phim', previous: previous.title, current: current.title },
    { label: 'Nội dung phim', previous: text(previous.synopsis), current: text(current.synopsis) },
    {
      label: 'Ngày khởi chiếu',
      previous: text(previous.releaseDate),
      current: text(current.releaseDate),
    },
    {
      label: 'Thời lượng',
      previous: text(previous.durationMinutes),
      current: text(current.durationMinutes),
    },
    { label: 'Phân loại độ tuổi', previous: text(previous.ageRating), current: text(current.ageRating) },
    { label: 'Điểm đánh giá', previous: text(previous.score), current: text(current.score) },
    {
      label: 'Nguồn điểm',
      previous: text(previous.scoreSource),
      current: text(current.scoreSource),
    },
    {
      label: 'Trạng thái chiếu',
      previous: statusLabel(previous.releaseStatus),
      current: statusLabel(current.releaseStatus),
    },
    { label: 'Thể loại', previous: text(previous.genres), current: text(current.genres) },
    { label: 'Đoàn làm phim', previous: text(previous.credits), current: text(current.credits) },
    { label: 'Bản quyền hình ảnh', previous: text(previous.artworks), current: text(current.artworks) },
  ]
}

interface MovieDraftFormValue {
  slug: string
  locale: string
  title: string
  synopsis: string
  releaseDate: string
  durationMinutes: string
  ageRating: string
  score: string
  scoreSource: string
  releaseStatus: 'now_showing' | 'coming_soon' | 'ended'
  sourceOwner: string
  sourceReference: string
  genreSlugs: string
  creditsText: string
}

const emptyMovieDraft: MovieDraftFormValue = {
  slug: '',
  locale: 'vi',
  title: '',
  synopsis: '',
  releaseDate: '',
  durationMinutes: '',
  ageRating: '',
  score: '',
  scoreSource: '',
  releaseStatus: 'coming_soon',
  sourceOwner: '',
  sourceReference: '',
  genreSlugs: '',
  creditsText: '',
}

function CatalogMovieDraftForm({ movieId, canEdit }: { movieId?: string; canEdit: boolean }) {
  const [movie, setMovie] = useState<AdminCatalogMovieDetail | null>(null)
  const [value, setValue] = useState<MovieDraftFormValue>(emptyMovieDraft)
  const [loading, setLoading] = useState(Boolean(movieId))
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState<PublicApiError | string | null>(null)
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!movieId) return
    let active = true
    setLoading(true)
    setLoadError('')
    void readAdminCatalogMovie(movieId)
      .then(({ data }) => {
        if (!active) return
        setMovie(data)
        setValue({
          slug: data.slug,
          locale: data.locale,
          title: data.title,
          synopsis: data.synopsis ?? '',
          releaseDate: data.releaseDate ?? '',
          durationMinutes: data.durationMinutes?.toString() ?? '',
          ageRating: data.ageRating ?? '',
          score: data.score?.toString() ?? '',
          scoreSource: data.scoreSource ?? '',
          releaseStatus: data.releaseStatus,
          sourceOwner: data.sourceOwner ?? '',
          sourceReference: data.sourceReference ?? '',
          genreSlugs: data.genres.map((genre) => genre.slug).join(', '),
          creditsText: data.credits
            .map((credit) => `${credit.role}|${credit.displayName}|${credit.characterName ?? ''}`)
            .join('\n'),
        })
      })
      .catch((reason: unknown) => {
        if (!active) return
        setLoadError(
          reason instanceof PublicApiError
            ? reason.message
            : 'Không thể tải bản nháp phim.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [movieId])

  function updateField<K extends keyof MovieDraftFormValue>(key: K, next: MovieDraftFormValue[K]) {
    setValue((current) => ({ ...current, [key]: next }))
    setDirty(true)
    setError(null)
    setNotice('')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError(null)
    setNotice('')
    try {
      const input: AdminCatalogMovieDraftInput = {
        slug: value.slug.trim().toLowerCase(),
        locale: value.locale,
        title: value.title.trim(),
        synopsis: value.synopsis.trim() || null,
        releaseDate: value.releaseDate || null,
        durationMinutes: value.durationMinutes ? Number(value.durationMinutes) : null,
        ageRating: value.ageRating
          ? (value.ageRating as AdminCatalogMovieDraftInput['ageRating'])
          : null,
        score: value.score ? Number(value.score) : null,
        scoreSource: value.scoreSource.trim() || null,
        releaseStatus: value.releaseStatus,
        sourceOwner: value.sourceOwner.trim() || null,
        sourceReference: value.sourceReference.trim() || null,
        genreSlugs: value.genreSlugs
          .split(',')
          .map((slug) => slug.trim().toLowerCase())
          .filter(Boolean),
        credits: parseMovieCredits(value.creditsText),
      }
      if (movieId && movie) {
        const result = await updateAdminCatalogMovieDraft(movieId, {
          ...input,
          expectedUpdatedAt: movie.updatedAt,
        })
        setMovie(result.data)
        setDirty(false)
        setNotice('Đã lưu thay đổi bản nháp.')
      } else {
        const result = await createAdminCatalogMovieDraft(input)
        window.location.href = `/admin/catalog/movies/${encodeURIComponent(result.data.id)}`
      }
    } catch (reason) {
      setError(
        reason instanceof PublicApiError
          ? reason
          : reason instanceof Error
            ? reason.message
            : 'Không thể lưu bản nháp phim. Hãy kiểm tra các trường và thử lại.',
      )
    } finally {
      setPending(false)
    }
  }

  if (!canEdit) {
    return (
      <p
        className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        role="alert"
      >
        Quyền nhân viên của bạn không cho phép chỉnh sửa bản nháp danh mục.
      </p>
    )
  }

  if (loading)
    return (
      <p className="py-16 text-center text-sm text-[#6b7080]" role="status">
        Đang tải bản nháp phim…
      </p>
    )
  if (loadError) {
    return (
      <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
        {loadError}
      </p>
    )
  }
  if (movieId && (!movie || !['draft', 'changes_requested'].includes(movie.status))) {
    return (
      <div className="rounded-2xl border border-[#e3e7ef] bg-white p-6">
        <p className="text-sm font-bold">Phim này không phải là bản nháp có thể chỉnh sửa.</p>
        <a
          className="mt-4 inline-flex text-xs font-extrabold text-[#034ea2] hover:underline"
          href={`/admin/catalog/movies/${encodeURIComponent(movieId)}`}
        >
          Quay lại hồ sơ phim
        </a>
      </div>
    )
  }

  return (
    <section aria-labelledby="movie-draft-heading">
      <a
        href={
          movieId ? `/admin/catalog/movies/${encodeURIComponent(movieId)}` : '/admin/catalog/movies'
        }
        className="text-xs font-extrabold text-[#034ea2] hover:underline"
      >
        ← Quay lại danh sách phim
      </a>
      <div className="mt-5 rounded-2xl border border-[#e3e7ef] bg-white p-5 shadow-sm sm:p-7">
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#034ea2]">
          Quản lý danh mục
        </p>
        <h1 id="movie-draft-heading" className="mt-2 text-2xl font-black tracking-tight">
          {movieId ? 'Sửa bản nháp phim' : 'Tạo bản nháp phim'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#6b7080]">
          Khi lưu, bản ghi vẫn ở trạng thái nháp. Việc duyệt, xuất bản và ngừng phát hành dùng các quyền
          nhân viên riêng biệt.
        </p>

        <div className="mt-6">
          <AdminMutationForm
            onSubmit={save}
            isDirty={dirty}
            isPending={pending}
            saveLabel={movieId ? 'Lưu bản nháp' : 'Tạo bản nháp'}
            error={error}
            notice={notice}
            cancelHref={
              movieId
                ? `/admin/catalog/movies/${encodeURIComponent(movieId)}`
                : '/admin/catalog/movies'
            }
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Tên phim">
                <input
                  className={inputClass}
                  maxLength={240}
                  required
                  value={value.title}
                  onChange={(event) => updateField('title', event.target.value)}
                />
              </Field>
              <Field label="Slug">
                <input
                  className={inputClass}
                  maxLength={120}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  required
                  value={value.slug}
                  onChange={(event) => updateField('slug', event.target.value)}
                />
              </Field>
              <Field label="Ngôn ngữ">
                <select
                  className={inputClass}
                  value={value.locale}
                  onChange={(event) => updateField('locale', event.target.value)}
                >
                  <option value="vi">Tiếng Việt (vi)</option>
                  <option value="en">Tiếng Anh (en)</option>
                </select>
              </Field>
              <Field label="Trạng thái chiếu">
                <select
                  className={inputClass}
                  value={value.releaseStatus}
                  onChange={(event) =>
                    updateField(
                      'releaseStatus',
                      event.target.value as MovieDraftFormValue['releaseStatus'],
                    )
                  }
                >
                  <option value="coming_soon">Sắp chiếu</option>
                  <option value="now_showing">Đang chiếu</option>
                  <option value="ended">Đã kết thúc</option>
                </select>
              </Field>
              <Field label="Ngày khởi chiếu">
                <input
                  className={inputClass}
                  type="date"
                  value={value.releaseDate}
                  onChange={(event) => updateField('releaseDate', event.target.value)}
                />
              </Field>
              <Field label="Thời lượng (phút)">
                <input
                  className={inputClass}
                  type="number"
                  min="1"
                  max="600"
                  step="1"
                  value={value.durationMinutes}
                  onChange={(event) => updateField('durationMinutes', event.target.value)}
                />
              </Field>
              <Field label="Phân loại độ tuổi">
                <select
                  className={inputClass}
                  value={value.ageRating}
                  onChange={(event) => updateField('ageRating', event.target.value)}
                >
                  <option value="">Chưa đặt</option>
                  {(['P', 'K', 'T13', 'T16', 'T18'] as const).map((rating) => (
                    <option key={rating} value={rating}>
                      {rating}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Điểm đánh giá">
                <input
                  className={inputClass}
                  type="number"
                  min="0"
                  max="10"
                  step="0.1"
                  value={value.score}
                  onChange={(event) => updateField('score', event.target.value)}
                />
              </Field>
              <Field label="Nguồn điểm">
                <input
                  className={inputClass}
                  maxLength={300}
                  value={value.scoreSource}
                  onChange={(event) => updateField('scoreSource', event.target.value)}
                />
              </Field>
              <Field label="Chủ sở hữu nguồn">
                <input
                  className={inputClass}
                  maxLength={160}
                  value={value.sourceOwner}
                  onChange={(event) => updateField('sourceOwner', event.target.value)}
                />
              </Field>
              <Field label="Tham chiếu nguồn">
                <input
                  className={inputClass}
                  maxLength={1000}
                  value={value.sourceReference}
                  onChange={(event) => updateField('sourceReference', event.target.value)}
                />
              </Field>
            </div>
            <Field label="Nội dung phim">
              <textarea
                className={`${inputClass} min-h-36 py-3`}
                maxLength={12000}
                value={value.synopsis}
                onChange={(event) => updateField('synopsis', event.target.value)}
              />
            </Field>
            <Field label="Slug thể loại (phân cách bằng dấu phẩy)">
              <input
                className={inputClass}
                maxLength={1200}
                value={value.genreSlugs}
                onChange={(event) => updateField('genreSlugs', event.target.value)}
              />
            </Field>
            <Field label="Đoàn làm phim (mỗi dòng: vai trò|tên|nhân vật)">
              <textarea
                className={`${inputClass} min-h-36 py-3 font-mono text-xs`}
                maxLength={20000}
                placeholder={'director|Tên đạo diễn|\ncast|Tên diễn viên|Tên nhân vật'}
                value={value.creditsText}
                onChange={(event) => updateField('creditsText', event.target.value)}
              />
            </Field>
          </AdminMutationForm>
        </div>
      </div>
    </section>
  )
}

const inputClass =
  'mt-1.5 block h-11 w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#034ea2] focus:ring-2 focus:ring-[#034ea2]/15'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-bold">
      {label}
      {children}
    </label>
  )
}

function parseMovieCredits(value: string): AdminCatalogMovieDraftInput['credits'] {
  const rows = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  return rows.map((line) => {
    const [role, displayName, ...characterParts] = line.split('|').map((part) => part.trim())
    if (
      !role ||
      !['cast', 'director', 'writer', 'producer', 'composer'].includes(role) ||
      !displayName ||
      characterParts.length > 1
    ) {
      throw new Error('Nhập mỗi dòng theo dạng vai trò|tên|nhân vật với vai trò được hỗ trợ (cast, director, writer, producer, composer).')
    }
    return {
      role: role as AdminCatalogMovieDraftInput['credits'][number]['role'],
      displayName,
      characterName: characterParts[0] || null,
    }
  })
}

function StatusBadge({ status }: { status: CatalogMovieStatus }) {
  return (
    <span className="inline-flex rounded-full bg-[#f2f2f4] px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-[#666671]">
      {statusLabel(status)}
    </span>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 border-b border-[#f0f0f2] pb-3 last:border-0 last:pb-0 sm:flex-row sm:justify-between sm:gap-3">
      <dt className="text-[#85858e]">{label}</dt>
      <dd className="break-all text-left font-semibold text-[#4d4d57] sm:text-right">{value}</dd>
    </div>
  )
}

function statusLabel(status: string): string {
  return statusLabels[status] ?? status.replaceAll('_', ' ')
}

const creditRoleLabels: Record<string, string> = {
  cast: 'Diễn viên',
  director: 'Đạo diễn',
  writer: 'Biên kịch',
  producer: 'Nhà sản xuất',
  composer: 'Soạn nhạc',
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
