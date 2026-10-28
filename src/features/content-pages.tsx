import { useState } from 'react'
import { Breadcrumbs, Button, EmptyState, Icon, Link } from '../components'
import { assetFor } from '../data'
import { ContentLayout, reference, EditorialContent } from './reference'

export function MembershipPage({ tab }: { tab: string }) {
  const [section, setSection] = useState('policy')
  const tabs = [
    { slug: 'rules', title: 'Thể lệ', id: 11 },
    { slug: 'benefits', title: 'Quyền lợi', id: 12 },
    { slug: 'guide', title: 'Hướng dẫn', id: 13 },
  ]
  const active = tabs.find((item) => item.slug === tab) || tabs[0]
  const mascot = reference(11).media.find((item) => item.alt === 'Camera')
  return (
    <div className="bg-[#f8f8f8]">
      <div className="container-page grid gap-8 py-10 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="h-fit rounded bg-white p-6 shadow-lg">
          <img
            src={mascot?.src || assetFor('Logo Gift')}
            alt="Thành viên CineVerse"
            className="mx-auto h-28 object-contain"
          />
          <h1 className="my-5 text-center text-xl font-bold">
            Đăng ký thành viên G-star
            <br />
            Nhận ngay ưu đãi!
          </h1>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            {[
              ['star', 'Tích điểm'],
              ['gift', 'Đổi quà'],
              ['ticket', 'Ưu đãi đặc biệt'],
            ].map(([icon, label]) => (
              <div key={label}>
                <Icon
                  name={icon as 'star' | 'gift' | 'ticket'}
                  className="mx-auto mb-2 text-brand"
                  size={25}
                />
                {label}
              </div>
            ))}
          </div>
          <div className="my-6 flex justify-center gap-3">
            <Button onClick={() => window.dispatchEvent(new Event('cine-register'))}>
              Đăng ký
            </Button>
            <Button variant="outline" onClick={() => window.dispatchEvent(new Event('cine-login'))}>
              Đăng nhập
            </Button>
          </div>
          <a className="block border-t border-line py-4 text-sm" href="tel:19002224">
            HOTLINE hỗ trợ: <span className="text-[#034ea2]">19002224 (9:00–22:00)</span>
          </a>
          <a href="mailto:hotro@cineverse.vn" className="block border-t border-line py-4 text-sm">
            Email: hotro@cineverse.vn
          </a>
          <Link to="/support" className="block border-t border-line pt-4 text-sm">
            Câu hỏi thường gặp →
          </Link>
        </aside>
        <section className="min-w-0">
          <div className="mb-4 grid grid-cols-2 border-b border-gray-300">
            {[
              ['notice', 'Thông báo'],
              ['policy', 'Chính sách'],
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() => setSection(value)}
                className={
                  'border-b-2 py-3 text-center font-bold ' +
                  (value === section
                    ? 'border-[#034ea2] text-[#034ea2]'
                    : 'border-transparent text-muted')
                }
              >
                {label}
              </button>
            ))}
          </div>
          {section === 'notice' ? (
            <div className="rounded bg-white p-6">
              <EmptyState
                title="Bạn chưa có thông báo mới"
                detail="Đăng nhập để xem thông báo và quà tặng dành riêng cho bạn."
                action={
                  <Button onClick={() => window.dispatchEvent(new Event('cine-login'))}>
                    Đăng nhập
                  </Button>
                }
              />
            </div>
          ) : (
            <article className="rounded bg-white p-5 sm:p-7">
              <nav aria-label="Chính sách thành viên" className="mb-6 flex justify-end gap-2">
                {tabs.map((item) => (
                  <Link
                    key={item.slug}
                    to={'/membership/' + item.slug}
                    className={
                      'rounded-full px-4 py-2 text-sm font-bold ' +
                      (item.slug === active.slug ? 'bg-[#034ea2] text-white' : 'text-muted')
                    }
                  >
                    {item.title}
                  </Link>
                ))}
              </nav>
              <EditorialContent blocks={reference(active.id).documents[0] || []} />
            </article>
          )}
        </section>
      </div>
    </div>
  )
}

export function StaticPage({ kind }: { kind: 'about' | 'terms' | 'operation' | 'privacy' }) {
  const item = {
    about: { id: 43, title: 'Về chúng tôi' },
    terms: { id: 39, title: 'Thoả thuận sử dụng' },
    operation: { id: 36, title: 'Quy chế hoạt động' },
    privacy: { id: 1, title: 'Chính sách bảo mật' },
  }[kind]
  const doc = reference(item.id).documents[0] || []
  const headings = doc
    .filter((n) => n.kind === 'heading')
    .map((n) => (n.kind === 'heading' ? n.text : ''))
  return (
    <ContentLayout>
      <Breadcrumbs items={[item.title]} />
      <h1 className="section-title mb-6">{item.title}</h1>
      {headings.length > 0 && (
        <details className="mb-6 rounded border border-line bg-gray-50 p-4">
          <summary className="cursor-pointer text-sm font-bold">Nội dung</summary>
          <ol className="mt-3 space-y-2 text-sm">
            {headings.map((heading, i) => (
              <li key={i}>
                <button
                  className="text-left text-[#034ea2] hover:underline"
                  onClick={() =>
                    document
                      .querySelectorAll('.editorial-content h2, .editorial-content h3')
                      [i]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                >
                  {heading}
                </button>
              </li>
            ))}
          </ol>
        </details>
      )}
      <EditorialContent blocks={doc} />
    </ContentLayout>
  )
}

export function SupportPage() {
  const [open, setOpen] = useState(-1)
  const [query, setQuery] = useState('')
  const questions = reference(20).faq
  return (
    <ContentLayout>
      <Breadcrumbs items={['Giải đáp']} />
      <h1 className="section-title">Hỗ trợ</h1>
      <nav className="my-6 flex gap-6 border-b border-line pb-3 text-sm">
        <Link to="/careers">Tuyển dụng</Link>
        <Link to="/feedback">Góp ý</Link>
        <span className="font-bold text-[#034ea2]">Giải đáp</span>
      </nav>
      <input
        aria-label="Tìm câu hỏi"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Tìm câu hỏi thường gặp..."
        className="ui-input mb-6"
      />
      <div className="space-y-4">
        {questions.map(
          (q, i) =>
            q.question.toLocaleLowerCase().includes(query.toLocaleLowerCase()) && (
              <section key={i} className="rounded border border-[#ececec] bg-[#fafafa]">
                <button
                  className="flex w-full items-center justify-between gap-4 p-4 text-left text-sm font-bold"
                  aria-expanded={open === i}
                  onClick={() => setOpen(open === i ? -1 : i)}
                >
                  {q.question}
                  <Icon name={open === i ? 'minus' : 'plus'} />
                </button>
                {open === i && (
                  <div className="border-t border-line p-5">
                    <EditorialContent blocks={q.body} />
                  </div>
                )}
              </section>
            ),
        )}
      </div>
      {!questions.some((q) => q.question.toLowerCase().includes(query.toLowerCase())) && (
        <EmptyState
          title="Không tìm thấy câu hỏi"
          detail="Thử từ khóa khác hoặc gửi góp ý để được hỗ trợ."
        />
      )}
    </ContentLayout>
  )
}

export { ArticleDetailPage } from './article-page'
export { PersonDetailPage } from './people-page'
