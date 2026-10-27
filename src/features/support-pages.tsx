import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArticleCard,
  Button,
  CinemaCard,
  EmptyState,
  Icon,
  InfoCard,
  Link,
  MovieCard,
  PageHeading,
  Pill,
  PosterImage,
  SectionHeading,
} from '../components'
import { locations } from '../data'
import { articles, cinemas, movies, people } from '../api/mockAdapters'
import type { Person } from '../types'

function Page({
  children,
  narrow = false,
  className = '',
}: {
  children: ReactNode
  narrow?: boolean
  className?: string
}) {
  return (
    <div
      className={(narrow ? 'container-narrow' : 'container-page') + ' py-8 sm:py-10 ' + className}
    >
      {children}
    </div>
  )
}

export function CinemaDirectoryPage() {
  const [city, setCity] = useState('Tất cả khu vực')
  const visible =
    city === 'Tất cả khu vực' ? cinemas : cinemas.filter((cinema) => cinema.city === city)
  return (
    <Page>
      <PageHeading
        eyebrow="CineVerse · Hệ thống rạp"
        title="Tìm rạp gần bạn"
        description="Khám phá cụm rạp, lịch chiếu và trải nghiệm điện ảnh tại khu vực của bạn."
        crumbs={['Rạp / Giá vé']}
      />
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-white p-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-[#fff0e3] text-brand">
            <Icon name="location" />
          </span>
          <div>
            <strong className="block text-sm">Chọn khu vực để bắt đầu</strong>
            <span className="text-xs text-muted">{visible.length} cụm rạp đang hiển thị</span>
          </div>
        </div>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="h-11 min-w-52 rounded-xl border border-line bg-white px-3 text-xs font-bold outline-none focus:border-brand"
        >
          <option>Tất cả khu vực</option>
          {locations.slice(0, 8).map((location) => (
            <option key={location}>{location}</option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((cinema) => (
          <CinemaCard key={cinema.slug} cinema={cinema} />
        ))}
      </div>
    </Page>
  )
}

function PersonCard({ person }: { person: Person }) {
  return (
    <Link
      to={'/people/' + (person.role === 'Diễn viên' ? 'actors/' : 'directors/') + person.slug}
      className="group flex gap-4 rounded-2xl border border-line bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-lg"
    >
      <PosterImage
        src={person.image}
        alt={person.name}
        className="size-24 shrink-0 rounded-xl object-cover sm:size-28"
      />
      <div className="min-w-0 py-1">
        <Pill color="orange">{person.role}</Pill>
        <h3 className="mt-2 truncate text-lg font-black group-hover:text-brand">{person.name}</h3>
        <div className="mt-1 flex items-center gap-1 text-xs font-bold text-muted">
          <Icon name="heart" size={13} />
          {person.likes} lượt thích
        </div>
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted">{person.bio}</p>
      </div>
    </Link>
  )
}

export function FeedbackPage() {
  const [sent, setSent] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSent(true)
  }
  return (
    <Page>
      <PageHeading
        eyebrow="Chúng tôi luôn lắng nghe"
        title="Góp ý"
        description="Chia sẻ trải nghiệm hoặc gửi câu hỏi cho đội ngũ CineVerse."
        crumbs={['Hỗ trợ', 'Góp ý']}
      />
      {sent ? (
        <div className="mx-auto max-w-2xl rounded-3xl border border-[#ccebd8] bg-[#effaf3] p-8 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#d8f2e2] text-[#16834b]">
            <Icon name="check" size={25} />
          </span>
          <h2 className="mt-4 text-2xl font-black">Cảm ơn bạn đã gửi góp ý</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Đây là trạng thái mô phỏng. Nội dung sẽ được gửi khi dịch vụ feedback được cấu hình.
          </p>
          <Button className="mt-5" onClick={() => setSent(false)}>
            Gửi góp ý khác
          </Button>
        </div>
      ) : (
        <div className="grid gap-7 lg:grid-cols-[.8fr_1.2fr]">
          <aside className="space-y-3">
            <InfoCard icon="phone" title="Hotline hỗ trợ">
              1900 2224
              <br />
              9:00 – 22:00 mỗi ngày
            </InfoCard>
            <InfoCard icon="mail" title="Email">
              hotro@cineverse.vn
            </InfoCard>
            <InfoCard icon="clock" title="Thời gian phản hồi">
              Đội ngũ hỗ trợ sẽ phản hồi trong thời gian sớm nhất.
            </InfoCard>
          </aside>
          <form onSubmit={submit} className="rounded-3xl border border-line bg-white p-5 sm:p-8">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Họ và tên" required placeholder="Nguyễn Văn A" />
              <Field label="Email" type="email" required placeholder="name@example.com" />
              <Field label="Số điện thoại" type="tel" placeholder="09xx xxx xxx" />
              <Field
                label="Chủ đề"
                placeholder="Chọn chủ đề"
                select
                options={['Trải nghiệm tại rạp', 'Đặt vé', 'Ưu đãi thành viên', 'Khác']}
              />
            </div>
            <label className="mt-4 block text-xs font-extrabold">
              Nội dung góp ý <span className="text-brand">*</span>
              <textarea
                required
                rows={5}
                minLength={10}
                placeholder="Chia sẻ nội dung bạn cần hỗ trợ..."
                className="mt-2 w-full rounded-xl border border-line p-4 text-sm outline-none focus:border-brand"
              />
            </label>
            <label className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted">
              <input required type="checkbox" className="mt-1 accent-[#f58020]" />
              Tôi đồng ý để CineVerse sử dụng thông tin nhằm phản hồi nội dung góp ý.
            </label>
            <Button type="submit" size="lg" className="mt-5">
              GỬI GÓP Ý
            </Button>
          </form>
        </div>
      )}
    </Page>
  )
}

function Field({
  label,
  required,
  placeholder,
  type = 'text',
  select = false,
  options = [],
}: {
  label: string
  required?: boolean
  placeholder?: string
  type?: string
  select?: boolean
  options?: string[]
}) {
  return (
    <label className="block text-xs font-extrabold">
      {label}
      {required && <span className="ml-1 text-brand">*</span>}
      {select ? (
        <select className="mt-2 h-12 w-full rounded-xl border border-line bg-white px-3 text-sm outline-none focus:border-brand">
          <option value="">{placeholder || 'Chọn'}</option>
          {options.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      ) : (
        <input
          required={required}
          type={type}
          placeholder={placeholder}
          className="mt-2 h-12 w-full rounded-xl border border-line px-3 text-sm outline-none focus:border-brand"
        />
      )}
    </label>
  )
}

export function SearchPage({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery)
  const [submitted, setSubmitted] = useState(initialQuery)
  useEffect(() => {
    setQuery(initialQuery)
    setSubmitted(initialQuery)
  }, [initialQuery])
  const resultMovies = submitted
    ? movies.filter((movie) => movie.title.toLowerCase().includes(submitted.toLowerCase()))
    : []
  const resultArticles = submitted
    ? articles.filter((article) => article.title.toLowerCase().includes(submitted.toLowerCase()))
    : []
  const resultPeople = submitted
    ? people.filter((person) => person.name.toLowerCase().includes(submitted.toLowerCase()))
    : []
  const total = resultMovies.length + resultArticles.length + resultPeople.length
  return (
    <Page>
      <PageHeading eyebrow="Tìm kiếm CineVerse" title="Kết quả tìm kiếm" crumbs={['Tìm kiếm']} />
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setSubmitted(query)
        }}
        className="mb-8 flex max-w-2xl gap-2 rounded-2xl border border-line bg-white p-2"
      >
        <div className="flex flex-1 items-center gap-2 px-3">
          <Icon name="search" className="text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="h-11 w-full text-sm outline-none"
            placeholder="Tìm phim, diễn viên, bài viết..."
          />
        </div>
        <Button type="submit">TÌM KIẾM</Button>
      </form>
      <p className="mb-5 text-sm text-muted">
        {submitted ? (
          <>
            Tìm thấy <strong className="text-ink">{total}</strong> kết quả cho{' '}
            <strong className="text-ink">“{submitted}”</strong>
          </>
        ) : (
          'Nhập từ khóa để tìm phim và nội dung CineVerse.'
        )}
      </p>
      {total ? (
        <div className="space-y-10">
          {resultMovies.length > 0 && (
            <section>
              <SectionHeading title="Phim" />
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
                {resultMovies.map((movie) => (
                  <MovieCard key={movie.slug} movie={movie} />
                ))}
              </div>
            </section>
          )}
          {resultArticles.length > 0 && (
            <section>
              <SectionHeading title="Bài viết" />
              <div className="grid gap-4 sm:grid-cols-2">
                {resultArticles.map((article) => (
                  <ArticleCard key={article.slug} article={article} horizontal />
                ))}
              </div>
            </section>
          )}
          {resultPeople.length > 0 && (
            <section>
              <SectionHeading title="Diễn viên và đạo diễn" />
              <div className="grid gap-3 sm:grid-cols-2">
                {resultPeople.map((person) => (
                  <PersonCard key={person.slug} person={person} />
                ))}
              </div>
            </section>
          )}
        </div>
      ) : submitted ? (
        <EmptyState
          title="Không có kết quả phù hợp"
          detail="Thử từ khóa khác hoặc xem danh sách phim đang chiếu."
          action={
            <Link
              to="/movies/now-showing"
              className="inline-flex h-10 items-center rounded-xl bg-brand px-4 text-xs font-black text-white"
            >
              XEM PHIM ĐANG CHIẾU
            </Link>
          }
        />
      ) : null}
    </Page>
  )
}
