import { useState } from 'react'

export function HeroCarousel({
  images,
  label = 'Phim và sự kiện nổi bật',
}: {
  images: readonly { src: string; alt: string }[]
  label?: string
}) {
  const [active, setActive] = useState(0)
  if (!images.length) return null
  const move = (delta: number) => setActive((active + delta + images.length) % images.length)
  return (
    <section className="hero-carousel" aria-label={label}>
      <div className="hero-track">
        {[-1, 0, 1].map((offset) => {
          const i = (active + offset + images.length) % images.length
          return (
            <img
              key={offset}
              className={offset ? 'hero-neighbour' : 'hero-current'}
              src={images[i].src}
              alt={offset ? '' : images[i].alt}
            />
          )
        })}
      </div>
      <button className="gallery-arrow left-3" aria-label="Banner trước" onClick={() => move(-1)}>
        ‹
      </button>
      <button
        className="gallery-arrow right-3"
        aria-label="Banner tiếp theo"
        onClick={() => move(1)}
      >
        ›
      </button>
      <div className="absolute bottom-8 left-1/2 flex -translate-x-1/2 gap-2">
        {images.map((image, i) => (
          <button
            key={image.src}
            aria-label={'Banner ' + (i + 1)}
            aria-pressed={i === active}
            onClick={() => setActive(i)}
            className={
              'size-2 rounded-full border border-white ' +
              (i === active ? 'bg-white' : 'bg-transparent')
            }
          />
        ))}
      </div>
    </section>
  )
}
