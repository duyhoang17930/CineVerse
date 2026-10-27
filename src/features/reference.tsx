import { createElement, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import fixtures from '../data/reference-ui.json'
import { Button, Icon, Link, MovieCard } from '../components'
import { movies } from '../data'

export type DocumentNode = string | { tag: string; src?: string; alt?: string; children?: DocumentNode[] }
export type ReferenceCard = { title: string; image: string | null; path: string; text: string; likes: number }
type ReferencePage = { sections: Record<string, DocumentNode[]>; media: { alt: string; src: string }[]; documents: DocumentNode[][]; cards: ReferenceCard[]; products: { slug: string; title: string; image: string | null; price: number }[]; faq: { question: string; body: DocumentNode[] }[]; description: string; benefits: string[]; venues: { name: string; address: string }[] }
export const reference = (index: number): ReferencePage => (fixtures as unknown as Record<string, ReferencePage>)[String(index)]

export function ReferenceDocument({ nodes }: { nodes: DocumentNode[] }) {
  const render = (node: DocumentNode, key: number): ReactNode => {
    if (typeof node === 'string') return node
    if (node.tag === 'img') return <img key={key} src={node.src} alt={node.alt || ''} loading="lazy" className="mx-auto my-5 max-h-[650px] max-w-full object-contain"/>
    const allowed = ['p','strong','b','em','i','u','ul','ol','li','h2','h3','h4','table','thead','tbody','tr','th','td','br','blockquote']
    return createElement(allowed.includes(node.tag) ? node.tag : 'span', { key }, node.children?.map(render))
  }
  return <div className="reference-document">{nodes.map(render)}</div>
}

export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current!
    const previous = document.activeElement as HTMLElement | null
    dialog.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { dialog.close(); document.body.style.overflow = overflow; previous?.focus() }
  }, [])
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === ref.current) onClose() }} className={'ui-dialog ' + (wide ? 'max-w-4xl' : 'max-w-lg')}><div className="p-5 sm:p-7"><div className="mb-5 flex items-center justify-between gap-5"><h2 id={titleId} className="text-xl font-bold">{title}</h2><button onClick={onClose} aria-label="Đóng hộp thoại" className="rounded-full p-2 hover:bg-gray-100"><Icon name="close"/></button></div>{children}</div></dialog>
}

export function Gallery({ images, title, numbered = false }: { images: { src: string; alt: string }[]; title: string; numbered?: boolean }) {
  const [active, setActive] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const index = Math.min(active, Math.max(0, images.length - 1))
  const move = (delta: number) => setActive((index + delta + images.length) % images.length)
  if (!images.length) return null
  const picture = <img src={images[index].src} alt={images[index].alt || title} className="max-h-[600px] w-full object-contain"/>
  return <section aria-label={title} className="my-6"><div className="relative overflow-hidden rounded-lg bg-gray-50"><button className="block w-full" aria-label="Phóng to hình ảnh" onClick={() => setExpanded(true)}>{picture}</button>{images.length > 1 && <><button aria-label="Ảnh trước" onClick={() => move(-1)} className="gallery-arrow left-3"><Icon name="arrow-left"/></button><button aria-label="Ảnh tiếp theo" onClick={() => move(1)} className="gallery-arrow right-3"><Icon name="arrow"/></button></>}</div><div className="mt-3 flex justify-center gap-2 overflow-x-auto py-2">{images.map((img, i) => <button key={img.src + i} onClick={() => setActive(i)} aria-label={'Ảnh ' + (i + 1)} aria-pressed={i === index} className={'shrink-0 overflow-hidden rounded border-2 ' + (i === index ? 'border-brand' : 'border-transparent')}>{numbered ? <span className={'grid size-8 place-items-center text-xs ' + (i === index ? 'bg-brand text-white' : 'bg-gray-100')}>{i + 1}</span> : <img src={img.src} alt="" className="h-14 w-20 object-cover"/>}</button>)}</div>{expanded && <Dialog title={title + ' · ' + (index + 1) + '/' + images.length} onClose={() => setExpanded(false)} wide>{picture}<div className="mt-4 flex justify-between"><Button variant="outline" onClick={() => move(-1)}>Ảnh trước</Button><Button onClick={() => move(1)}>Ảnh tiếp theo</Button></div></Dialog>}</section>
}

export function MovieSidebar() {
  const [movie, setMovie] = useState('')
  return <aside className="space-y-6"><section className="border border-line"><h2 className="bg-[#034ea2] px-4 py-3 text-lg text-white">Mua vé nhanh</h2><div className="space-y-3 p-4"><select aria-label="Chọn phim mua nhanh" className="ui-input" value={movie} onChange={(e) => setMovie(e.target.value)}><option value="">Chọn phim</option>{movies.filter(m => m.status === 'now-showing').map(m => <option key={m.slug} value={m.slug}>{m.title}</option>)}</select><Link to={'/booking' + (movie ? '?movie=' + movie : '')} className="block rounded bg-brand p-3 text-center text-sm text-white">Mua vé</Link></div></section><h2 className="section-title">Phim đang chiếu</h2><div className="space-y-6">{movies.slice(0,3).map(movie => <MovieCard key={movie.slug} movie={movie}/>)}</div></aside>
}

export function ContentLayout({ children }: { children: ReactNode }) { return <div className="container-page grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_280px]"><div className="min-w-0">{children}</div><MovieSidebar/></div> }

export function Pagination({ page, total, onChange }: { page: number; total: number; onChange: (page: number) => void }) {
  if (total < 2) return null
  return <nav aria-label="Phân trang" className="my-8 flex justify-center gap-2">{Array.from({ length: total }, (_, i) => i + 1).map(n => <button key={n} onClick={() => onChange(n)} aria-current={page === n ? 'page' : undefined} className={'size-10 rounded border text-sm ' + (page === n ? 'border-brand bg-brand text-white' : 'border-line bg-white')}>{n}</button>)}</nav>
}
