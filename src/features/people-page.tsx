import { Link } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import { listCatalogPeople } from '../api/people'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

export function PersonDetailPage({ slug }: { slug: string }) {
  const resource = useApiResource('catalog-person:' + slug, async () => {
    const [actors, directors] = await Promise.all([listCatalogPeople('cast'), listCatalogPeople('director')])
    return [...actors, ...directors].find((person) => person.slug === slug) ?? null
  })
  const person = resource.data
  return (
    <EditorialLayout>
      <nav className="mb-4 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / <Link to={person?.role === 'director' ? '/people/directors' : '/people/actors'}>{person?.role === 'director' ? 'Đạo diễn' : 'Diễn viên'}</Link> / {person?.name ?? 'Nhân vật'}
      </nav>
      <ApiResourceMessage state={resource} />
      {resource.status === 'ready' && !person && <p role="status" className="py-8">Không tìm thấy hồ sơ có phim đã công bố.</p>}
      {person && <>
        <h1 className="text-2xl font-semibold">{person.name}</h1>
        <p className="my-3 text-sm text-muted">{person.role === 'director' ? 'Đạo diễn' : 'Diễn viên'}</p>
        <section className="mt-8">
          <h2 className="section-title mb-5">Phim đã tham gia</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            {person.movies.map((movie) => <article data-testid="film-credit" key={movie.slug} className="flex gap-3">
              <Link to={'/movies/' + movie.slug} className="w-32 shrink-0">
                {movie.poster && <img src={movie.poster} alt={movie.title} className="aspect-[2/3] w-full rounded object-cover" />}
              </Link>
              <div><Link to={'/movies/' + movie.slug} className="text-sm font-semibold">{movie.title}</Link></div>
            </article>)}
          </div>
        </section>
      </>}
    </EditorialLayout>
  )
}
