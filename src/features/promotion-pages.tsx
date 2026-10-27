import { useState } from 'react'
import { Button, Link } from '../components'
import { routeSlug } from '../data'
import { ContentLayout, reference, EditorialContent } from './reference'
const offers = reference(22).media.slice(6, 15)
export function PromotionsPage() {
  const [query, setQuery] = useState('')
  return (
    <ContentLayout>
      <h1 className="section-title">Tin khuyến mãi</h1>
      <input
        className="ui-input my-6"
        aria-label="Tìm ưu đãi"
        placeholder="Tìm ưu đãi…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
        {offers
          .filter((o) => o.alt.toLowerCase().includes(query.toLowerCase()))
          .map((o, i) => (
            <Link
              key={o.src}
              to={'/promotions/' + (i === 0 ? 'mua-1-tang-1-bap-nuoc' : routeSlug(o.alt))}
            >
              <img src={o.src} alt={o.alt} className="aspect-[3/4] w-full rounded object-cover" />
              <h2 className="mt-3 text-sm font-bold">{o.alt}</h2>
            </Link>
          ))}
      </div>
    </ContentLayout>
  )
}
export function PromotionDetailPage({ slug }: { slug: string }) {
  const first = slug.startsWith('mua-1-tang-1')
  const offer = first ? offers[0] : offers.find((o) => routeSlug(o.alt) === slug)
  return (
    <ContentLayout>
      <h1 className="section-title mb-6">{offer?.alt || 'Ưu đãi tại rạp'}</h1>
      {first ? (
        <EditorialContent blocks={reference(26).documents[0] || []} />
      ) : (
        <>
          {offer && (
            <img src={offer.src} alt={offer.alt} className="mx-auto max-h-[700px] max-w-full" />
          )}
          <p className="my-6 text-sm">
            Vui lòng liên hệ rạp để biết điều kiện áp dụng của chương trình.
          </p>
        </>
      )}
      <Link to="/promotions" className="mt-6 inline-block text-brand">
        ← Tất cả khuyến mãi
      </Link>
    </ContentLayout>
  )
}
export function ServicesPage() {
  const [selected, setSelected] = useState('')
  return (
    <ContentLayout>
      <h1 className="section-title">Sale & Service</h1>
      <div className="my-8 grid gap-6 sm:grid-cols-2">
        {reference(19)
          .media.slice(6, 11)
          .map((m) => (
            <article key={m.src} className="border border-line">
              <img src={m.src} alt={m.alt} className="aspect-video w-full object-cover" />
              <div className="p-5">
                <h2 className="font-bold">{m.alt}</h2>
                <Button className="mt-4" variant="outline" onClick={() => setSelected(m.alt)}>
                  Liên hệ tư vấn
                </Button>
              </div>
            </article>
          ))}
      </div>
      {selected && (
        <section role="status" className="rounded bg-blue-50 p-6">
          <h2 className="font-bold">{selected}</h2>
          <p className="my-3 text-sm">
            Gửi nhu cầu của bạn qua biểu mẫu góp ý để chuẩn bị yêu cầu tư vấn.
          </p>
          <Link to="/feedback" className="text-brand">
            Mở biểu mẫu liên hệ →
          </Link>
        </section>
      )}
    </ContentLayout>
  )
}
