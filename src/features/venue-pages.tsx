import { useRef, useState, type ReactNode } from 'react'
import { Link } from '../components'
import { publicApi } from '../api/public-api'
import { listAllCatalogContent, listAllVenues } from '../api/catalog-data'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'
import { CinemaContentBody, coverImage, mediaUrls, splitAttribution, type CinemaContent } from './cinema-content'

type SiteContent = CinemaContent

function contentImage(item: SiteContent): string | null {
  return coverImage(item)
}

function Body({ value }: { value?: string }) {
  return <div className="authored-prose space-y-4">{(value ?? '').split(/\n\s*\n/).map((part, index) => <p key={index} className="whitespace-pre-wrap">{part.replace(/^#{1,6}\s+/, '')}</p>)}</div>
}

const experienceGroups = [
  ['experience-technology', 'Trải nghiệm công nghệ'],
  ['experience-style', 'Trải nghiệm phong cách'],
  ['experience-amenity', 'Trải nghiệm tiện ích'],
] as const

const isExperience = (item: SiteContent) => typeof item.category === 'string' && item.category.startsWith('experience')

function loadServiceContent(): Promise<SiteContent[]> {
  return listAllCatalogContent('service').then((data) => data as SiteContent[])
}

async function loadSpecialVenues() {
  const [content, published] = await Promise.all([loadServiceContent(), listAllVenues()])
  const publishedSlugs = new Set(published.map((venue) => venue.slug))
  const profiles = content.filter((item) => item.category === 'cinema-special')
  return Promise.all(profiles
    .filter((profile) => publishedSlugs.has(profile.slug.replace(/^cinema-info-/, '')))
    .map(async (profile) => ({
      profile,
      venue: (await publicApi.cinema.getVenue(profile.slug.replace(/^cinema-info-/, ''))).data,
    })))
}

export function SpecialCinemaPage() {
  const content = useApiResource('cinema-experiences', () => loadServiceContent().then((data) => data.filter(isExperience)))
  const venues = useApiResource('special-venues', loadSpecialVenues)
  const experiences = content.data ?? []
  return (
    <div className="container-page py-10 text-black md:py-14">
      <h1 className="text-center text-[28px] font-semibold uppercase md:text-[32px]">Rạp đặc biệt</h1>
      <ApiResourceMessage state={venues} isEmpty={venues.status === 'ready' && venues.data.length === 0} empty="Chưa có rạp đặc biệt được công bố." />
      {venues.status === 'ready' && venues.data.length > 0 && <CardRail label="Danh sách rạp đặc biệt">
        {venues.data.map(({ venue, profile }) => {
          const image = coverImage(profile) ?? venue.gallery[0]?.url
          return <Link key={venue.slug} to={'/special-cinemas/' + venue.slug} className="group block w-[82%] shrink-0 snap-start sm:w-[calc((100%-20px)/2)] lg:w-[calc((100%-40px)/3)]">
            <span className="block aspect-[4/3] overflow-hidden rounded-lg bg-gray-100">
              {image && <img src={image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />}
            </span>
            <span className="mt-3 block text-[22px] leading-8 md:text-2xl">{venue.name}</span>
            <span className="mt-1 block leading-6">{venue.address}</span>
          </Link>
        })}
      </CardRail>}
      <ApiResourceMessage state={content} isEmpty={content.status === 'ready' && experiences.length === 0} empty="Chưa có trải nghiệm rạp được công bố." />
      {experienceGroups.map(([category, title]) => {
        const items = experiences.filter((item) => item.category === category)
        return items.length > 0 && <section key={category} className="pt-12 md:pt-16" aria-labelledby={category}>
          <h2 id={category} className="mb-8 text-center text-2xl font-semibold uppercase md:text-[32px]">{title}</h2>
          <div className="grid gap-5 md:grid-cols-2">{items.map((item) => <ExperienceCard key={item.slug} item={item} />)}</div>
        </section>
      })}
    </div>
  )
}

function ExperienceCard({ item, compact = false }: { item: SiteContent; compact?: boolean }) {
  const image = contentImage(item)
  const ratio = compact ? 'aspect-video' : 'aspect-[590/348]'
  return <Link to={'/amenities/' + item.slug} className="group relative block overflow-hidden rounded-lg bg-[#1d1d1d]">
    {image ? <img src={image} alt="" loading="lazy" className={'w-full object-cover transition duration-300 group-hover:scale-105 ' + ratio} />
      : <span className={'block ' + ratio} />}
    <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
    <span className={'absolute bottom-0 left-0 font-bold uppercase text-white drop-shadow ' + (compact ? 'p-5 text-lg' : 'p-5 text-2xl md:p-8 md:text-[32px]')}>{item.title}</span>
  </Link>
}

function CardRail({ label, children }: { label: string; children: ReactNode }) {
  const rail = useRef<HTMLDivElement>(null)
  const scroll = (direction: number) => rail.current?.scrollBy({ left: direction * rail.current.clientWidth, behavior: 'smooth' })
  return <section aria-label={label} className="relative my-8">
    <div ref={rail} className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 [scrollbar-width:thin]">{children}</div>
    <button type="button" className="gallery-arrow -left-2 top-[38%] hidden -translate-y-1/2 md:grid lg:-left-5" aria-label="Rạp trước" onClick={() => scroll(-1)}>‹</button>
    <button type="button" className="gallery-arrow -right-2 top-[38%] hidden -translate-y-1/2 md:grid lg:-right-5" aria-label="Rạp tiếp theo" onClick={() => scroll(1)}>›</button>
  </section>
}

function SlideCarousel({ images, label }: { images: readonly { src: string; alt: string }[]; label: string }) {
  const [active, setActive] = useState(0)
  if (!images.length) return null
  const current = images[Math.min(active, images.length - 1)]!
  const move = (delta: number) => setActive((active + delta + images.length) % images.length)
  return <section aria-label={label} aria-roledescription="carousel" className="relative mx-auto my-10 md:px-12">
    <img src={current.src} alt={current.alt} className="aspect-[1138/405] w-full rounded-2xl object-cover" />
    {images.length > 1 && <>
      <button type="button" onClick={() => move(-1)} aria-label="Ảnh trước" className="absolute left-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-3xl text-gray-500 md:left-0 md:bg-transparent">‹</button>
      <button type="button" onClick={() => move(1)} aria-label="Ảnh tiếp theo" className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-3xl text-gray-500 md:right-0 md:bg-transparent">›</button>
      <div className="absolute bottom-4 left-1/2 hidden -translate-x-1/2 flex-wrap justify-center gap-2 md:flex">
        {images.map((image, index) => <button key={image.src} type="button" aria-label={`Ảnh ${index + 1}`} aria-pressed={index === active} onClick={() => setActive(index)}
          className={'size-2.5 rounded-full border border-white ' + (index === active ? 'bg-white' : 'bg-white/30')} />)}
      </div>
    </>}
  </section>
}

export function SpecialCinemaDetailPage({ slug }: { slug: string }) {
  const venueApi = useApiResource('cinema-detail:' + slug, () => publicApi.cinema.getVenue(slug).then(({ data }) => data))
  const content = useApiResource('service-content-body', () => listAllCatalogContent('service', true).then((data) => data as SiteContent[]))
  if (venueApi.status !== 'ready') return <main className="container-page min-h-[50vh] py-12"><ApiResourceMessage state={venueApi} /></main>
  const venue = venueApi.data
  const profile = content.data?.find((item) => item.slug === 'cinema-info-' + slug)
  const facilities = new Set(venue.facilities.map((facility) => String(facility.slug)))
  const experiences = (content.data ?? []).filter((item) => isExperience(item) && facilities.has(item.slug))
  const images = mediaUrls(profile, 'still').map((src, index) => ({ src, alt: `${venue.name} - ảnh ${index + 1}` }))
  const description = splitAttribution(profile?.bodyMarkdown)
  return (
    <div className="container-page py-10 text-black md:py-14">
      <nav className="mb-6 text-sm text-muted"><Link to="/special-cinemas">Rạp đặc biệt</Link> / {venue.name}</nav>
      <h1 className="sr-only">{venue.name}</h1>
      <ApiResourceMessage state={content} />
      {experiences.length > 0 && <ul aria-label="Trải nghiệm tại rạp" className="flex flex-wrap justify-center gap-6 md:gap-8">
        {experiences.map((item) => <li key={item.slug}><Link to={'/amenities/' + item.slug} className="group block w-[120px] text-center md:w-[140px]">
          <span className="block aspect-square overflow-hidden rounded-xl bg-gray-100">{contentImage(item) && <img src={contentImage(item)!} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />}</span>
          <span className="mt-3 block text-xs font-semibold uppercase md:text-sm">{item.title}</span>
        </Link></li>)}
      </ul>}
      <SlideCarousel images={images} label={'Hình ảnh ' + venue.name} />
      <section aria-labelledby="special-description">
        <h2 id="special-description" className="mb-5 text-2xl uppercase">Mô tả</h2>
        {description.body ? <CinemaContentBody value={description.body} className="text-justify text-[15px] leading-7" />
          : content.status === 'ready' && <p className="text-sm text-muted">Thông tin rạp đang được cập nhật.</p>}
        {description.sources.length > 0 && <p className="mt-4 text-xs text-muted">Nguồn: <a href={description.sources.at(-1)} target="_blank" rel="noreferrer" className="underline">Galaxy Cinema</a></p>}
      </section>
      <div className="my-10 flex flex-col items-center gap-4">
        <Link to={'/booking?cinema=' + venue.slug} className="rounded bg-brand px-16 py-4 text-lg font-semibold uppercase text-white hover:bg-brand-dark md:text-xl">Đặt vé ngay</Link>
        <Link to={'/cinemas/' + venue.slug} className="text-sm text-[#034ea2] underline">Xem lịch chiếu và giá vé</Link>
      </div>
    </div>
  )
}

export function AmenityDetailPage({ slug }: { slug: string }) {
  const detail = useApiResource('experience:' + slug, () =>
    publicApi.catalog.getContent('service', slug).then(({ data }) => data as SiteContent),
  )
  const list = useApiResource('cinema-experiences', () => loadServiceContent().then((data) => data.filter(isExperience)))
  const item = detail.data
  const others = (list.data ?? []).filter((other) => other.slug !== slug && other.category !== 'experience')
  const images = item ? mediaUrls(item, 'still').map((src, index) => ({ src, alt: `${item.title} - ảnh ${index + 1}` })) : []
  const body = splitAttribution(item?.bodyMarkdown)
  return (
    <div className="container-page py-10 text-black md:py-12">
      <nav className="mb-6 text-sm text-muted"><Link to="/special-cinemas">Rạp đặc biệt</Link> / {item?.title ?? 'Trải nghiệm'}</nav>
      <ApiResourceMessage state={detail} />
      {item && <>
        <h1 className="mb-2 text-center text-[28px] font-semibold uppercase md:text-[32px]">{item.title}</h1>
        {images.length ? <SlideCarousel images={images} label={'Hình ảnh ' + item.title} />
          : contentImage(item) && <img src={contentImage(item)!} alt={item.title} className="mx-auto my-8 max-h-[540px] w-full rounded-2xl object-cover" />}
        {item.summary && !body.body && <p className="mx-auto mb-6 max-w-5xl text-lg leading-8">{item.summary}</p>}
        <CinemaContentBody value={body.body} className="mx-auto max-w-5xl text-justify text-[15px] leading-7" />
        {body.sources.length > 0 && <p className="mx-auto mt-4 max-w-5xl text-xs text-muted">Nguồn: <a href={body.sources[0]} target="_blank" rel="noreferrer" className="underline">Galaxy Cinema</a></p>}
      </>}
      {others.length > 0 && <section className="my-12">
        <h2 className="mb-6 text-2xl font-semibold uppercase">Trải nghiệm khác</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{others.map((other) => <ExperienceCard key={other.slug} item={other} compact />)}</div>
      </section>}
      <Link to="/booking" className="mx-auto my-10 block w-fit rounded bg-brand px-12 py-3 font-semibold uppercase text-white hover:bg-brand-dark">Đặt vé ngay</Link>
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
