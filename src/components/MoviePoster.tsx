import { useState } from 'react'
import type { MovieSummary } from '../domain/catalog'
import { Link } from '../components'
import { Dialog } from './Dialog'
import { AgeBadge, RatingBadge } from './CinemaControls'
import { youtubeEmbedUrl } from '../utils/media'

export function MoviePoster({ movie }: { movie: MovieSummary }) {
  const [trailerOpen, setTrailerOpen] = useState(false)
  const trailerUrl = youtubeEmbedUrl(movie.trailerUrl)
  const imageSource = movie.sourceMedia?.find((media) => media.kind === 'poster' && media.sourcePageUrl)

  return (
    <article className="movie-poster">
      <div className="group relative aspect-[2/3] overflow-hidden rounded bg-gray-100">
        {movie.artwork.poster ? (
          <img
            src={movie.artwork.poster}
            alt={movie.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="grid h-full place-items-center text-muted">Ảnh đang cập nhật</div>
        )}
        {imageSource && (
          <a
            href={imageSource.sourcePageUrl ?? undefined}
            target="_blank"
            rel="noreferrer"
            className="absolute left-2 top-2 rounded bg-black/65 px-2 py-1 text-[10px] text-white"
          >
            Nguồn: Galaxy Cinema
          </a>
        )}
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/60 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
          <Link
            to={'/booking?movie=' + movie.slug}
            className="w-32 rounded bg-brand px-5 py-3 text-center text-sm text-white"
          >
            ♧ Mua vé
          </Link>
          <button
            type="button"
            onClick={() => setTrailerOpen(true)}
            className="w-32 rounded border border-white px-5 py-3 text-sm text-white"
          >
            ▷ Trailer
          </button>
        </div>
        <div className="pointer-events-none absolute bottom-4 right-0 flex flex-col items-end gap-2">
          <RatingBadge score={movie.score} />
          <div className="pr-2">
            <AgeBadge age={movie.age} />
          </div>
        </div>
      </div>
      <Link to={'/movies/' + movie.slug} className="mt-3 block font-semibold leading-6">
        {movie.title}
      </Link>
      {trailerOpen && (
        <Dialog title={`Trailer · ${movie.title}`} onClose={() => setTrailerOpen(false)} wide>
          {trailerUrl ? (
            <iframe
              title={`Trailer ${movie.title}`}
              src={trailerUrl}
              className="aspect-video w-full rounded"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          ) : (
            <p>Trailer chưa có trong dữ liệu được cung cấp.</p>
          )}
        </Dialog>
      )}
    </article>
  )
}
