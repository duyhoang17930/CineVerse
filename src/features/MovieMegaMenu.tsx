import { Link } from '../components'
import { AgeBadge } from '../components/CinemaControls'
import { orderForBooking } from '../components/QuickBooking'
import { listAllCatalogMovies } from '../api/catalog-data'
import type { MovieDto } from '../api/public-api'
import { useApiResource } from '../api/use-resource'

const PER_ROW = 4

/** CineVerse-style "Phim" mega menu: Đang chiếu / Sắp chiếu / IMAX, four posters each. */
export function MovieMegaMenu({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  // Loaded the first time the menu opens, then cached by the resource layer.
  const rows = useApiResource(
    'nav-movie-menu',
    async () => {
      const [showing, coming, imax] = await Promise.all([
        listAllCatalogMovies({ releaseStatus: 'now_showing' }),
        listAllCatalogMovies({ releaseStatus: 'coming_soon' }),
        listAllCatalogMovies({ genre: 'imax' }),
      ])
      return {
        showing: orderForBooking(showing, []).slice(0, PER_ROW),
        coming: orderForBooking([], coming).slice(0, PER_ROW),
        imax: orderForBooking(imax, []).slice(0, PER_ROW),
      }
    },
    open,
  )
  const data = rows.data
  return (
    <div className="w-[min(700px,calc(100vw-48px))] space-y-5 p-6">
      {rows.status === 'error' && (
        <p className="text-sm text-muted">Không tải được danh sách phim.</p>
      )}
      <Row
        title="Phim đang chiếu"
        to="/movies/now-showing"
        movies={data?.showing}
        onNavigate={onNavigate}
      />
      <Row
        title="Phim sắp chiếu"
        to="/movies/coming-soon"
        movies={data?.coming}
        onNavigate={onNavigate}
      />
      <Row title="Phim IMAX" to="/movies/imax" movies={data?.imax} onNavigate={onNavigate} />
    </div>
  )
}

function Row({
  title,
  to,
  movies,
  onNavigate,
}: {
  title: string
  to: string
  movies: MovieDto[] | undefined
  onNavigate: () => void
}) {
  if (movies && movies.length === 0) return null
  return (
    <section>
      <Link
        to={to}
        onClick={onNavigate}
        className="mb-3 inline-block border-l-4 border-[#034ea2] pl-2 text-base uppercase text-[#333] hover:text-brand"
      >
        {title}
      </Link>
      <ul className="grid grid-cols-4 gap-4">
        {(movies ?? Array.from({ length: PER_ROW }, () => undefined)).map((movie, index) => (
          <li key={movie?.slug ?? index}>
            {movie ? (
              <div className="group">
                <div className="relative aspect-[2/3] overflow-hidden rounded bg-[#eee]">
                  {movie.artwork.poster && (
                    <img src={movie.artwork.poster} alt="" className="h-full w-full object-cover" />
                  )}
                  <div className="absolute inset-0 grid place-items-center bg-black/50 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                    <Link
                      to={'/booking?movie=' + encodeURIComponent(movie.slug)}
                      onClick={onNavigate}
                      className="flex items-center gap-1 rounded bg-brand px-4 py-2 text-sm text-white hover:bg-[#e06b00]"
                    >
                      <span aria-hidden="true">🎟</span> Mua vé
                      <span className="sr-only"> {movie.title}</span>
                    </Link>
                  </div>
                  {movie.score !== undefined && movie.score > 0 && (
                    <span className="absolute bottom-9 right-1.5 rounded bg-black/60 px-1.5 py-0.5 text-xs font-semibold text-white">
                      <span className="text-[#f8b500]">★</span> {movie.score.toFixed(1)}
                    </span>
                  )}
                  {movie.age && (
                    <span className="absolute bottom-1.5 right-1.5">
                      <AgeBadge age={movie.age} />
                    </span>
                  )}
                </div>
                <Link
                  to={'/movies/' + movie.slug}
                  onClick={onNavigate}
                  className="mt-2 line-clamp-2 block text-sm text-[#333] hover:text-brand"
                >
                  {movie.title}
                </Link>
              </div>
            ) : (
              <div aria-hidden="true" className="aspect-[2/3] animate-pulse rounded bg-[#eee]" />
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
