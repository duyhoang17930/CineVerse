import type { ReactNode } from 'react'
import { Link } from '../components'
import { nowShowing, bookingCatalog } from '../fixtures/movies'
import { QuickBooking } from './QuickBooking'
import { AgeBadge, RatingBadge } from './CinemaControls'

export function MovieSidebar({ booking = true }: { booking?: boolean }) {
  return (
    <aside className="space-y-8">
      {booking && <QuickBooking sidebar />}
      <h2 className="section-title">Phim đang chiếu</h2>
      {[
        ...nowShowing.slice(0, 2),
        {
          ...bookingCatalog[2],
          score: 9,
          age: 'T13' as const,
          artwork: {
            ...bookingCatalog[2].artwork,
            landscape:
              '/assets/reference/bts-world-tour-arirang-in-sao-paulo-live-viewing-493b0034.webp',
          },
        },
      ].map((m) => (
        <Link key={m.slug} to={'/movies/' + m.slug} className="block">
          <div className="relative aspect-[3/2] overflow-hidden rounded bg-gray-100">
            {m.artwork.landscape ? (
              <img src={m.artwork.landscape} alt={m.title} className="h-full w-full object-cover" />
            ) : (
              <span className="grid h-full place-items-center text-muted">Ảnh đang cập nhật</span>
            )}
            <div className="absolute bottom-3 right-3">
              <RatingBadge score={m.score} />
              <AgeBadge age={m.age} />
            </div>
          </div>
          <h3 className="mt-3 font-semibold">{m.title}</h3>
        </Link>
      ))}
      <Link className="block text-right text-brand" to="/movies/now-showing">
        Xem thêm →
      </Link>
    </aside>
  )
}
export function EditorialLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container-page grid gap-8 py-8 lg:grid-cols-[minmax(0,2.1fr)_minmax(300px,1fr)]">
      <div className="min-w-0">{children}</div>
      <MovieSidebar />
    </div>
  )
}
