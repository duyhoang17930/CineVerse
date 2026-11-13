import { useState } from 'react'
import { Link } from '../components'
import { Dialog } from '../components/Dialog'
import { AgeBadge, Breadcrumb } from '../components/CinemaControls'
import { EditorialLayout, MovieSidebar } from '../components/EditorialLayout'
import { CinemaSchedule } from '../components/CinemaSchedule'
import { nowShowing } from '../fixtures/movies'
import { upcoming } from '../fixtures/upcoming'
import { reviewHighlights } from '../fixtures/home'
import { apiMode } from '../api/mode'
import { publicApi } from '../api/public-api'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'
import { QuickBooking } from '../components/QuickBooking'
import { youtubeEmbedUrl } from '../utils/media'

const cast = [
  'Đại Nghĩa',
  'Đoàn Thiên Ân',
  'Vân Dung',
  'Thanh Sơn',
  'Trịnh Thảo',
  'Quỳnh Lý',
  'Tạ Lâm',
  'Phương Dung',
]
export function MovieDetailPage({ slug }: { slug: string }) {
  if (apiMode) return <ApiMovieDetailPage slug={slug} />
  if (slug === 'an-mang-karaoke') return <NowShowingMoviePage />
  if (slug === 'cua-lai-vo-bau') return <LibraryMoviePage />
  const movie = [...nowShowing, ...upcoming].find((m) => m.slug === slug)
  return (
    <div className="container-page py-12">
      <h1 className="section-title">{movie?.title || 'Không tìm thấy phim'}</h1>
      <p className="my-8">
        {movie ? 'Thông tin chi tiết đang cập nhật.' : 'Không có dữ liệu cho đường dẫn này.'}
      </p>
      <Link to="/movies/now-showing" className="text-brand">
        Xem phim đang chiếu
      </Link>
    </div>
  )
}

function ApiMovieDetailPage({ slug }: { slug: string }) {
  const [trailerOpen, setTrailerOpen] = useState(false)
  const api = useApiResource(`movie-detail:${slug}`, async () => {
    return (await publicApi.catalog.getMovie(slug)).data
  })
  const movie = api.data
  if (api.status !== 'ready' || !movie) {
    return (
      <main className="container-page min-h-[50vh] py-12">
        <ApiResourceMessage state={api} />
      </main>
    )
  }
  const landscape = movie.artwork.landscape ?? movie.artwork.hero ?? movie.artwork.poster
  const directors = movie.credits.filter((credit) => credit.role === 'director')
  const cast = movie.credits.filter((credit) => credit.role !== 'director')
  const trailerUrl = youtubeEmbedUrl(movie.trailerUrl)
  const mediaSource = movie.sourceMedia?.find((media) => media.kind === 'poster' || media.kind === 'landscape')
  return (
    <div className="container-page grid gap-12 pb-12 pt-6 lg:grid-cols-[minmax(0,2.1fr)_minmax(300px,1fr)]">
      <div className="min-w-0">
        {landscape && (
          <div className="relative flex h-[300px] items-center justify-center overflow-hidden bg-black md:h-[500px]">
            <img src={landscape} alt={movie.title} className="h-full max-w-full object-cover" />
          </div>
        )}
        <div className="mt-8 flex flex-col gap-5 sm:flex-row">
          {movie.artwork.poster && (
            <img
              className="relative -mt-9 h-[400px] w-48 shrink-0 self-start rounded border-2 border-white object-cover shadow-xl sm:w-[280px]"
              src={movie.artwork.poster}
              alt={movie.title}
            />
          )}
          <div className="space-y-4 pt-5 text-sm">
            <h1 className="flex flex-wrap items-center gap-4 text-3xl font-semibold">
              {movie.title}
              <AgeBadge age={movie.age} />
            </h1>
            {(movie.durationMinutes || movie.releaseDate) && (
              <p>
                {movie.durationMinutes ? `${movie.durationMinutes} phút` : ''}
                {movie.durationMinutes && movie.releaseDate ? ' · ' : ''}
                {movie.releaseDate ? displayReleaseDate(movie.releaseDate) : ''}
              </p>
            )}
            {movie.score !== undefined && (
              <p className="text-xl text-brand">★ {movie.score.toFixed(1)}</p>
            )}
            {trailerUrl && (
              <button
                type="button"
                onClick={() => setTrailerOpen(true)}
                className="rounded bg-brand px-5 py-3 font-semibold text-white"
              >
                Xem trailer
              </button>
            )}
            {!!movie.genres.length && (
              <p>
                <span className="text-muted">Thể loại:</span>　
                {movie.genres.map((genre) => genre.name).join(', ')}
              </p>
            )}
            {!!directors.length && (
              <p>
                <span className="text-muted">Đạo diễn:</span>　
                {directors.map((credit) => credit.displayName).join(', ')}
              </p>
            )}
            {!!cast.length && (
              <p>
                <span className="text-muted">Diễn viên:</span>　
                {cast.map((credit) => credit.displayName).join(', ')}
              </p>
            )}
          </div>
        </div>
        {mediaSource && (
          <p className="mt-3 text-xs text-muted">
            Ảnh phim: <a href={mediaSource.sourcePageUrl} target="_blank" rel="noreferrer" className="underline">Galaxy Cinema</a>
          </p>
        )}
        <section className="mt-10 space-y-5 text-sm leading-7">
          <h2 className="section-title">Nội dung phim</h2>
          {movie.synopsis ? (
            <p>{movie.synopsis}</p>
          ) : (
            <p className="text-muted">Thông tin đang cập nhật.</p>
          )}
        </section>
        <CinemaSchedule movie={movie.slug} />
      </div>
      <aside className="space-y-8 pt-8">
        <QuickBooking sidebar />
        <section>
          <h2 className="section-title">Phim đang chiếu</h2>
          <p className="mt-3 text-sm text-muted">
            Lịch chiếu và giá vé được cung cấp trực tiếp từ hệ thống.
          </p>
        </section>
      </aside>
      {trailerOpen && trailerUrl && (
        <Dialog title={`Trailer · ${movie.title}`} onClose={() => setTrailerOpen(false)} wide>
          <iframe
            title={`Trailer ${movie.title}`}
            src={trailerUrl}
            className="aspect-video w-full rounded"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </Dialog>
      )}
    </div>
  )
}

function displayReleaseDate(value: string): string {
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('vi-VN').format(date)
}

function NowShowingMoviePage() {
  const [trailer, setTrailer] = useState(false)
  const movie = nowShowing[0]
  return (
    <>
      <section
        className="relative flex h-[300px] items-center justify-center bg-black md:h-[500px]"
        aria-label="Trailer Án Mạng Karaoke"
      >
        <img
          src={movie.artwork.landscape!}
          alt="Án Mạng Karaoke"
          className="h-full w-[860px] max-w-full object-cover"
        />
        <button
          aria-label="Xem trailer Án Mạng Karaoke"
          onClick={() => setTrailer(true)}
          className="absolute grid size-16 place-items-center rounded-full bg-white text-2xl"
        >
          ▶
        </button>
      </section>
      <div className="container-page grid gap-12 pb-12 lg:grid-cols-[minmax(0,2.1fr)_minmax(300px,1fr)]">
        <div className="min-w-0">
          <div className="flex flex-col gap-5 sm:flex-row">
            <img
              className="relative -mt-9 h-[400px] w-48 shrink-0 self-start rounded border-2 border-white shadow-xl sm:w-[280px]"
              src={movie.artwork.poster!}
              alt={movie.title}
            />
            <div className="space-y-4 pt-12 text-sm">
              <h1 className="flex flex-wrap items-center gap-4 text-3xl font-semibold">
                {movie.title}
                <AgeBadge age="T16" />
              </h1>
              <p>◷ 96 Phút　▢ 21/10/2026</p>
              <p>
                <span className="text-xl text-brand">★ 7.8</span>{' '}
                <span className="text-muted">(154 votes)</span>
              </p>
              <p>
                <span className="text-muted">Quốc gia:</span>　Việt Nam
              </p>
              <p>
                <span className="text-muted">Nhà sản xuất:</span>　Đang cập nhật
              </p>
              <p>
                <span className="text-muted">Thể loại:</span>　
                <span className="rounded border px-4 py-2">Kinh Dị</span>
              </p>
              <p>
                <span className="text-muted">Đạo diễn:</span>　
                <span className="rounded border px-4 py-2">Hoàng Lê</span>
              </p>
              <div className="flex gap-3">
                <span className="shrink-0 text-muted">Diễn viên:</span>
                <div className="flex flex-wrap gap-2">
                  {cast.map((name) => (
                    <span key={name} className="rounded border px-4 py-2">
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <section className="mt-10 space-y-5 text-sm leading-7">
            <h2 className="section-title">Nội dung phim</h2>
            <p>
              <strong>Án Mạng Karaoke</strong> kể về tình huống trớ trêu khi người phụ nữ mê hát
              karaoke trở thành nạn nhân trong một vụ án mạng.
            </p>
            <p>
              Khi người hàng xóm mê hát karaoke bất ngờ bị sát hại trong căn homestay thiền biệt lập
              trên núi, chuyến hành hương của một xóm nhỏ bị biến thành trò chơi đầu trí bất đắc
              dĩ...
            </p>
            <p>
              Phim mới Án Mạng Karaoke suất chiếu sớm từ 21-25.10 (không áp dụng Movie voucher), dự
              kiến khởi chiếu 30.10.2026 tại các rạp chiếu phim toàn quốc.
            </p>
          </section>
          <CinemaSchedule />
        </div>
        <div className="pt-8">
          <MovieSidebar booking={false} />
        </div>
      </div>
      {trailer && (
        <Dialog title="Trailer · Án Mạng Karaoke" onClose={() => setTrailer(false)}>
          <p>Trailer chưa có trong dữ liệu được cung cấp.</p>
        </Dialog>
      )}
    </>
  )
}

const stills = [
  'img-actor-b150c037.webp',
  'img-actor-b313366a.jpg',
  'img-actor-423bfbe9.webp',
  'img-actor-36d141c2.webp',
]
const archiveCast = [
  ['Trấn Thành', 'tran-thanh', 'tran-thanh-8fd456d2.webp'],
  ['Ninh Dương Lan Ngọc', 'ninh-duong-lan-ngoc', 'ninh-duong-lan-ngoc-f8cd80d5.webp'],
  ['Khả Như', 'kha-nhu', 'kha-nhu-291b4944.webp'],
  ['Hữu Châu', 'huu-chau', 'huu-chau-3839b811.webp'],
]
function LibraryMoviePage() {
  const [trailer, setTrailer] = useState(false)
  const [picture, setPicture] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  return (
    <EditorialLayout>
      <Breadcrumb title="Phim / Cua Lại Vợ Bầu" />
      <div className="flex flex-col gap-6 sm:flex-row">
        <button
          className="relative w-48 shrink-0 self-start"
          aria-label="Xem trailer Cua Lại Vợ Bầu"
          onClick={() => setTrailer(true)}
        >
          <img
            src="/assets/reference/cua-lai-vo-bau-4e994a74.webp"
            alt="Cua Lại Vợ Bầu"
            className="aspect-[2/3] w-full rounded object-cover"
          />
          <span className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-3xl text-white">
            ▶
          </span>
        </button>
        <div className="space-y-4 text-sm">
          <h1 className="flex flex-wrap items-center gap-3 text-3xl font-semibold">
            Cua Lại Vợ Bầu <AgeBadge age="T16" />
          </h1>
          <p>◷ 102 Phút　▢ 12/02/2021</p>
          <p>
            <span className="rounded bg-gray-100 px-2">◉ 1059375</span>　
            <span className="text-xl text-brand">★ 9.0</span> (7840 votes)
          </p>
          <p>
            <span className="text-muted">Diễn viên:</span>　
            <strong>Trấn Thành, Ninh Dương Lan Ngọc, Khả Như, Hữu Châu</strong>
          </p>
          <p>
            <span className="text-muted">Nhà sản xuất:</span>　<strong>NT Studio</strong>
          </p>
          <p>
            <span className="text-muted">Thể loại:</span>　<strong>Hài, Gia đình, Tình cảm</strong>
          </p>
          <p>
            <span className="text-muted">Đạo diễn:</span>　<strong>Nhất Trung</strong>
          </p>
          <p>
            <span className="text-muted">Quốc gia:</span>　<strong>Việt Nam</strong>
          </p>
        </div>
      </div>
      <section className="mt-10 space-y-4 text-sm leading-7">
        <h2 className="section-title">Nội dung phim</h2>
        <p>
          Trọng Thoại và Nhã Linh yêu nhau đã được bảy năm. Những lỗi lầm nho nhỏ bắt đầu tích tụ
          thành mâu thuẫn cực lớn đẩy cả hai xa nhau. Lại thêm sự xuất hiện của người cũ Quý Khánh
          càng khiến Nhã Linh xao lòng. Và rồi, cô có thai. Rốt cuộc đứa bé là của ai và Nhã Linh sẽ
          chọn người đàn ông nào đi tiếp cùng mình?
        </p>
        <p>
          Sở hữu dàn diễn viên được đông đảo công chúng biết đến- kết hợp thế hệ diễn viên trẻ và
          các bậc lão làng kỳ cựu, cộng thêm kịch bản vui tươi nhưng chẳng kém phần cảm động,{' '}
          <strong>Cua Lại Vợ Bầu</strong> là điển hình cho công thức thành công gần như 100% của
          phim Việt mùa Tết.
        </p>
      </section>
      <section className="mt-10">
        <h2 className="section-title mb-6">Hình trong phim</h2>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          {stills.map((src, i) => (
            <button
              key={src}
              aria-label={'Phóng to hình trong phim ' + (i + 1)}
              onClick={() => setPicture(src)}
            >
              <img
                src={'/assets/reference/' + src}
                alt={'Cua Lại Vợ Bầu · hình ' + (i + 1)}
                className="aspect-[3/2] rounded object-cover"
              />
            </button>
          ))}
        </div>
      </section>
      <section className="mt-10">
        <h2 className="section-title mb-6">Diễn viên</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          {archiveCast.map(([name, slug, image]) => (
            <Link key={slug} to={'/people/actors/' + slug} className="flex items-start gap-3">
              <img
                className="h-[85px] w-32 rounded object-cover"
                src={'/assets/reference/' + image}
                alt=""
              />
              {name}
            </Link>
          ))}
        </div>
      </section>
      <section className="mt-10">
        <h2 className="section-title mb-6">Tình tiết bên lề</h2>
        <p>Đang cập nhật</p>
      </section>
      <section className="mt-10">
        <h2 className="section-title mb-6">Bình luận phim</h2>
        <p className="text-sm leading-7">
          Nếu muốn tìm một bộ phim thích hợp cho cả những cặp đôi và các gia đình cùng xem mùa Tết,{' '}
          <strong>Cua Lại Vợ Bầu</strong> chính là lựa chọn hàng đầu.
        </p>
        <button className="mt-4 text-brand" onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Thu gọn' : 'Xem thêm'}
        </button>
        {expanded && (
          <p className="mt-4 text-sm text-muted">Nội dung bình luận đầy đủ chưa được cung cấp.</p>
        )}
      </section>
      <section className="mt-10">
        <h2 className="section-title mb-6">Bài viết liên quan</h2>
        <div className="space-y-5">
          <Link to="/reviews/an-mang-karaoke-review" className="flex gap-5">
            <img src={reviewHighlights[0].image} alt="" className="w-36 rounded" />
            {reviewHighlights[0].title}
          </Link>
          <Link className="flex items-start gap-5" to="/blog/shang-chi-chau-a">
            <img
              className="w-36 rounded"
              alt=""
              src="/assets/reference/shang-chi-and-the-ten-rings-sieu-anh-hung-chau-a-can-uoc-bie-e65bad70.webp"
            />
            Shang Chi And The Ten Rings: Siêu Anh Hùng Châu Á Cần Được Biết Đến Nhiều Hơn
          </Link>
          <Link className="flex items-start gap-5" to="/blog/sneakshow-la-gi">
            <img
              className="w-36 rounded"
              alt=""
              src="/assets/reference/nhung-ieu-can-biet-ve-sneakshow-3142011c.webp"
            />
            Những Điều Cần Biết Về Sneakshow
          </Link>
          <Link className="flex items-start gap-5" to="/blog/hanh-trinh-cua-hulk">
            <img
              className="w-36 rounded"
              alt=""
              src="/assets/reference/hanh-trinh-cua-hulk-trong-vu-tru-ien-anh-marvel-d9c88e3e.webp"
            />
            Hành Trình Của Hulk Trong Vũ Trụ Điện Ảnh Marvel
          </Link>
        </div>
      </section>
      {trailer && (
        <Dialog title="Trailer · Cua Lại Vợ Bầu" onClose={() => setTrailer(false)}>
          <p>Trailer chưa có trong dữ liệu được cung cấp.</p>
        </Dialog>
      )}
      {picture && (
        <Dialog title="Hình trong phim" onClose={() => setPicture(null)} wide>
          <img src={'/assets/reference/' + picture} alt="Cua Lại Vợ Bầu" className="w-full" />
        </Dialog>
      )}
    </EditorialLayout>
  )
}
