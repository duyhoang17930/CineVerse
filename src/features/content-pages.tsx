import { useState } from 'react'
import {
  ArticleCard,
  Breadcrumbs,
  Button,
  EmptyState,
  Icon,
  Link,
  Pill,
  PosterImage,
  SectionHeading,
  useToast,
} from '../components'
import { articles, assetFor, people, routeSlug } from '../data'
import { ContentLayout, Gallery, reference, EditorialContent } from './reference'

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

export function ArticleDetailPage({ slug }: { slug: string }) {
  const [liked, setLiked] = useState(false)
  const toast = useToast()
  const article = articles.find((item) => item.slug === slug)
  const captured = (
    { 'an-mang-karaoke-review': 45, 'shang-chi-chau-a': 38, 'phim-hay-thang-10': 34 } as Record<
      string,
      number
    >
  )[slug]
  const card = [0, 33, 40]
    .flatMap((id) => reference(id).cards)
    .find((item) => item.path.replace(/\/$/, '').endsWith('/' + slug))
  const title = article?.title || card?.title
  if (!title)
    return (
      <ContentLayout>
        <EmptyState
          title="Bài viết chưa có nội dung"
          detail="Quay lại danh sách để chọn một bài viết."
          action={<Link to="/blog">Blog điện ảnh</Link>}
        />
      </ContentLayout>
    )
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      toast('Đã sao chép liên kết.')
    } catch {
      toast('Bạn có thể sao chép liên kết từ thanh địa chỉ.')
    }
  }
  return (
    <ContentLayout>
      <Breadcrumbs items={['Góc điện ảnh', title]} />
      <article>
        <h1 className="text-2xl font-bold leading-snug sm:text-3xl">{title}</h1>
        <div className="my-5 flex items-center gap-5 text-xs text-muted">
          <button
            onClick={() => setLiked(!liked)}
            aria-pressed={liked}
            className={
              'flex items-center gap-1 rounded px-2 py-1 ' +
              (liked ? 'bg-blue-50 text-[#034ea2]' : 'bg-gray-100')
            }
          >
            <Icon name="heart" size={14} />
            {liked ? 'Đã thích' : 'Thích'}
          </button>
          <span>{article?.views || card?.likes || 0} lượt xem</span>
          <button onClick={share} className="flex items-center gap-1">
            <Icon name="share" size={14} />
            Chia sẻ
          </button>
        </div>
        {captured !== undefined ? (
          <EditorialContent blocks={reference(captured).documents[0] || []} />
        ) : (
          <>
            <PosterImage
              src={article?.image || card?.image || undefined}
              alt={title}
              className="mb-6 w-full rounded"
            />
            <p className="text-sm leading-7">{article?.body.join('\n\n') || card?.text}</p>
          </>
        )}
      </article>
      <section className="mt-10">
        <h2 className="section-title mb-5">Bài viết liên quan</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {articles
            .filter((a) => a.slug !== slug)
            .map((a) => (
              <ArticleCard key={a.slug} article={a} />
            ))}
        </div>
      </section>
    </ContentLayout>
  )
}

export function PersonDetailPage({ slug }: { slug: string }) {
  const [liked, setLiked] = useState(false)
  const person = people.find((p) => p.slug === slug)
  const card = [3, 4]
    .flatMap((id) => reference(id).cards)
    .find((item) => item.path.replace(/\/$/, '').endsWith('/' + slug))
  const id = slug === 'james-wan' ? 21 : slug === 'tran-thanh' ? 41 : undefined
  const source = id !== undefined ? reference(id) : null
  const title = person?.name || card?.title
  if (!title)
    return (
      <ContentLayout>
        <EmptyState
          title="Chưa tìm thấy hồ sơ"
          detail="Chọn một diễn viên hoặc đạo diễn từ danh sách."
        />
      </ContentLayout>
    )
  const media = source?.media || []
  const start = media.findIndex((m) => m.alt === title)
  const stop = media.findIndex((m) => m.alt === 'Logo Buy Ticket')
  const photos = media.filter((m) => m.alt === 'Img Actor')
  const films = media
    .slice(start + 1, stop > start ? stop : undefined)
    .filter((m) => m.alt !== 'Img Actor')
  return (
    <ContentLayout>
      <Breadcrumbs items={['Góc điện ảnh', title]} />
      <section className="grid gap-6 sm:grid-cols-[180px_1fr]">
        <PosterImage
          src={person?.image || card?.image || undefined}
          alt={title}
          className="w-44 rounded object-cover"
        />
        <div>
          <Pill>{person?.role || 'Điện ảnh'}</Pill>
          <h1 className="my-3 text-3xl font-bold">{title}</h1>
          <button
            onClick={() => setLiked(!liked)}
            aria-pressed={liked}
            className="mb-4 rounded bg-[#034ea2] px-3 py-1.5 text-xs text-white"
          >
            {liked ? 'Đã thích' : 'Thích'} · {person?.likes || card?.likes}
          </button>
          {source?.documents[0] ? (
            <EditorialContent blocks={source.documents[0]} />
          ) : (
            <p className="text-sm leading-7">{person?.bio || card?.text}</p>
          )}
        </div>
      </section>
      <section className="mt-8">
        <SectionHeading title="Hình ảnh" />
        {photos.length ? (
          <Gallery title={'Hình ảnh ' + title} images={photos} />
        ) : (
          <PosterImage
            src={person?.image || card?.image || undefined}
            alt={title}
            className="max-h-72 rounded object-contain"
          />
        )}
      </section>
      <section className="mt-8">
        <h2 className="section-title mb-5">Phim đã tham gia</h2>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
          {films.map((img) => (
            <Link key={img.src} to={'/movies/' + routeSlug(img.alt)}>
              <PosterImage
                src={img.src}
                alt={img.alt}
                className="aspect-[2/3] w-full rounded object-cover"
              />
              <h3 className="mt-2 text-sm font-bold">{img.alt}</h3>
            </Link>
          ))}
        </div>
      </section>
      {source?.documents[1] && (
        <section className="mt-8">
          <h2 className="section-title mb-5">Tiểu sử</h2>
          <EditorialContent blocks={source.documents[1]} />
        </section>
      )}
    </ContentLayout>
  )
}
