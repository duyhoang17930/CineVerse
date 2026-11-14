import { Link } from '../components'
import { publicApi } from '../api/public-api'
import { listAllCatalogContent, listAllVenues } from '../api/catalog-data'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

type SiteContent = {
  slug: string
  title: string
  summary?: string | null
  bodyMarkdown?: string
  sourceUrl?: string | null
  category?: string | null
  sourceMedia?: Array<{ kind: string; url: string; sourcePageUrl?: string }>
}

function contentImage(item: SiteContent): string | null {
  return item.sourceMedia?.find((media) => media.kind === 'cover' || media.kind === 'landscape')?.url ?? null
}

function Body({ value }: { value?: string }) {
  return <div className="authored-prose space-y-4">{(value ?? '').split(/\n\s*\n/).map((part, index) => <p key={index} className="whitespace-pre-wrap">{part.replace(/^#{1,6}\s+/, '')}</p>)}</div>
}

export function SpecialCinemaPage() {
  const content = useApiResource('cinema-experiences', () =>
    listAllCatalogContent('service').then((data) => (data as SiteContent[]).filter((item) => item.category === 'experience')),
  )
  const venues = useApiResource('special-venues', async () => {
    const [venues, profiles] = await Promise.all([listAllVenues(), listAllCatalogContent('service')])
    const specialSlugs = new Set(profiles.filter(item => item.category === 'cinema-special').map(item => String(item.slug).replace(/^cinema-info-/, '')))
    return Promise.all(venues.filter(venue => specialSlugs.has(venue.slug)).map(async (venue) => (await publicApi.cinema.getVenue(venue.slug)).data))
  })
  const experiences = content.data ?? []
  return (
    <div className="container-page py-10 text-black">
      <h1 className="text-center text-[32px] font-semibold">RẠP ĐẶC BIỆT</h1>
      <ApiResourceMessage state={venues} isEmpty={venues.status === 'ready' && venues.data.length === 0} />
      {venues.status === 'ready' && <section aria-label="Rạp đặc biệt" className="my-8 grid gap-5 md:grid-cols-3">
        {venues.data.map((venue) => (
          <Link key={venue.slug} to={'/cinemas/' + venue.slug} className="block rounded border p-4">
            {venue.gallery[0] && <img src={venue.gallery[0].url} alt={venue.name} className="aspect-[4/3] w-full rounded object-cover" />}
            <h2 className="mt-3 text-2xl">{venue.name}</h2>
            <p className="mt-1 leading-6">{venue.address}</p>
            {venue.facilities.length > 0 && <p className="mt-2 text-sm text-muted">{venue.facilities.map((item) => String(item.name)).join(' · ')}</p>}
          </Link>
        ))}
      </section>}
      <section className="py-10">
        <h2 className="mb-8 text-center text-[28px] font-semibold">TRẢI NGHIỆM TẠI RẠP</h2>
        <ApiResourceMessage state={content} isEmpty={content.status === 'ready' && experiences.length === 0} empty="Chưa có trải nghiệm rạp được công bố." />
        <div className="grid gap-5 md:grid-cols-3">
          {experiences.map((item) => <Link key={item.slug} to={'/amenities/' + item.slug} className="overflow-hidden rounded border">
            {contentImage(item) ? <img src={contentImage(item)!} alt={item.title} className="aspect-video w-full object-cover" /> : <div className="grid aspect-video place-items-center bg-gray-100 p-4 text-center font-semibold">{item.title}</div>}
            <div className="p-4"><h3 className="text-xl">{item.title}</h3>{item.summary && <p className="mt-2 text-sm leading-6 text-muted">{item.summary}</p>}</div>
          </Link>)}
        </div>
      </section>
    </div>
  )
}

export function AmenityDetailPage({ slug }: { slug: string }) {
  const detail = useApiResource('experience:' + slug, () =>
    publicApi.catalog.getContent('service', slug).then(({ data }) => data as SiteContent),
  )
  const list = useApiResource('cinema-experiences', () =>
    listAllCatalogContent('service').then((data) => (data as SiteContent[]).filter((item) => item.category === 'experience' && item.slug !== slug)),
  )
  const item = detail.data
  return (
    <div className="container-page py-12 text-black">
      <nav className="mb-6 text-sm text-muted"><Link to="/special-cinemas">Rạp đặc biệt</Link> / {item?.title ?? 'Trải nghiệm'}</nav>
      <ApiResourceMessage state={detail} />
      {item && <>
        <h1 className="mb-6 text-center text-[32px] font-semibold">{item.title}</h1>
        {contentImage(item) && <img src={contentImage(item)!} alt={item.title} className="mx-auto mb-8 max-h-[540px] w-full rounded-xl object-cover" />}
        {item.summary && <p className="mx-auto mb-6 max-w-4xl text-lg leading-8">{item.summary}</p>}
        <Body value={item.bodyMarkdown} />
        {item.sourceUrl && <p className="mt-6 text-sm">Nguồn: <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="underline">Galaxy Cinema</a></p>}
      </>}
      {list.status === 'ready' && list.data.length > 0 && <section className="my-12">
        <h2 className="mb-6 text-2xl font-semibold">Trải nghiệm khác</h2>
        <div className="grid gap-5 sm:grid-cols-3">{list.data.map((other) => <Link key={other.slug} to={'/amenities/' + other.slug} className="rounded border p-5"><h3 className="font-semibold">{other.title}</h3>{other.summary && <p className="mt-2 text-sm text-muted">{other.summary}</p>}</Link>)}</div>
      </section>}
      <Link to="/booking" className="mx-auto my-10 block w-fit rounded bg-brand px-12 py-3 text-white">Đặt vé ngay</Link>
    </div>
  )
}

export function U22Page() {
  const promo = useApiResource('u22-program', () =>
    publicApi.catalog.getContent('article', 'cineg-u22').then(({ data }) => data as SiteContent),
  )
  const item = promo.data
  return (
    <main className="container-page py-12">
      <nav className="mb-6 text-sm text-muted"><Link to="/promotions">Ưu đãi</Link> / {item?.title ?? 'CineG'}</nav>
      <ApiResourceMessage state={promo} />
      {item && <>
        <h1 className="mb-4 text-3xl font-semibold">{item.title}</h1>
        {item.summary && <p className="mb-7 max-w-3xl text-lg leading-8">{item.summary}</p>}
        {contentImage(item) && <img src={contentImage(item)!} alt={item.title} className="mb-8 w-full rounded-xl object-cover" />}
        <Body value={item.bodyMarkdown} />
        {item.sourceUrl && <p className="mt-6 text-sm">Nguồn: <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="underline">Galaxy Cinema</a></p>}
      </>}
      <Link to="/promotions/cineg-u22" className="mt-8 inline-block rounded bg-brand px-6 py-3 text-white">Xem ưu đãi CineG</Link>
    </main>
  )
}
