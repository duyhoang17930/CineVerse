export { Dialog } from '../components/Dialog'
import fixtures from '../data/reference-ui.json'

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

export { Gallery } from '../components/Gallery'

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
