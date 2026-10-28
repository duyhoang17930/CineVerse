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
            : 'Catalog records could not be loaded. Try again.',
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
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
          Catalog operations
        </p>
        <h1 id="catalog-heading" className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
          Movie records
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6d6d77]">
          Inspect movie records and manage unsubmitted drafts. Review and publication use separate
          permissions.
        </p>
      </div>

      {canEdit && (
        <a className="admin-button admin-button-primary mt-5" href="/admin/catalog/movies/new">
          Create movie draft
        </a>
      )}

      <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={submitSearch}>
        <label className="text-xs font-bold">
          Locale
          <select
            className="mt-1.5 block h-10 min-w-28 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            value={locale}
            onChange={(event) => {
              setLocale(event.target.value)
              setCursor(undefined)
              setPreviousCursors([])
            }}
          >
            <option value="vi">Vietnamese (vi)</option>
            <option value="en">English (en)</option>
          </select>
        </label>
        <label className="text-xs font-bold">
          Filter by publication status
          <select
            className="mt-1.5 block h-10 min-w-48 rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as CatalogMovieStatus | '')
              setCursor(undefined)
              setPreviousCursors([])
            }}
          >
            <option value="">All publication states</option>
            {statuses.map((item) => (
              <option key={item} value={item}>
                {statusLabel(item)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-bold">
          Search by title or slug
          <input
            className="mt-1.5 block h-10 w-72 max-w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
            maxLength={100}
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
          />
        </label>
        <button className="admin-button admin-button-primary" type="submit">
          Search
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
            Clear filters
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
            Try again
          </button>
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl border border-[#e4e4e8] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ededf0] px-5 py-4">
          <p className="text-sm font-extrabold">Catalog records</p>
          <p className="text-xs text-[#777781]" aria-live="polite">
            {loading ? 'Loading records…' : `${movies.length} records on this page`}
          </p>
        </div>
        {loading ? (
          <p className="px-5 py-12 text-center text-sm text-[#777781]" role="status">
            Loading catalog records…
          </p>
        ) : movies.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#777781]">
                <tr>
                  <th className="px-5 py-3 font-black">Title and slug</th>
                  <th className="px-5 py-3 font-black">Version</th>
                  <th className="px-5 py-3 font-black">Release</th>
                  <th className="px-5 py-3 font-black">Publication</th>
                  <th className="px-5 py-3 font-black">Updated</th>
                  <th className="px-5 py-3">
                    <span className="sr-only">Open movie</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {movies.map((movie) => (
                  <tr key={movie.id} className="hover:bg-[#fcfcfd]">
                    <td className="px-5 py-4">
                      <a
                        href={`/admin/catalog/movies/${encodeURIComponent(movie.id)}`}
                        className="font-bold text-[#c85d08] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e36e13]"
                      >
                        {movie.title}
                      </a>
                      <p className="mt-1 font-mono text-[10px] text-[#85858e]">
                        {movie.slug} · {movie.locale}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">v{movie.version}</td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">
                      {movie.releaseDate || 'Date not set'}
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
                        className="text-xs font-extrabold text-[#c85d08] hover:underline"
                      >
                        Inspect
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-bold">No movie records found</p>
            <p className="mt-1 text-xs text-[#777781]">
              Try a different title, slug, or publication filter.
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
            Previous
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
            Next page
          </button>
        </div>
      </div>
      <p className="mt-4 text-xs leading-5 text-[#777781]">
        Private media URLs are not exposed here. Draft and lifecycle actions are checked by the
        Catalog service.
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
            : 'The catalog record could not be loaded.',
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
          : 'The selected movie version could not be loaded.',
      )
    } finally {
      setComparisonLoading(false)
    }
  }

  return (
    <section aria-labelledby="catalog-movie-heading">
      <a
        href="/admin/catalog/movies"
        className="text-xs font-extrabold text-[#c85d08] hover:underline"
      >
        ← Back to movie records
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
            Try again
          </button>
        </div>
      )}
      {loading ? (
        <p className="py-16 text-center text-sm text-[#777781]" role="status">
          Loading catalog record…
        </p>
      ) : !movie ? (
        <div className="mt-6 rounded-2xl border border-[#e4e4e8] bg-white p-8 text-center">
          <h1 id="catalog-movie-heading" className="text-lg font-black">
            Record unavailable
          </h1>
          <p className="mt-2 text-sm text-[#777781]">
            The record may have been removed or your access may have changed.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
                Movie record · {movie.locale}
              </p>
              <h1
                id="catalog-movie-heading"
                className="mt-2 text-2xl font-black tracking-tight sm:text-3xl"
              >
                {movie.title}
              </h1>
              <p className="mt-2 font-mono text-xs text-[#777781]">
                {movie.slug} · version {movie.version}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {canEdit && ['draft', 'changes_requested'].includes(movie.status) && (
                <a
                  className="admin-button admin-button-secondary"
                  href={`/admin/catalog/movies/${encodeURIComponent(movie.id)}/edit`}
                >
                  Edit draft
                </a>
              )}
              <StatusBadge status={movie.status} />
            </div>
          </div>

          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-5">
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Synopsis</h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#4d4d57]">
                  {movie.synopsis || 'No synopsis has been provided.'}
                </p>
              </section>
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Credits</h2>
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
                        <span className="text-xs capitalize text-[#777781]">{credit.role}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-[#777781]">No credits have been added.</p>
                )}
              </section>
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Genres</h2>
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
                  <p className="mt-3 text-sm text-[#777781]">No genres are linked to this movie.</p>
                )}
              </section>
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Media and rights</h2>
                {movie.artworks.length ? (
                  <div className="mt-3 space-y-3">
                    {movie.artworks.map((asset, index) => (
                      <article
                        key={`${asset.variant}-${index}`}
                        className="rounded-xl bg-[#f8f8f9] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-extrabold capitalize">{asset.variant}</p>
                            <p className="mt-1 text-xs text-[#666671]">Alt text: {asset.altText}</p>
                          </div>
                          <RightsBadge status={asset.rightsStatus} />
                        </div>
                        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                          <InfoRow
                            label="Rights owner"
                            value={asset.rightsOwner || 'Not recorded'}
                          />
                          <InfoRow
                            label="License reference"
                            value={asset.licenseReference || 'Not recorded'}
                          />
                          <InfoRow
                            label="Rights start"
                            value={
                              asset.rightsStart ? formatDate(asset.rightsStart) : 'No start date'
                            }
                          />
                          <InfoRow
                            label="Rights end"
                            value={asset.rightsEnd ? formatDate(asset.rightsEnd) : 'No end date'}
                          />
                        </dl>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-[#777781]">
                    No artwork is linked to this record.
                  </p>
                )}
              </section>
            </div>

            <aside className="space-y-5">
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Publication details</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Release date" value={movie.releaseDate || 'Not set'} />
                  <InfoRow label="Release state" value={statusLabel(movie.releaseStatus)} />
                  <InfoRow label="Age rating" value={movie.ageRating || 'Not set'} />
                  <InfoRow
                    label="Duration"
                    value={movie.durationMinutes ? `${movie.durationMinutes} minutes` : 'Not set'}
                  />
                  <InfoRow
                    label="Score"
                    value={movie.score === null ? 'Not set' : `${movie.score} / 10`}
                  />
                  <InfoRow label="Score source" value={movie.scoreSource || 'Not recorded'} />
                  <InfoRow label="Created" value={formatDate(movie.createdAt)} />
                  <InfoRow label="Updated" value={formatDate(movie.updatedAt)} />
                  <InfoRow
                    label="Published"
                    value={movie.publishedAt ? formatDate(movie.publishedAt) : 'Not published'}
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
                <p className="text-xs text-[#777781]" role="status">
                  Loading version comparison…
                </p>
              )}
              {comparisonError && (
                <p className="text-xs text-red-700" role="alert">
                  {comparisonError}
                </p>
              )}
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Source attribution</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Owner" value={movie.sourceOwner || 'Not recorded'} />
                  <InfoRow label="Reference" value={movie.sourceReference || 'Not recorded'} />
                </dl>
              </section>
              <CatalogWorkflowActions
                recordId={movie.id}
                recordType="movie"
                status={movie.status}
                updatedAt={movie.updatedAt}
                permissions={permissions}
                onRefresh={() => setReloadKey((key) => key + 1)}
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
          <CatalogAuditHistory entityType="movie" recordId={movie.id} />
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
    { label: 'Title', previous: previous.title, current: current.title },
    { label: 'Synopsis', previous: text(previous.synopsis), current: text(current.synopsis) },
    {
      label: 'Release date',
      previous: text(previous.releaseDate),
      current: text(current.releaseDate),
    },
    {
      label: 'Duration',
      previous: text(previous.durationMinutes),
      current: text(current.durationMinutes),
    },
    { label: 'Age rating', previous: text(previous.ageRating), current: text(current.ageRating) },
    { label: 'Score', previous: text(previous.score), current: text(current.score) },
    {
      label: 'Score source',
      previous: text(previous.scoreSource),
      current: text(current.scoreSource),
    },
    { label: 'Release state', previous: previous.releaseStatus, current: current.releaseStatus },
    { label: 'Genres', previous: text(previous.genres), current: text(current.genres) },
    { label: 'Credits', previous: text(previous.credits), current: text(current.credits) },
    { label: 'Artwork rights', previous: text(previous.artworks), current: text(current.artworks) },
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
            : 'The catalog draft could not be loaded.',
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
        setNotice('Draft changes saved.')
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
            : 'The movie draft could not be saved. Check the fields and try again.',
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
        Your staff permissions do not allow Catalog draft changes.
      </p>
    )
  }

  if (loading)
    return (
      <p className="py-16 text-center text-sm text-[#777781]" role="status">
        Loading movie draft…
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
      <div className="rounded-2xl border border-[#e4e4e8] bg-white p-6">
        <p className="text-sm font-bold">This movie is not an editable draft.</p>
        <a
          className="mt-4 inline-flex text-xs font-extrabold text-[#c85d08] hover:underline"
          href={`/admin/catalog/movies/${encodeURIComponent(movieId)}`}
        >
          Return to movie record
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
        className="text-xs font-extrabold text-[#c85d08] hover:underline"
      >
        ← Back to movie records
      </a>
      <div className="mt-5 rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-7">
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
          Catalog operations
        </p>
        <h1 id="movie-draft-heading" className="mt-2 text-2xl font-black tracking-tight">
          {movieId ? 'Edit movie draft' : 'Create movie draft'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#6d6d77]">
          Saving keeps this record in draft. Review, publication, and retirement use separate staff
          permissions.
        </p>

        <div className="mt-6">
          <AdminMutationForm
            onSubmit={save}
            isDirty={dirty}
            isPending={pending}
            saveLabel={movieId ? 'Save draft' : 'Create draft'}
            error={error}
            notice={notice}
            cancelHref={
              movieId
                ? `/admin/catalog/movies/${encodeURIComponent(movieId)}`
                : '/admin/catalog/movies'
            }
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Title">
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
              <Field label="Locale">
                <select
                  className={inputClass}
                  value={value.locale}
                  onChange={(event) => updateField('locale', event.target.value)}
                >
                  <option value="vi">Vietnamese (vi)</option>
                  <option value="en">English (en)</option>
                </select>
              </Field>
              <Field label="Release status">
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
                  <option value="coming_soon">Coming soon</option>
                  <option value="now_showing">Now showing</option>
                  <option value="ended">Ended</option>
                </select>
              </Field>
              <Field label="Release date">
                <input
                  className={inputClass}
                  type="date"
                  value={value.releaseDate}
                  onChange={(event) => updateField('releaseDate', event.target.value)}
                />
              </Field>
              <Field label="Duration (minutes)">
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
              <Field label="Age rating">
                <select
                  className={inputClass}
                  value={value.ageRating}
                  onChange={(event) => updateField('ageRating', event.target.value)}
                >
                  <option value="">Not set</option>
                  {(['P', 'K', 'T13', 'T16', 'T18'] as const).map((rating) => (
                    <option key={rating} value={rating}>
                      {rating}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Score">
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
              <Field label="Score source">
                <input
                  className={inputClass}
                  maxLength={300}
                  value={value.scoreSource}
                  onChange={(event) => updateField('scoreSource', event.target.value)}
                />
              </Field>
              <Field label="Source owner">
                <input
                  className={inputClass}
                  maxLength={160}
                  value={value.sourceOwner}
                  onChange={(event) => updateField('sourceOwner', event.target.value)}
                />
              </Field>
              <Field label="Source reference">
                <input
                  className={inputClass}
                  maxLength={1000}
                  value={value.sourceReference}
                  onChange={(event) => updateField('sourceReference', event.target.value)}
                />
              </Field>
            </div>
            <Field label="Synopsis">
              <textarea
                className={`${inputClass} min-h-36 py-3`}
                maxLength={12000}
                value={value.synopsis}
                onChange={(event) => updateField('synopsis', event.target.value)}
              />
            </Field>
            <Field label="Genre slugs (comma separated)">
              <input
                className={inputClass}
                maxLength={1200}
                value={value.genreSlugs}
                onChange={(event) => updateField('genreSlugs', event.target.value)}
              />
            </Field>
            <Field label="Credits (one role|name|character per line)">
              <textarea
                className={`${inputClass} min-h-36 py-3 font-mono text-xs`}
                maxLength={20000}
                placeholder={'director|Director Name|\ncast|Actor Name|Character'}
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
  'mt-1.5 block h-11 w-full rounded-xl border border-[#d9d9de] bg-white px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15'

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
      throw new Error('Enter each credit as role|name|character using a supported role.')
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

function RightsBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    unverified: 'bg-amber-50 text-amber-700',
    approved: 'bg-emerald-50 text-emerald-700',
    rejected: 'bg-red-50 text-red-700',
    expired: 'bg-[#f2f2f4] text-[#777781]',
  }
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${styles[status] || styles.unverified}`}
    >
      {status}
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
  return status.replaceAll('_', ' ')
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
