import { useEffect, useState, type FormEvent } from 'react'
import { PublicApiError } from '../../api/client'
import {
  listAdminCatalogMovies,
  readAdminCatalogMovie,
  type AdminCatalogMovieDetail,
  type AdminCatalogMovieSummary,
  type CatalogMovieStatus,
} from '../../api/admin'

const statuses: CatalogMovieStatus[] = [
  'draft',
  'in_review',
  'changes_requested',
  'published',
  'archived',
]

export function CatalogWorkspace({ movieId }: { movieId?: string }) {
  return movieId ? <CatalogMovieDetailView movieId={movieId} /> : <CatalogMovieQueue />
}

function CatalogMovieQueue() {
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
          Inspect draft, review, and published records. Changes remain with the Catalog owner workflow.
        </p>
      </div>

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
            {statuses.map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}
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
        <button className="admin-button admin-button-primary" type="submit">Search</button>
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
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          <span>{error}</span>
          <button className="font-extrabold underline" onClick={() => setReloadKey((key) => key + 1)}>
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
          <p className="px-5 py-12 text-center text-sm text-[#777781]" role="status">Loading catalog records…</p>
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
                  <th className="px-5 py-3"><span className="sr-only">Open movie</span></th>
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
                      <p className="mt-1 font-mono text-[10px] text-[#85858e]">{movie.slug} · {movie.locale}</p>
                    </td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">v{movie.version}</td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">
                      {movie.releaseDate || 'Date not set'}
                      <span className="mt-1 block text-[10px] text-[#85858e]">{statusLabel(movie.releaseStatus)}</span>
                    </td>
                    <td className="px-5 py-4"><StatusBadge status={movie.status} /></td>
                    <td className="px-5 py-4 text-xs text-[#55555f]">{formatDate(movie.updatedAt)}</td>
                    <td className="px-5 py-4 text-right">
                      <a href={`/admin/catalog/movies/${encodeURIComponent(movie.id)}`} className="text-xs font-extrabold text-[#c85d08] hover:underline">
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
            <p className="mt-1 text-xs text-[#777781]">Try a different title, slug, or publication filter.</p>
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
          >Previous</button>
          <button
            className="admin-button admin-button-secondary"
            disabled={loading || !nextCursor}
            onClick={() => {
              if (!nextCursor) return
              setPreviousCursors((items) => [...items, cursor])
              setCursor(nextCursor)
            }}
          >Next page</button>
        </div>
      </div>
      <p className="mt-4 text-xs leading-5 text-[#777781]">
        This page does not create signed media URLs or change catalog records.
      </p>
    </section>
  )
}

function CatalogMovieDetailView({ movieId }: { movieId: string }) {
  const [movie, setMovie] = useState<AdminCatalogMovieDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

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
        setError(reason instanceof PublicApiError ? reason.message : 'The catalog record could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [movieId, reloadKey])

  return (
    <section aria-labelledby="catalog-movie-heading">
      <a href="/admin/catalog/movies" className="text-xs font-extrabold text-[#c85d08] hover:underline">
        ← Back to movie records
      </a>
      {error && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          <span>{error}</span>
          <button className="font-extrabold underline" onClick={() => setReloadKey((key) => key + 1)}>Try again</button>
        </div>
      )}
      {loading ? (
        <p className="py-16 text-center text-sm text-[#777781]" role="status">Loading catalog record…</p>
      ) : !movie ? (
        <div className="mt-6 rounded-2xl border border-[#e4e4e8] bg-white p-8 text-center">
          <h1 id="catalog-movie-heading" className="text-lg font-black">Record unavailable</h1>
          <p className="mt-2 text-sm text-[#777781]">The record may have been removed or your access may have changed.</p>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">Movie record · {movie.locale}</p>
              <h1 id="catalog-movie-heading" className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{movie.title}</h1>
              <p className="mt-2 font-mono text-xs text-[#777781]">{movie.slug} · version {movie.version}</p>
            </div>
            <StatusBadge status={movie.status} />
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
                      <div key={`${credit.role}-${credit.displayName}-${index}`} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
                        <span className="font-semibold text-[#4d4d57]">{credit.displayName}{credit.characterName ? ` · ${credit.characterName}` : ''}</span>
                        <span className="text-xs capitalize text-[#777781]">{credit.role}</span>
                      </div>
                    ))}
                  </div>
                ) : <p className="mt-3 text-sm text-[#777781]">No credits have been added.</p>}
              </section>
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Genres</h2>
                {movie.genres.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {movie.genres.map((genre) => (
                      <span key={`${genre.slug}-${genre.name}`} className="inline-flex items-center gap-2 rounded-full bg-[#f5f5f6] px-3 py-1.5 text-xs font-semibold text-[#55555f]">
                        {genre.name}
                        <span className="text-[9px] uppercase tracking-wide text-[#85858e]">{statusLabel(genre.status)}</span>
                      </span>
                    ))}
                  </div>
                ) : <p className="mt-3 text-sm text-[#777781]">No genres are linked to this movie.</p>}
              </section>
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-extrabold">Media and rights</h2>
                {movie.artworks.length ? (
                  <div className="mt-3 space-y-3">
                    {movie.artworks.map((asset, index) => (
                      <article key={`${asset.variant}-${index}`} className="rounded-xl bg-[#f8f8f9] p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-extrabold capitalize">{asset.variant}</p>
                            <p className="mt-1 text-xs text-[#666671]">Alt text: {asset.altText}</p>
                          </div>
                          <RightsBadge status={asset.rightsStatus} />
                        </div>
                        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                          <InfoRow label="Rights owner" value={asset.rightsOwner || 'Not recorded'} />
                          <InfoRow label="License reference" value={asset.licenseReference || 'Not recorded'} />
                          <InfoRow label="Rights start" value={asset.rightsStart ? formatDate(asset.rightsStart) : 'No start date'} />
                          <InfoRow label="Rights end" value={asset.rightsEnd ? formatDate(asset.rightsEnd) : 'No end date'} />
                        </dl>
                      </article>
                    ))}
                  </div>
                ) : <p className="mt-3 text-sm text-[#777781]">No artwork is linked to this record.</p>}
              </section>
            </div>

            <aside className="space-y-5">
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Publication details</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Release date" value={movie.releaseDate || 'Not set'} />
                  <InfoRow label="Release state" value={statusLabel(movie.releaseStatus)} />
                  <InfoRow label="Age rating" value={movie.ageRating || 'Not set'} />
                  <InfoRow label="Duration" value={movie.durationMinutes ? `${movie.durationMinutes} minutes` : 'Not set'} />
                  <InfoRow label="Score" value={movie.score === null ? 'Not set' : `${movie.score} / 10`} />
                  <InfoRow label="Score source" value={movie.scoreSource || 'Not recorded'} />
                  <InfoRow label="Created" value={formatDate(movie.createdAt)} />
                  <InfoRow label="Updated" value={formatDate(movie.updatedAt)} />
                  <InfoRow label="Published" value={movie.publishedAt ? formatDate(movie.publishedAt) : 'Not published'} />
                </dl>
              </section>
              <section className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold">Source attribution</h2>
                <dl className="mt-4 space-y-3 text-xs">
                  <InfoRow label="Owner" value={movie.sourceOwner || 'Not recorded'} />
                  <InfoRow label="Reference" value={movie.sourceReference || 'Not recorded'} />
                </dl>
              </section>
              <section className="rounded-2xl border border-[#ead9c8] bg-[#fffaf5] p-5">
                <h2 className="text-xs font-extrabold">Owner workflow required</h2>
                <p className="mt-2 text-xs leading-5 text-[#6d6d77]">
                  This view is read-only. Draft changes, review, publication, and media-rights decisions remain in the Catalog owner workflow.
                </p>
              </section>
            </aside>
          </div>
        </>
      )}
    </section>
  )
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
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${styles[status] || styles.unverified}`}>{status}</span>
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
