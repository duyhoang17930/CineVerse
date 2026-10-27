import { useState } from 'react'
import { Link } from '../components'
import { reference, Gallery, EditorialContent, ContentLayout, Dialog } from './reference'

const venues = [
  { slug: 'parc-mall', name: 'Galaxy Parc Mall', index: 28 },
  { slug: 'boulevard-lounge', name: 'Boulevard Lounge', index: 29 },
  { slug: 'cine-de-play', name: 'Cine de Play', index: 30 },
  { slug: 'cinemunch-eatery', name: 'Cinemunch Eatery', index: 31 },
  { slug: 'didim-playground', name: 'Didim Playground', index: 32 },
]
export function SpecialCinemaPage() {
  const data = reference(27)
  const [experience, setExperience] = useState<{ alt: string; src: string } | null>(null)
  return (
    <div className="container-page py-10">
      <h1 className="section-title">Rạp đặc biệt</h1>
      <div className="my-8 grid gap-6 md:grid-cols-2">
        {venues.map((v) => (
          <Link
            key={v.slug}
            to={'/amenities/' + v.slug}
            className="overflow-hidden rounded border border-line"
          >
            <img
              src={reference(v.index).media.find((m) => / - \d+$/.test(m.alt))?.src}
              alt={v.name}
              className="aspect-video w-full object-cover"
            />
            <h2 className="p-5 text-xl font-bold">{v.name}</h2>
          </Link>
        ))}
      </div>
      <h2 className="section-title">Công nghệ & không gian trải nghiệm</h2>
      <div className="my-8 grid grid-cols-2 gap-5 md:grid-cols-3">
        {data.media.slice(13, 24).map((item) => (
          <button
            key={item.alt}
            onClick={() => setExperience(item)}
            className="overflow-hidden rounded border border-line text-left"
          >
            <img src={item.src} alt={item.alt} className="aspect-video w-full object-cover" />
            <span className="block p-4 font-bold">{item.alt}</span>
          </button>
        ))}
      </div>
      <h2 className="section-title">Hệ thống rạp</h2>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {data.venues.map((v) => (
          <article key={v.name} className="rounded border p-5">
            <img
              src={data.media.find((m) => m.alt === v.name)?.src}
              alt=""
              className="mb-4 aspect-video w-full rounded object-cover"
            />
            <h3 className="font-bold">{v.name}</h3>
            <p className="mt-2 text-sm text-muted">{v.address}</p>
          </article>
        ))}
      </div>
      {experience && (
        <Dialog title={experience.alt} onClose={() => setExperience(null)} wide>
          <img src={experience.src} alt={experience.alt} className="w-full rounded" />
          <div className="mt-5 flex flex-wrap gap-4">
            <Link
              to={experience.alt.includes('IMAX') ? '/movies/imax' : '/booking'}
              className="text-brand"
            >
              Xem lịch chiếu →
            </Link>
            {venues
              .filter((v) => experience.alt.toLowerCase().includes(v.name.toLowerCase()))
              .map((v) => (
                <Link key={v.slug} to={'/amenities/' + v.slug} className="text-brand">
                  Khám phá {v.name} →
                </Link>
              ))}
          </div>
        </Dialog>
      )}
    </div>
  )
}
export function AmenityDetailPage({ slug }: { slug: string }) {
  const venue = venues.find((v) => v.slug === slug) || venues[0]
  const data = reference(venue.index)
  const [hall, setHall] = useState('Cinemunch Eatery')
  const images = data.media
    .filter((m) => / - \d+/.test(m.alt))
    .sort((a, b) => Number(a.alt.match(/\d+$/)?.[0]) - Number(b.alt.match(/\d+$/)?.[0]))
  return (
    <div className="container-page py-10">
      <nav className="mb-8 flex flex-wrap gap-5">
        {venues.map((v) => (
          <Link
            key={v.slug}
            to={'/amenities/' + v.slug}
            className={v === venue ? 'font-bold text-brand' : 'text-muted'}
          >
            {v.name}
          </Link>
        ))}
      </nav>
      <h1 className="section-title">{venue.name}</h1>
      <Gallery key={slug} title={venue.name} images={images} numbered />
      <p className="mx-auto my-8 max-w-4xl whitespace-pre-line text-center leading-8">
        {data.description}
      </p>
      {venue.index === 28 && (
        <div className="my-6">
          <label className="ui-label">
            Khám phá phòng chiếu
            <select className="ui-input" value={hall} onChange={(e) => setHall(e.target.value)}>
              {['Cinemunch Eatery', 'Cine de Kids', 'Cine de Play'].map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </label>
          <img
            className="mx-auto mt-5 max-h-96 object-contain"
            src={
              data.media.find((m) => m.alt.toLowerCase() === hall.toLowerCase())?.src ||
              images[0]?.src
            }
            alt={hall}
          />
        </div>
      )}
      <div className="my-8 grid gap-6 md:grid-cols-3">
        {data.benefits.map((b, i) => (
          <div key={i} className="rounded bg-orange-50 p-6 text-center leading-7">
            {b}
          </div>
        ))}
      </div>
      {data.documents.map((doc, i) => (
        <EditorialContent key={i} blocks={doc} />
      ))}
      <h2 className="section-title">Địa điểm trải nghiệm</h2>
      <div className="my-6 grid gap-5 md:grid-cols-2">
        {data.venues.map((v) => (
          <article key={v.name} className="border-b py-4">
            <h3 className="font-bold">{v.name}</h3>
            <p className="mt-2 text-sm text-muted">{v.address}</p>
            <Link to="/booking" className="mt-3 inline-block text-brand">
              Mua vé →
            </Link>
          </article>
        ))}
      </div>
    </div>
  )
}
export function U22Page() {
  const data = reference(9)
  return (
    <ContentLayout>
      <h1 className="section-title">Cine chào U22</h1>
      {data.media
        .filter((m) => /U22/i.test(m.alt))
        .map((m) => (
          <img key={m.src} src={m.src} alt={m.alt} className="my-6 w-full" />
        ))}
      {data.documents.map((d, i) => (
        <EditorialContent key={i} blocks={d} />
      ))}
    </ContentLayout>
  )
}
