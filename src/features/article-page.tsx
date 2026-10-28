import { Link } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import { SocialActions } from './catalog-pages'
import { reviewEntries, blogEntries, monthlyEntries } from '../fixtures/editorial'
import { KaraokeReviewContent } from './articles/KaraokeReviewContent'
import { ShangChiContent } from './articles/ShangChiContent'
import { OctoberFeatureContent } from './articles/OctoberFeatureContent'
const articles = [...reviewEntries, ...blogEntries, ...monthlyEntries]
export function ArticleDetailPage({ slug }: { slug: string }) {
  const article = articles.find((a) => a.slug === slug)
  const body =
    slug === 'an-mang-karaoke-review' ? (
      <KaraokeReviewContent />
    ) : slug === 'shang-chi-chau-a' ? (
      <ShangChiContent />
    ) : slug === 'phim-hay-thang-10' ? (
      <OctoberFeatureContent />
    ) : null
  const related = [
    reviewEntries[0],
    blogEntries[0],
    blogEntries[1],
    blogEntries[2],
    monthlyEntries[0],
  ]
    .filter((a) => a.slug !== slug)
    .slice(0, 4)
  return (
    <EditorialLayout>
      <nav className="mb-4 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / Góc điện ảnh / {article?.title || 'Bài viết'}
      </nav>
      <h1 className="text-[28px] font-semibold leading-snug">
        {article?.title || 'Bài viết đang cập nhật'}
      </h1>
      <SocialActions views={article?.views || 0} share />
      {body || <p className="my-8">Nội dung chi tiết chưa được cung cấp cho bài viết này.</p>}
      <section className="mt-10">
        <h2 className="section-title mb-6">Bài viết liên quan</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          {related.map((a) => (
            <Link
              key={a.slug}
              to={
                (a === reviewEntries[0]
                  ? '/reviews/'
                  : a === monthlyEntries[0]
                    ? '/movies/monthly/'
                    : '/blog/') + a.slug
              }
            >
              <img
                src={'/assets/reference/' + a.image}
                alt={a.title}
                className="aspect-[3/2] w-full rounded object-cover"
              />
              <h3 className="mt-3 text-sm font-semibold">{a.title}</h3>
            </Link>
          ))}
        </div>
      </section>
    </EditorialLayout>
  )
}
