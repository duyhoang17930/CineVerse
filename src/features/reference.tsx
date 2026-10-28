import { Dialog } from '../components/Dialog'
export { Dialog } from '../components/Dialog'
import { useState } from 'react'
import fixtures from '../data/reference-ui.json'
import { Button, Icon } from '../components'

import type { ContentBlock } from '../components/EditorialContent'
export { EditorialContent } from '../components/EditorialContent'
export type ReferenceCard = {
  title: string
  image: string | null
  path: string
  text: string
  likes: number
}
type ReferencePage = {
  sections: Record<string, ContentBlock[]>
  media: { alt: string; src: string }[]
  documents: ContentBlock[][]
  cards: ReferenceCard[]
  products: { slug: string; title: string; image: string | null; price: number }[]
  faq: { question: string; body: ContentBlock[] }[]
  description: string
  benefits: string[]
  venues: { name: string; address: string }[]
}
export const reference = (index: number): ReferencePage =>
  (fixtures as unknown as Record<string, ReferencePage>)[String(index)]

export function Gallery({
  images,
  title,
  numbered = false,
}: {
  images: { src: string; alt: string }[]
  title: string
  numbered?: boolean
}) {
  const [active, setActive] = useState(0)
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
    <section aria-label={title} className="my-6">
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
      <div className="mt-3 flex justify-center gap-2 overflow-x-auto py-2">
        {images.map((img, i) => (
          <button
            key={img.src + i}
            onClick={() => setActive(i)}
            aria-label={'Ảnh ' + (i + 1)}
            aria-pressed={i === index}
            className={
              'shrink-0 overflow-hidden rounded border-2 ' +
              (i === index ? 'border-brand' : 'border-transparent')
            }
          >
            {numbered ? (
              <span
                className={
                  'grid size-8 place-items-center text-xs ' +
                  (i === index ? 'bg-brand text-white' : 'bg-gray-100')
                }
              >
                {i + 1}
              </span>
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

export { MovieSidebar, EditorialLayout as ContentLayout } from '../components/EditorialLayout'

export function Pagination({
  page,
  total,
  onChange,
}: {
  page: number
  total: number
  onChange: (page: number) => void
}) {
  if (total < 2) return null
  return (
    <nav aria-label="Phân trang" className="my-8 flex justify-center gap-2">
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          onClick={() => onChange(n)}
          aria-current={page === n ? 'page' : undefined}
          className={
            'size-10 rounded border text-sm ' +
            (page === n ? 'border-brand bg-brand text-white' : 'border-line bg-white')
          }
        >
          {n}
        </button>
      ))}
    </nav>
  )
}
