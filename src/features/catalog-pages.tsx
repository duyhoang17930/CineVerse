import { Link } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import { listAllCatalogContent, listAllCatalogMovies } from '../api/catalog-data'
import { listCatalogPeople } from '../api/people'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

export type DirectoryKind = 'library' | 'actors' | 'directors' | 'reviews' | 'blog' | 'monthly'
const titles: Record<DirectoryKind, string> = {
  library: 'Phim điện ảnh', actors: 'Diễn viên', directors: 'Đạo diễn', reviews: 'Bình luận phim', blog: 'Blog điện ảnh', monthly: 'Phim hay tháng',
}
const paths: Record<DirectoryKind, string> = {
  library: '/movies/', actors: '/people/actors/', directors: '/people/directors/', reviews: '/reviews/', blog: '/blog/', monthly: '/movies/monthly/',
}

export function LibraryPage() {
  const resource = useApiResource('catalog-library', () => listAllCatalogMovies())
  return <EditorialLayout>
    <h1 className="section-title">{titles.library}</h1>
    <ApiResourceMessage state={resource} isEmpty={resource.status === 'ready' && resource.data.length === 0} />
    {resource.status === 'ready' && <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
      {resource.data.map((movie) => <Link key={movie.slug} to={'/movies/' + movie.slug} className="group">
        {movie.artwork.poster && <img src={movie.artwork.poster} alt={movie.title} className="aspect-[2/3] w-full rounded object-cover" />}
        <h2 className="mt-2 font-semibold group-hover:text-brand">{movie.title}</h2>
        <p className="mt-1 text-xs text-muted">{movie.genres.map((genre) => genre.name).join(' · ')}</p>
      </Link>)}
    </div>}
  </EditorialLayout>
}

export function EditorialListPage({ kind }: { kind: 'reviews' | 'blog' | 'monthly' }) {
  const resource = useApiResource('catalog-articles:' + kind, async () => {
    const rows = await listAllCatalogContent('article') as Array<{ slug: string; title: string; summary?: string | null; category?: string | null; sourceMedia?: Array<{ kind: string; url: string }> }>
    return rows.filter((item) => item.category === kind)
  })
  const items = resource.data ?? []
  return <EditorialLayout>
    <h1 className="section-title">{titles[kind]}</h1>
    <ApiResourceMessage state={resource} isEmpty={resource.status === 'ready' && items.length === 0} empty="Chưa có bài viết được công bố." />
    {resource.status === 'ready' && <div className="mt-6 space-y-5">
      {items.map((entry) => {
        const image = entry.sourceMedia?.find((media) => media.kind === 'cover' || media.kind === 'landscape')?.url
        return <article key={entry.slug} className="flex gap-4 border-b pb-5">
          <Link to={paths[kind] + entry.slug} className="w-[30%] shrink-0">
            {image && <img src={image} alt={entry.title} className="aspect-[3/2] w-full rounded object-cover" />}
          </Link>
          <div><Link to={paths[kind] + entry.slug} className="text-lg font-medium hover:text-brand">{entry.title}</Link>{entry.summary && <p className="mt-3 line-clamp-3 text-sm text-muted">{entry.summary}</p>}</div>
        </article>
      })}
    </div>}
  </EditorialLayout>
}

export function PeopleDirectoryPage({ kind }: { kind: 'actors' | 'directors' }) {
  const role = kind === 'actors' ? 'cast' : 'director'
  const resource = useApiResource('catalog-people:' + role, () => listCatalogPeople(role))
  const people = resource.data ?? []
  return <EditorialLayout>
    <h1 className="section-title">{titles[kind]}</h1>
    <ApiResourceMessage state={resource} isEmpty={resource.status === 'ready' && people.length === 0} empty="Chưa có nghệ sĩ với phim đã công bố." />
    {resource.status === 'ready' && <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
      {people.map((person) => <Link key={person.slug} to={paths[kind] + person.slug} className="rounded border p-3">
        {person.movies[0]?.poster && <img src={person.movies[0].poster} alt={person.movies[0].title} className="aspect-[3/2] w-full rounded object-cover" />}
        <h2 className="mt-3 font-semibold">{person.name}</h2>
        <p className="mt-1 text-xs text-muted">{person.movies.length} phim đã công bố</p>
        <div className="mt-2 flex flex-wrap gap-x-2 text-xs">{person.movies.slice(0, 3).map((movie) => <span key={movie.slug} className="text-brand">{movie.title}</span>)}</div>
      </Link>)}
    </div>}
  </EditorialLayout>
}
