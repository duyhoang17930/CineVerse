import { useState } from 'react'
import { Link } from '../components'
import { ContentLayout, Pagination, reference } from './reference'

export function ReferenceList({ index, title }: { index: number; title: string }) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState('source')
  let cards = reference(index).cards.filter((card) =>
    card.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  )
  if (sort === 'name') cards = [...cards].sort((a, b) => a.title.localeCompare(b.title, 'vi'))
  return (
    <ContentLayout>
      <h1 className="section-title">{title}</h1>
      <div className="my-6 flex flex-wrap gap-3">
        <input
          aria-label="Tìm trong danh sách"
          placeholder="Tìm kiếm…"
          className="ui-input flex-1"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setPage(1)
          }}
        />
        <select
          aria-label="Sắp xếp"
          className="ui-input !w-auto"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value)
            setPage(1)
          }}
        >
          <option value="source">Mới nhất</option>
          <option value="name">Tên A–Z</option>
        </select>
      </div>
      <div className="space-y-7">
        {cards.slice((page - 1) * 10, page * 10).map((card) => (
          <article key={card.path} className="flex gap-5 border-b border-line pb-6">
            <Link to={card.path} className="w-1/3 shrink-0">
              {card.image && (
                <img
                  src={card.image}
                  alt={card.title}
                  className="max-h-56 w-full rounded object-cover"
                />
              )}
            </Link>
            <div>
              <Link to={card.path} className="text-lg font-bold hover:text-brand">
                {card.title}
              </Link>
              <p className="my-3 text-xs text-muted">♥ {card.likes.toLocaleString('vi-VN')}</p>
              <p className="line-clamp-4 text-sm leading-7 text-muted">
                {card.text.replace(card.title, '').replace(/^\s*Thích\s*[\d.,]*/, '')}
              </p>
            </div>
          </article>
        ))}
      </div>
      {!cards.length && <p className="py-12">Không có kết quả phù hợp.</p>}
      <Pagination page={page} total={Math.ceil(cards.length / 10)} onChange={setPage} />
    </ContentLayout>
  )
}
export function EditorialListPage({ kind }: { kind: 'reviews' | 'blog' | 'monthly' }) {
  return (
    <ReferenceList
      key={kind}
      index={kind === 'reviews' ? 0 : kind === 'blog' ? 40 : 33}
      title={
        kind === 'reviews' ? 'Bình luận phim' : kind === 'blog' ? 'Blog điện ảnh' : 'Phim hay tháng'
      }
    />
  )
}
export function PeopleDirectoryPage({ kind }: { kind: 'actors' | 'directors' }) {
  return (
    <ReferenceList
      key={kind}
      index={kind === 'actors' ? 3 : 4}
      title={kind === 'actors' ? 'Diễn viên' : 'Đạo diễn'}
    />
  )
}
