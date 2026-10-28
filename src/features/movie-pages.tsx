import { Link } from '../components'
import { movies, cinemas } from '../data'
import { Gallery, reference, EditorialContent } from './reference'
import { CinemaSchedule as Showtimes } from '../components/CinemaSchedule'
export { MovieListPage } from './movie-listing'
export { MovieDetailPage } from './movie-details'
export { CinemaSchedule as Showtimes } from '../components/CinemaSchedule'

export function CinemaDetailPage({ slug }: { slug: string }) {
  const cinema = cinemas.find((c) => c.slug === slug) || cinemas[0]
  const index = slug.includes('nguyen-du') ? 23 : slug.includes('sala') ? 24 : 25
  const data = reference(index)
  return (
    <div className="container-page py-10">
      <h1 className="section-title">{cinema.name}</h1>
      <p className="my-4 text-sm">
        {cinema.address} · {cinema.phone}
      </p>
      <Gallery
        images={data.media.filter((m) => /^https.*galaxy-(nguyen-du|sala|aeon)/i.test(m.alt))}
        title={cinema.name}
      />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_350px]">
        <div>
          {movies
            .filter((m) => m.status === 'now-showing')
            .slice(0, 6)
            .map((m) => (
              <section key={m.slug}>
                <Link to={'/movies/' + m.slug} className="text-xl font-bold">
                  {m.title}
                </Link>
                <Showtimes movie={m.slug} cinemaOnly={cinema.slug} />
              </section>
            ))}
        </div>
        <aside>
          <EditorialContent blocks={data.sections['Giá vé'] || []} />
          <h2 className="section-title my-6">Thông tin chi tiết</h2>
          {data.documents.map((d, i) => (
            <EditorialContent key={i} blocks={d} />
          ))}
        </aside>
      </div>
    </div>
  )
}
