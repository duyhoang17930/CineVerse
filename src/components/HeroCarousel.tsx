import { useEffect, useState } from 'react'
import { Link } from '../components'

export interface HeroSlide {
  src: string
  alt: string
  /** Page the banner opens (promotion, movie…). Without it the slide is a plain image. */
  href?: string
}

const AUTOPLAY_MS = 6000

export function HeroCarousel({
  images,
  label = 'Phim và sự kiện nổi bật',
  autoplay = false,
}: {
  images: readonly HeroSlide[]
  label?: string
  /** Advance every 6 s; pauses on hover/focus and when the user prefers reduced motion. */
  autoplay?: boolean
}) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = images.length
  const move = (delta: number) => setActive((current) => (current + delta + count) % count)

  useEffect(() => {
    if (!autoplay || paused || count < 2) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => move(1), AUTOPLAY_MS)
    return () => window.clearInterval(timer)
  }, [autoplay, paused, count])

  if (!count) return null
  const current = images[active % count]!
  return (
    <section
      className="hero-carousel"
      aria-label={label}
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="hero-track">
        {[-1, 0, 1].map((offset) => {
          const slide = images[(active + offset + count) % count]!
          if (offset) {
            // Side banners behave like CineVerse's: clicking one brings it to the centre.
            return (
              <button
                key={offset}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                className="hero-slide"
                onClick={() => move(offset)}
              >
                <img className="hero-neighbour" src={slide.src} alt="" />
              </button>
            )
          }
          const image = <img className="hero-current" src={slide.src} alt={slide.alt} />
          return slide.href ? (
            <Link key={offset} to={slide.href} className="hero-slide" aria-label={slide.alt}>
              {image}
            </Link>
          ) : (
            <div key={offset} className="hero-slide">
              {image}
            </div>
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
            key={image.src + i}
            aria-label={'Banner ' + (i + 1) + ': ' + image.alt}
            aria-pressed={i === active % count}
            onClick={() => setActive(i)}
            className={
              'size-2 rounded-full border border-white ' +
              (i === active % count ? 'bg-white' : 'bg-transparent')
            }
          />
        ))}
      </div>
      <p className="sr-only" aria-live="polite">
        {current.alt}
      </p>
    </section>
  )
}
