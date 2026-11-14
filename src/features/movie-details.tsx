import { useState } from 'react'
import { Link } from '../components'
import { Dialog } from '../components/Dialog'
import { AgeBadge } from '../components/CinemaControls'
import { CinemaSchedule } from '../components/CinemaSchedule'
import { QuickBooking } from '../components/QuickBooking'
import { publicApi } from '../api/public-api'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'
import { youtubeEmbedUrl } from '../utils/media'

export function MovieDetailPage({ slug }: { slug: string }) {
  const [trailerOpen, setTrailerOpen] = useState(false)
  const resource = useApiResource('movie-detail:' + slug, () => publicApi.catalog.getMovie(slug).then(({ data }) => data))
  const movie = resource.data
  if (resource.status !== 'ready' || !movie) return <main className="container-page min-h-[50vh] py-12"><ApiResourceMessage state={resource} /></main>
  const landscape = movie.artwork.landscape ?? movie.artwork.hero ?? movie.artwork.poster
  const directors = movie.credits.filter((credit) => credit.role === 'director')
  const cast = movie.credits.filter((credit) => credit.role === 'cast')
  const producers = movie.credits.filter((credit) => credit.role === 'producer')
  const trailerUrl = youtubeEmbedUrl(movie.trailerUrl)
  const imageSource = movie.sourceMedia?.find((media) => media.kind === 'poster' || media.kind === 'landscape')
  const stills = (movie.sourceMedia ?? []).filter((media) => media.kind === 'still').sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  return (
    <div className="container-page grid gap-12 pb-12 pt-6 lg:grid-cols-[minmax(0,2.1fr)_minmax(300px,1fr)]">
      <div className="min-w-0">
        {landscape && <div className="relative flex h-[300px] items-center justify-center overflow-hidden bg-black md:h-[500px]"><img src={landscape} alt={movie.title} className="h-full max-w-full object-cover" /></div>}
        <div className="mt-8 flex flex-col gap-5 sm:flex-row">
          {movie.artwork.poster && <img className="relative -mt-9 h-[400px] w-48 shrink-0 self-start rounded border-2 border-white object-cover shadow-xl sm:w-[280px]" src={movie.artwork.poster} alt={movie.title} />}
          <div className="space-y-4 pt-5 text-sm">
            <h1 className="flex flex-wrap items-center gap-4 text-3xl font-semibold">{movie.title}<AgeBadge age={movie.age} /></h1>
            {(movie.durationMinutes || movie.releaseDate) && <p>{movie.durationMinutes ? `${movie.durationMinutes} phút` : ''}{movie.durationMinutes && movie.releaseDate ? ' · ' : ''}{movie.releaseDate ? displayReleaseDate(movie.releaseDate) : ''}</p>}
            {/* A 0.0 score means "no votes yet", not a rating; show nothing rather than a bad-looking zero. */}
            {movie.score !== undefined && movie.score > 0 && <p className="text-xl text-brand">★ {movie.score.toFixed(1)}</p>}
            {trailerUrl && <button type="button" onClick={() => setTrailerOpen(true)} className="rounded bg-brand px-5 py-3 font-semibold text-white">Xem trailer</button>}
            {!!movie.genres.length && <p><span className="text-muted">Thể loại:</span>　{movie.genres.map((genre) => genre.name).join(', ')}</p>}
            {!!directors.length && <p><span className="text-muted">Đạo diễn:</span>　{directors.map((credit, index) => <span key={String(credit.id ?? credit.displayName)}>{index > 0 ? ', ' : ''}<Link className="text-brand" to={'/people/directors/' + personSlug(String(credit.displayName))}>{String(credit.displayName)}</Link></span>)}</p>}
            {!!producers.length && <p><span className="text-muted">Nhà sản xuất:</span>　{producers.map((credit) => String(credit.displayName)).join(', ')}</p>}
            {!!cast.length && <p><span className="text-muted">Diễn viên:</span>　{cast.map((credit, index) => <span key={String(credit.id ?? credit.displayName)}>{index > 0 ? ', ' : ''}<Link className="text-brand" to={'/people/actors/' + personSlug(String(credit.displayName))}>{String(credit.displayName)}</Link></span>)}</p>}
          </div>
        </div>
        {imageSource?.sourcePageUrl && <p className="mt-3 text-xs text-muted">Ảnh phim: <a href={imageSource.sourcePageUrl} target="_blank" rel="noreferrer" className="underline">Galaxy Cinema</a></p>}
        <section className="mt-10 space-y-5 text-sm leading-7"><h2 className="section-title">Nội dung phim</h2>{movie.synopsis ? <p className="whitespace-pre-line">{movie.synopsis}</p> : <p className="text-muted">Nội dung đang được cập nhật.</p>}</section>
        {stills.length > 0 && <section className="mt-10"><h2 className="section-title">Hình ảnh phim</h2><div className="mt-5 flex snap-x gap-3 overflow-x-auto pb-2">{stills.map((still, index) => <a key={still.url} href={still.url} target="_blank" rel="noreferrer" className="shrink-0 snap-start"><img src={still.url} alt={`${movie.title} - ảnh ${index + 1}`} loading="lazy" className="h-40 w-auto max-w-[280px] rounded object-cover md:h-48" /></a>)}</div></section>}
        <CinemaSchedule movie={movie.slug} />
      </div>
      <aside className="space-y-8 pt-8"><QuickBooking sidebar /><section><h2 className="section-title">Phim đang chiếu</h2><p className="mt-3 text-sm text-muted">Lịch chiếu và giá vé được cung cấp trực tiếp từ hệ thống.</p><Link to="/movies/now-showing" className="mt-3 inline-block text-brand">Xem phim đang chiếu</Link></section></aside>
      {trailerOpen && trailerUrl && <Dialog title={`Trailer · ${movie.title}`} onClose={() => setTrailerOpen(false)} wide><iframe title={`Trailer ${movie.title}`} src={trailerUrl} className="aspect-video w-full rounded" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></Dialog>}
    </div>
  )
}

function displayReleaseDate(value: string): string {
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('vi-VN').format(date)
}

function personSlug(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
