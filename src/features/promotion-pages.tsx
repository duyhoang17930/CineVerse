import { Link } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import { publicApi } from '../api/public-api'
import { listAllCatalogContent } from '../api/catalog-data'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

type ContentItem = {
  slug: string
  title: string
  summary?: string | null
  bodyMarkdown?: string
  sourceUrl?: string | null
  category?: string | null
  sourceMedia?: Array<{ kind: string; url: string; sourcePageUrl?: string }>
}

const contentList = (kind: 'article' | 'service') =>
  listAllCatalogContent(kind).then((data) => data as ContentItem[])

function cover(item: ContentItem): string | null {
  return item.sourceMedia?.find((media) => media.kind === 'cover' || media.kind === 'landscape')?.url ?? null
}

// Galaxy promotions carry both a portrait cover (used in the grid) and a landscape banner;
// the detail page shows one image, preferring the banner.
function heroMedia(item: ContentItem) {
  const media = item.sourceMedia ?? []
  const hero = media.find((entry) => entry.kind === 'landscape') ?? media.find((entry) => entry.kind === 'cover')
  return hero ? [hero] : []
}

function splitBody(value: string | undefined): string[] {
  return (value ?? '').split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)
}

export function PromotionsPage() {
  const resource = useApiResource('catalog-promotions', async () =>
    (await contentList('article')).filter((item) => item.category === 'promotion'),
  )
  const items = resource.data ?? []
  return (
    <EditorialLayout>
      <h1 className="section-title mb-6">Ưu đãi</h1>
      <ApiResourceMessage state={resource} isEmpty={resource.status === 'ready' && items.length === 0} empty="Chưa có ưu đãi được công bố." />
      <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
        {items.map((item) => (
          <Link key={item.slug} to={'/promotions/' + item.slug} className="group">
            {cover(item) ? (
              <img src={cover(item)!} alt={item.title} className="aspect-[2/3] w-full rounded object-cover" />
            ) : (
              <div className="flex aspect-[2/3] items-end rounded bg-gray-100 p-4 text-sm font-semibold">{item.title}</div>
            )}
            <h2 className="mt-3 font-semibold group-hover:text-brand">{item.title}</h2>
            {item.summary && <p className="mt-2 line-clamp-3 text-sm text-muted">{item.summary}</p>}
          </Link>
        ))}
      </div>
    </EditorialLayout>
  )
}

export function PromotionDetailPage({ slug }: { slug: string }) {
  const detail = useApiResource('promotion:' + slug, () =>
    publicApi.catalog.getContent('article', slug).then(({ data }) => data as ContentItem),
  )
  const related = useApiResource('catalog-promotions', async () =>
    (await contentList('article')).filter((item) => item.category === 'promotion' && item.slug !== slug),
  )
  const data = detail.status === 'ready' && detail.data.category === 'promotion' ? detail.data : null
  return (
    <EditorialLayout>
      <nav className="mb-4 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / <Link to="/promotions">Ưu đãi</Link> / {data?.title ?? 'Ưu đãi'}
      </nav>
      <ApiResourceMessage state={detail} />
      {data && (
        <>
          <h1 className="mb-3 text-xl font-semibold">{data.title}</h1>
          {data.summary && <p className="my-5 text-base leading-7 text-muted">{data.summary}</p>}
          <div className="authored-prose">
            {heroMedia(data).map((media) => (
              <figure key={media.kind}>
                <img src={media.url} alt={data.title} />
                {media.sourcePageUrl && <figcaption>Ảnh: <a href={media.sourcePageUrl} target="_blank" rel="noreferrer">Galaxy Cinema</a></figcaption>}
              </figure>
            ))}
            {splitBody(data.bodyMarkdown).filter((part, index) => index > 0 || part !== data.summary?.trim()).map((part, index) => <p key={index} className="whitespace-pre-wrap">{part.replace(/^#{1,6}\s+/, '')}</p>)}
          </div>
          {data.sourceUrl && <p className="mt-6 text-sm">Nguồn: <a href={data.sourceUrl} target="_blank" rel="noreferrer" className="underline">Galaxy Cinema</a></p>}
          <section className="mt-10">
            <h2 className="section-title mb-6">Ưu đãi khác</h2>
            <ApiResourceMessage state={related} isEmpty={related.status === 'ready' && related.data.length === 0} />
            {related.status === 'ready' && <div className="grid gap-4 sm:grid-cols-2">
              {related.data.slice(0, 4).map((item) => <Link key={item.slug} to={'/promotions/' + item.slug} className="rounded border p-4 hover:border-brand"><h3 className="font-semibold">{item.title}</h3>{item.summary && <p className="mt-2 text-sm text-muted">{item.summary}</p>}</Link>)}
            </div>}
          </section>
        </>
      )}
    </EditorialLayout>
  )
}

export function ServicesPage() {
  const resource = useApiResource('catalog-sale-services', async () =>
    (await contentList('service')).filter((item) => item.category === 'sale-service'),
  )
  const services = resource.data ?? []
  return (
    <EditorialLayout>
      <nav className="mb-6 text-sm text-muted"><Link to="/">Trang chủ</Link> / Sale &amp; Service</nav>
      <h1 className="section-title mb-6">Sale &amp; Service</h1>
      <ApiResourceMessage state={resource} isEmpty={resource.status === 'ready' && services.length === 0} empty="Chưa có dịch vụ được công bố." />
      <div className="grid max-w-[730px] grid-cols-2 gap-5 sm:grid-cols-3">
        {services.map((item) => (
          <article key={item.slug} className="overflow-hidden rounded border">
            {cover(item) ? <img src={cover(item)!} alt={item.title} className="aspect-[2/3] w-full object-cover" /> : <div className="grid aspect-[2/3] place-items-center bg-gray-100 p-5 text-center font-semibold">{item.title}</div>}
            <div className="p-4"><h2 className="font-semibold">{item.title}</h2>{item.summary && <p className="mt-2 text-sm text-muted">{item.summary}</p>}{item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm text-brand underline">Chi tiết dịch vụ</a>}</div>
          </article>
        ))}
      </div>
    </EditorialLayout>
  )
}
