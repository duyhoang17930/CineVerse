import { Link } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import { SocialActions } from './catalog-pages'
import { reviewEntries, blogEntries, monthlyEntries } from '../fixtures/editorial'
import { KaraokeReviewContent } from './articles/KaraokeReviewContent'
import { ShangChiContent } from './articles/ShangChiContent'
import { OctoberFeatureContent } from './articles/OctoberFeatureContent'
import { apiMode } from '../api/mode'
import { publicApi } from '../api/public-api'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'
const articles = [...reviewEntries, ...blogEntries, ...monthlyEntries]
export function ArticleDetailPage({ slug }: { slug: string }) {
  return apiMode ? <ApiArticleDetailPage slug={slug} /> : <FixtureArticleDetailPage slug={slug} />
}

function ApiArticleDetailPage({ slug }: { slug: string }) {
  const article = useApiResource('article:' + slug, () =>
    publicApi.catalog.getContent('article', slug).then(({ data }) => data),
  )
  const related = useApiResource('article-list', () =>
    publicApi.catalog.listContent({ kind: 'article', limit: 20 }).then(({ data }) => data),
  )
  const data = article.data as {
    title?: string
    summary?: string | null
    bodyMarkdown?: string
    version?: number
    sourceUrl?: string | null
    artworks?: Array<{ variant?: string; url: string; altText: string }>
    sourceMedia?: Array<{
      kind: string
      url: string
      sourcePageUrl: string
      rightsStatus: string
    }>
  } | null
  const relatedItems =
    related.status === 'ready'
      ? (related.data as Array<{ slug: string; title: string; summary?: string | null }>)
      : []
  const body = (data?.bodyMarkdown || '')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
  return (
    <EditorialLayout>
      <nav className="mb-4 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / Góc điện ảnh / {data?.title || 'Bài viết'}
      </nav>
      <ApiResourceMessage state={article} />
      {article.status === 'ready' && (
        <>
          <h1 className="text-[28px] font-semibold leading-snug">{data?.title}</h1>
          {data?.summary && <p className="my-5 text-base leading-7 text-muted">{data.summary}</p>}
          {data?.artworks?.map((artwork, index) => (
            <figure key={`${artwork.variant || 'image'}-${index}`} className="my-6">
              <img
                src={artwork.url}
                alt={artwork.altText}
                className="max-h-[560px] w-full rounded-lg object-cover"
              />
            </figure>
          ))}
          {data?.sourceMedia
            ?.filter((media) => media.kind === 'cover' || media.kind === 'landscape')
            .map((media) => (
              <figure key={media.kind} className="my-6">
                <img
                  src={media.url}
                  alt={data.title || 'Galaxy Cinema article image'}
                  className="max-h-[560px] w-full rounded-lg object-cover"
                />
                <figcaption className="mt-2 text-xs text-muted">
                  Image source: <a href={media.sourcePageUrl} target="_blank" rel="noreferrer" className="underline">Galaxy Cinema</a>
                </figcaption>
              </figure>
            ))}
          <article className="policy-copy space-y-4">
            {body.map((block, index) => (
              <p key={index} className="whitespace-pre-wrap">
                {block.replace(/^#{1,6}\s+/, '')}
              </p>
            ))}
          </article>
          {data?.sourceUrl && (
            <p className="mt-6 text-sm text-muted">
              Original article: <a href={data.sourceUrl} target="_blank" rel="noreferrer" className="underline">Galaxy Cinema</a>
            </p>
          )}
          <section className="mt-10">
            <h2 className="section-title mb-6">Bài viết liên quan</h2>
            <ApiResourceMessage state={related} />
            {related.status === 'ready' && (
              <div className="grid gap-4 sm:grid-cols-2">
                {relatedItems
                  .filter((item) => item.slug !== slug)
                  .slice(0, 4)
                  .map((item) => (
                    <Link
                      key={item.slug}
                      to={'/blog/' + item.slug}
                      className="rounded border p-4 hover:border-brand"
                    >
                      <h3 className="font-semibold">{item.title}</h3>
                      <p className="mt-2 line-clamp-3 text-sm text-muted">{item.summary}</p>
                    </Link>
                  ))}
              </div>
            )}
          </section>
        </>
      )}
    </EditorialLayout>
  )
}

function FixtureArticleDetailPage({ slug }: { slug: string }) {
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
