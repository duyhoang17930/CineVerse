import { Link } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import { publicApi } from '../api/public-api'
import { listAllCatalogContent } from '../api/catalog-data'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

type ArticleContent = {
  slug?: string
  title?: string
  summary?: string | null
  category?: string | null
  bodyMarkdown?: string
  sourceUrl?: string | null
  artworks?: Array<{ variant?: string; url: string; altText: string }>
  sourceMedia?: Array<{ kind: string; url: string; sourcePageUrl?: string | null; position?: number }>
}

const articlePath: Record<string, string> = {
  blog: '/blog/',
  reviews: '/reviews/',
  monthly: '/movies/monthly/',
}

export function ArticleDetailPage({ slug }: { slug: string }) {
  const article = useApiResource('article:' + slug, () =>
    publicApi.catalog.getContent('article', slug).then(({ data }) => data as ArticleContent),
  )
  const category = article.data?.category ?? 'blog'
  const related = useApiResource('article-list:' + category, () =>
    listAllCatalogContent('article').then((data) =>
      (data as ArticleContent[]).filter((item) => item.category === category && item.slug !== slug),
    ),
  )
  const data = article.data
  const body = (data?.bodyMarkdown ?? '').split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)
  const path = articlePath[category] ?? articlePath.blog!
  return (
    <EditorialLayout>
      <nav className="mb-4 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / Góc điện ảnh / {data?.title ?? 'Bài viết'}
      </nav>
      <ApiResourceMessage state={article} />
      {article.status === 'ready' && data && (
        <>
          <h1 className="text-[28px] font-semibold leading-snug">{data.title}</h1>
          {data.summary && <p className="my-5 text-base leading-7 text-muted">{data.summary}</p>}
          {data.artworks?.map((artwork, index) => (
            <figure key={`${artwork.variant ?? 'image'}-${index}`} className="my-6">
              <img src={artwork.url} alt={artwork.altText} className="max-h-[560px] w-full rounded-lg object-cover" />
            </figure>
          ))}
          {data.sourceMedia?.filter((media) => media.kind === 'cover' || media.kind === 'landscape').map((media) => (
            <figure key={media.kind} className="my-6">
              <img src={media.url} alt={data.title ?? 'CineVerse Cinema'} className="max-h-[560px] w-full rounded-lg object-cover" />
              {media.sourcePageUrl && <figcaption className="mt-2 text-xs text-muted">Ảnh: <a href={media.sourcePageUrl} target="_blank" rel="noreferrer" className="underline">Trang nguồn</a></figcaption>}
            </figure>
          ))}
          <article className="policy-copy space-y-4">
            {body.map((part, index) => {
              const image = part.match(/^!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)$/)
              if (image) {
                return (
                  <figure key={index} className="my-6">
                    <img src={image[2]} alt={image[1]} loading="lazy" className="mx-auto h-auto max-w-full rounded-lg" />
                  </figure>
                )
              }
              const heading = part.match(/^#{1,6}\s+([\s\S]+)$/)
              if (heading) return <h2 key={index} className="pt-2 text-xl font-semibold leading-snug">{heading[1]}</h2>
              return <p key={index} className="whitespace-pre-wrap">{part}</p>
            })}
          </article>
          {(() => {
            const stills = (data.sourceMedia ?? []).filter((media) => media.kind === 'still').sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
            return stills.length > 0 && (
              <div className="mt-8 flex snap-x gap-3 overflow-x-auto pb-2" aria-label="Hình ảnh bài viết">
                {stills.map((still, index) => (
                  <a key={still.url} href={still.url} target="_blank" rel="noreferrer" className="shrink-0 snap-start">
                    <img src={still.url} alt={`${data.title ?? 'Bài viết'} - ảnh ${index + 1}`} loading="lazy" className="h-40 w-auto max-w-[280px] rounded object-cover md:h-48" />
                  </a>
                ))}
              </div>
            )
          })()}
          {data.sourceUrl && <p className="mt-6 text-sm text-muted">Nguồn: <a href={data.sourceUrl} target="_blank" rel="noreferrer" className="underline">Trang nguồn</a></p>}
          <section className="mt-10">
            <h2 className="section-title mb-6">Bài viết liên quan</h2>
            <ApiResourceMessage state={related} isEmpty={related.status === 'ready' && related.data.length === 0} />
            {related.status === 'ready' && (
              <div className="grid gap-4 sm:grid-cols-2">
                {related.data.slice(0, 4).map((item) => (
                  <Link key={item.slug} to={path + item.slug} className="rounded border p-4 hover:border-brand">
                    <h3 className="font-semibold">{item.title}</h3>
                    {item.summary && <p className="mt-2 line-clamp-3 text-sm text-muted">{item.summary}</p>}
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
