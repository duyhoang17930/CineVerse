import { Link } from '../components'
import { MoviePoster } from '../components/MoviePoster'
import { publicApi } from '../api/public-api'
import { listAllCatalogMovies } from '../api/catalog-data'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

type ListKind = 'now' | 'coming' | 'imax'
type PageCopy = { title?: string; bodyMarkdown?: string }

export function MovieListPage({ kind }: { kind: ListKind }) {
  const movies = useApiResource('movie-list:' + kind, async () => {
    const query = kind === 'imax' ? { genre: 'imax' } : { releaseStatus: kind === 'now' ? 'now_showing' : 'coming_soon' }
    return listAllCatalogMovies(query)
  })
  const copy = useApiResource('movie-list-copy:' + kind, () =>
    publicApi.catalog.getContent('service', 'movie-list-' + kind + '-intro').then(({ data }) => data as PageCopy),
  )
  const pathByKind: Record<ListKind, string> = { now: 'now-showing', coming: 'coming-soon', imax: 'imax' }
  return (
    <div className="container-page py-10">
      <nav className="mb-10 flex flex-wrap items-center gap-7">
        <h1 className="section-title">Phim</h1>
        {([['now', 'Đang chiếu'], ['coming', 'Sắp chiếu'], ['imax', 'Phim IMAX']] as const).map(([id, label]) => <Link key={id} to={'/movies/' + pathByKind[id]} aria-current={id === kind ? 'page' : undefined} className={'border-b-2 py-3 text-sm ' + (id === kind ? 'border-[#034ea2] font-bold text-[#034ea2]' : 'border-transparent text-muted')}>{label}</Link>)}
      </nav>
      <ApiResourceMessage state={movies} isEmpty={movies.status === 'ready' && movies.data.length === 0} />
      <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-4">{(movies.data ?? []).map((movie) => <MoviePoster key={movie.slug} movie={movie} />)}</div>
      <section className="listing-copy mt-16 space-y-6 text-sm leading-7 text-[#555]">
        <ApiResourceMessage state={copy} />
        {copy.data && <><h2 className="section-title">{copy.data.title}</h2>{(copy.data.bodyMarkdown ?? '').split(/\n\s*\n/).filter(Boolean).map((part, index) => <p key={index}>{part.replace(/^#{1,6}\s+/, '')}</p>)}</>}
      </section>
    </div>
  )
}
