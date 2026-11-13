import { useState } from 'react'
import { Link } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import {
  libraryEntries,
  actorEntries,
  directorEntries,
  type EditorialEntry,
} from '../fixtures/library'
import { reviewEntries, blogEntries, monthlyEntries } from '../fixtures/editorial'
import { LibraryIntroduction } from './editorial-introductions'
import { apiMode } from '../api/mode'
import { publicApi, type MovieDto } from '../api/public-api'
import { listCatalogPeople } from '../api/people'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'
export type DirectoryKind = 'library' | 'actors' | 'directors' | 'reviews' | 'blog' | 'monthly'
const titles: Record<DirectoryKind, string> = {
  library: 'Phim điện ảnh',
  actors: 'Diễn viên',
  directors: 'Đạo diễn',
  reviews: 'Bình luận phim',
  blog: 'Blog điện ảnh',
  monthly: 'Phim hay tháng',
}
const entries: Record<DirectoryKind, EditorialEntry[]> = {
  library: libraryEntries,
  actors: actorEntries,
  directors: directorEntries,
  reviews: reviewEntries,
  blog: blogEntries,
  monthly: monthlyEntries,
}
const paths: Record<DirectoryKind, string> = {
  library: '/movies/',
  actors: '/people/actors/',
  directors: '/people/directors/',
  reviews: '/reviews/',
  blog: '/blog/',
  monthly: '/movies/monthly/',
}
export function SocialActions({ views, share = false }: { views: number; share?: boolean }) {
  const [liked, setLiked] = useState(false)
  const [message, setMessage] = useState('')
  return (
    <div className="my-2 flex flex-wrap items-center gap-2 text-[10px]">
      <button
        aria-pressed={liked}
        onClick={() => setLiked(!liked)}
        className="rounded bg-[#447bff] px-5 py-1 text-white"
      >
        ☛ {liked ? 'Đã thích' : 'Thích'}
      </button>
      {share && (
        <button
          className="rounded bg-[#447bff] px-3 py-1 text-white"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(location.href)
              setMessage('Đã sao chép liên kết.')
            } catch {
              setMessage('Hãy sao chép liên kết từ thanh địa chỉ.')
            }
          }}
        >
          Chia sẻ
        </button>
      )}
      <span
        aria-label={views + ' lượt xem'}
        className="rounded bg-[#e9edf1] px-5 py-1 text-gray-700"
      >
        ◉ {views}
      </span>
      {message && <span role="status">{message}</span>}
    </div>
  )
}
export function DirectoryPage({ kind }: { kind: DirectoryKind }) {
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [page, setPage] = useState(1)
  const [mobileFilters, setMobileFilters] = useState(false)
  const specs: [string, string, string[]][] =
    kind === 'library'
      ? [
          ['genre', 'Thể loại', ['Hài', 'Hành động', 'Kinh dị']],
          ['country', 'Quốc gia', ['Việt Nam', 'Mỹ']],
          ['year', 'Năm', ['2021', '2026']],
          ['status', 'Đang chiếu/ Sắp chiếu', ['Đang chiếu', 'Sắp chiếu']],
          ['sort', 'Xem nhiều nhất', ['Mới nhất']],
        ]
      : kind === 'actors' || kind === 'directors'
        ? [
            ['country', 'Quốc gia', ['Việt Nam', 'Mỹ']],
            ['sort', 'Xem nhiều nhất', ['Mới nhất']],
          ]
        : kind === 'reviews'
          ? [
              ['category', 'Tất cả', ['Review', 'Preview']],
              ['status', 'Đang chiếu/ Sắp chiếu', ['Đang chiếu', 'Sắp chiếu']],
              ['sort', 'Mới nhất', ['Xem nhiều nhất']],
            ]
          : []
  const shown = entries[kind].filter((e) =>
    Object.entries(filters).every(
      ([key, value]) =>
        !value ||
        key === 'sort' ||
        (key === 'category'
          ? e.title.startsWith('[' + value + ']')
          : e[key as 'country'] === value),
    ),
  )
  const sorted =
    filters.sort === 'Xem nhiều nhất' ? [...shown].sort((a, b) => b.views - a.views) : shown
  return (
    <>
      <EditorialLayout>
        <h1 className="section-title">{titles[kind]}</h1>
        {specs.length > 0 && (
          <>
            <button
              className="my-4 text-sm lg:hidden"
              onClick={() => setMobileFilters(!mobileFilters)}
            >
              Phân loại / Lọc
            </button>
            <div
              className={
                'my-5 gap-2 border-b-[3px] border-blue-700 pb-4 lg:flex ' +
                (mobileFilters ? 'flex flex-wrap' : 'hidden')
              }
            >
              {specs.map(([key, label, values]) => (
                <select
                  key={key}
                  aria-label={label}
                  className="ui-input min-w-0 !w-40 !py-2 text-sm"
                  value={filters[key] || ''}
                  onChange={(e) => {
                    setFilters({ ...filters, [key]: e.target.value })
                    setPage(1)
                  }}
                >
                  <option value="">{label}</option>
                  {values.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ))}
            </div>
          </>
        )}
        <div
          className={'mt-6 space-y-2 ' + (!specs.length ? 'border-t-2 border-blue-700 pt-6' : '')}
        >
          {page === 1 ? (
            sorted.map((e) => (
              <article data-testid="editorial-row" key={e.slug} className="flex gap-4">
                <Link to={paths[kind] + e.slug} className="w-[30%] shrink-0">
                  <img
                    src={'/assets/reference/' + e.image}
                    alt={e.title}
                    className="aspect-[3/2] w-full rounded object-cover"
                  />
                </Link>
                <div className="min-w-0">
                  <Link
                    to={paths[kind] + e.slug}
                    className="text-lg font-medium leading-6 hover:text-brand"
                  >
                    {e.title}
                  </Link>
                  <SocialActions views={e.views} />
                  <p className="line-clamp-3 text-sm leading-[1.2] text-[#9a9eaa]">{e.excerpt}</p>
                </div>
              </article>
            ))
          ) : (
            <p role="status" className="py-12">
              Trang này chưa có dữ liệu. Vui lòng quay lại trang 1.
            </p>
          )}
          {page === 1 && !shown.length && (
            <p role="status">Không có kết quả phù hợp trong dữ liệu hiện có.</p>
          )}
        </div>
        <nav aria-label="Phân trang" className="my-10 flex justify-center gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              aria-current={page === n ? 'page' : undefined}
              onClick={() => setPage(n)}
              className={
                'size-9 rounded border ' +
                (page === n ? 'border-brand bg-brand text-white' : 'border-gray-200')
              }
            >
              {n}
            </button>
          ))}
        </nav>
      </EditorialLayout>
      <LibraryIntroduction kind={kind} />
    </>
  )
}
export function LibraryPage() {
  return apiMode ? <ApiLibraryPage /> : <DirectoryPage kind="library" />
}
export function EditorialListPage({ kind }: { kind: 'reviews' | 'blog' | 'monthly' }) {
  return apiMode ? <ApiEditorialListPage kind={kind} /> : <DirectoryPage key={kind} kind={kind} />
}
export function PeopleDirectoryPage({ kind }: { kind: 'actors' | 'directors' }) {
  return apiMode ? <ApiPeopleDirectoryPage kind={kind} /> : <DirectoryPage key={kind} kind={kind} />
}

function ApiLibraryPage() {
  const resource = useApiResource('catalog-library', () =>
    publicApi.catalog.listMovies({ limit: 50 }).then(({ data }) => data),
  )
  return (
    <EditorialLayout>
      <h1 className="section-title">Phim điện ảnh</h1>
      <ApiResourceMessage
        state={resource}
        isEmpty={resource.status === 'ready' && resource.data.length === 0}
      />
      {resource.status === 'ready' && (
        <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {resource.data.map((movie: MovieDto) => (
            <Link key={movie.slug} to={'/movies/' + movie.slug} className="group">
              {movie.artwork.poster ? (
                <img
                  src={movie.artwork.poster}
                  alt={movie.title}
                  className="aspect-[2/3] w-full rounded object-cover"
                />
              ) : (
                <div className="grid aspect-[2/3] place-items-center rounded bg-gray-100 text-xs text-muted">
                  Ảnh đang cập nhật
                </div>
              )}
              <h2 className="mt-2 font-semibold group-hover:text-brand">{movie.title}</h2>
              <p className="mt-1 text-xs text-muted">
                {movie.genres.map((genre) => genre.name).join(' · ')}
              </p>
            </Link>
          ))}
        </div>
      )}
    </EditorialLayout>
  )
}

function ApiEditorialListPage({ kind }: { kind: 'reviews' | 'blog' | 'monthly' }) {
  const resource = useApiResource('catalog-articles:' + kind, () =>
    publicApi.catalog.listContent({ kind: 'article', limit: 50 }).then(({ data }) => data),
  )
  const items =
    (
      resource.data as
        | Array<{
            slug: string
            title: string
            summary?: string | null
            category?: string | null
            sourceMedia?: Array<{ kind: string; url: string; sourcePageUrl: string }>
          }>
        | undefined
    )?.filter((entry) => !entry.category || entry.category === kind) ?? []
  const title = titles[kind]
  return (
    <>
      <EditorialLayout>
        <h1 className="section-title">{title}</h1>
        <ApiResourceMessage
          state={resource}
          isEmpty={resource.status === 'ready' && items.length === 0}
          empty="No approved articles have been published for this section."
        />
        {resource.status === 'ready' && items.length > 0 && (
          <div className="mt-6 space-y-5">
            {items.map((entry) => (
              <article key={entry.slug} className="flex gap-4 border-b pb-5">
                <Link
                  to={paths[kind] + entry.slug}
                  className="grid aspect-[3/2] w-[30%] shrink-0 place-items-center overflow-hidden rounded bg-gray-100 text-xs text-muted"
                >
                  {(() => {
                    const image = entry.sourceMedia?.find((media) => media.kind === 'cover')
                    return image ? (
                      <img src={image.url} alt={entry.title} className="h-full w-full object-cover" />
                    ) : (
                      'Artwork pending'
                    )
                  })()}
                </Link>
                <div>
                  <Link
                    to={paths[kind] + entry.slug}
                    className="text-lg font-medium hover:text-brand"
                  >
                    {entry.title}
                  </Link>
                  <p className="mt-3 line-clamp-3 text-sm text-muted">{entry.summary}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </EditorialLayout>
      <LibraryIntroduction kind={kind} />
    </>
  )
}

function ApiPeopleDirectoryPage({ kind }: { kind: 'actors' | 'directors' }) {
  const role = kind === 'actors' ? 'cast' : 'director'
  const resource = useApiResource('catalog-people:' + role, () => listCatalogPeople(role))
  const title = titles[kind]
  return (
    <EditorialLayout>
      <h1 className="section-title">{title}</h1>
      <ApiResourceMessage
        state={resource}
        isEmpty={resource.status === 'ready' && resource.data.length === 0}
      />
      {resource.status === 'ready' && resource.data.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {resource.data.map((person) => (
            <article key={person.slug} className="rounded border p-3">
              {person.movies[0]?.poster ? (
                <img
                  src={person.movies[0].poster}
                  alt=""
                  className="aspect-[3/2] w-full rounded object-cover"
                />
              ) : (
                <div className="grid aspect-[3/2] place-items-center rounded bg-gray-100 text-xs text-muted">
                  Ảnh đang cập nhật
                </div>
              )}
              <h2 className="mt-3 font-semibold">{person.name}</h2>
              <p className="mt-1 text-xs text-muted">
                {person.movies.length} published film credits
              </p>
              <div className="mt-2 flex flex-wrap gap-x-2 text-xs">
                {person.movies.slice(0, 3).map((movie) => (
                  <Link key={movie.slug} to={'/movies/' + movie.slug} className="text-brand">
                    {movie.title}
                  </Link>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </EditorialLayout>
  )
}
