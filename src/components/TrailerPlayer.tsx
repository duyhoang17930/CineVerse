import { youtubeWatchUrl } from '../utils/media'

/**
 * Embedded trailer plus a direct YouTube link. Some owners disable playback on other websites;
 * the embed then shows an error we cannot detect from this page, so the link is always offered.
 */
export function TrailerPlayer({ src, title }: { src: string; title: string }) {
  const watchUrl = youtubeWatchUrl(src)
  return (
    <>
      <iframe
        title={`Trailer ${title}`}
        src={src}
        className="aspect-video w-full rounded"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
      {watchUrl && (
        <p className="mt-3 text-right text-sm text-muted">
          Không xem được trailer?{' '}
          <a href={watchUrl} target="_blank" rel="noopener noreferrer" className="text-brand underline">
            Xem trên YouTube
            <span className="sr-only"> (mở thẻ mới)</span>
          </a>
        </p>
      )}
    </>
  )
}
