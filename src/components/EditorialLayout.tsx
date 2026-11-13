import type { ReactNode } from 'react'
import { Link } from '../components'
import { publicApi } from '../api/public-api'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'
import { QuickBooking } from './QuickBooking'
import { AgeBadge, RatingBadge } from './CinemaControls'

export function MovieSidebar({ booking = true }: { booking?: boolean }) {
  const movies = useApiResource('editorial-sidebar-movies', async () =>
    (await publicApi.catalog.listMovies({ releaseStatus: 'now_showing', limit: 3 })).data,
  )
  return (
    <aside className="space-y-8">
      {booking && <QuickBooking sidebar />}
      <h2 className="section-title">Phim đang chiếu</h2>
      <ApiResourceMessage state={movies} isEmpty={movies.status === 'ready' && movies.data.length === 0} />
      {(movies.data ?? []).map((movie) => {
        const landscape = movie.artwork.landscape ?? movie.artwork.hero ?? movie.artwork.poster
        return <Link key={movie.slug} to={'/movies/' + movie.slug} className="block">
          <div className="relative aspect-[3/2] overflow-hidden rounded bg-gray-100">
            {landscape && <img src={landscape} alt={movie.title} className="h-full w-full object-cover" />}
            {!landscape && <span className="grid h-full place-items-center text-muted">Ảnh đang cập nhật</span>}
            <div className="absolute bottom-3 right-3">{movie.score !== undefined && <RatingBadge score={movie.score} />}{movie.age && <AgeBadge age={movie.age} />}</div>
          </div>
          <h3 className="mt-3 font-semibold">{movie.title}</h3>
        </Link>
      })}
      <Link className="block text-right text-brand" to="/movies/now-showing">Xem thêm →</Link>
    </aside>
  )
}

export function EditorialLayout({ children }: { children: ReactNode }) {
  return <div className="container-page grid gap-8 py-8 lg:grid-cols-[minmax(0,2.1fr)_minmax(300px,1fr)]"><div className="min-w-0">{children}</div><MovieSidebar /></div>
}
