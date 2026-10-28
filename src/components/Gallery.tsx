import { useState } from 'react'
import { Dialog } from './Dialog'
import { Button, Icon } from '../components'

export function Gallery({
  images,
  title,
  numbered = false,
  initialIndex = 0,
}: {
  images: { src: string; alt: string }[]
  title: string
  numbered?: boolean
  initialIndex?: number
}) {
  const [active, setActive] = useState(initialIndex)
  const [expanded, setExpanded] = useState(false)
  const index = Math.min(active, Math.max(0, images.length - 1))
  const move = (delta: number) => setActive((index + delta + images.length) % images.length)
  if (!images.length) return null
  const picture = images[index].src ? (
    <img
      src={images[index].src}
      alt={images[index].alt || title}
      className="max-h-[600px] w-full object-contain"
    />
  ) : (
    <div className="grid min-h-72 place-items-center bg-gray-100 p-8 text-center text-muted">
      {images[index].alt}
      <br />
      Ảnh đang cập nhật
    </div>
  )
  return (
    <section aria-label={title} className="relative my-6">
      <div className="relative overflow-hidden rounded-lg bg-gray-50">
        <button
          className="block w-full"
          aria-label="Phóng to hình ảnh"
          onClick={() => setExpanded(true)}
        >
          {picture}
        </button>
        {images.length > 1 && (
          <>
            <button
              aria-label="Ảnh trước"
              onClick={() => move(-1)}
              className="gallery-arrow left-3"
            >
              <Icon name="arrow-left" />
            </button>
            <button
              aria-label="Ảnh tiếp theo"
              onClick={() => move(1)}
              className="gallery-arrow right-3"
            >
              <Icon name="arrow" />
            </button>
          </>
        )}
      </div>
      <div
        className={
          numbered
            ? 'absolute bottom-3 left-0 right-0 flex justify-center gap-0.5'
            : 'mt-3 flex justify-center gap-2 overflow-x-auto py-2'
        }
      >
        {images.map((img, i) => (
          <button
            key={img.src + i}
            onClick={() => setActive(i)}
            aria-label={'Ảnh ' + (i + 1)}
            aria-pressed={i === index}
            className={
              (numbered
                ? 'grid size-5 shrink-0 place-items-center rounded-full '
                : 'shrink-0 overflow-hidden rounded border-2 ') +
              (numbered ? '' : i === index ? 'border-brand' : 'border-transparent')
            }
          >
            {numbered ? (
              <span
                className={
                  'block size-2 rounded-full border border-white ' +
                  (i === index ? 'bg-white' : 'bg-transparent')
                }
              />
            ) : (
              <img src={img.src} alt="" className="h-14 w-20 object-cover" />
            )}
          </button>
        ))}
      </div>
      {expanded && (
        <Dialog
          title={title + ' · ' + (index + 1) + '/' + images.length}
          onClose={() => setExpanded(false)}
          wide
        >
          {picture}
          <div className="mt-4 flex justify-between">
            <Button variant="outline" onClick={() => move(-1)}>
              Ảnh trước
            </Button>
            <Button onClick={() => move(1)}>Ảnh tiếp theo</Button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
