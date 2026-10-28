import { useState } from 'react'
import { Link } from '../components'
import { Gallery } from '../components/Gallery'
import { Dialog } from '../components/Dialog'
import {
  amenities,
  parcGallery,
  premiumStyles,
  premiumTechnology,
  premiumVenues,
} from '../fixtures/experiences'
import { cinemaDetails } from '../fixtures/cinemas'
import { homeMovies } from '../fixtures/movies'
import { CinemaIntroduction } from './home-content'
const asset = (name: string) => '/assets/reference/' + name
export function SpecialCinemaPage() {
  const [first, setFirst] = useState(5)
  const [experience, setExperience] = useState<{ name: string; image: string } | null>(null)
  return (
    <div className="container-page py-10 text-black">
      <h1 className="text-center text-[32px] font-semibold">RẠP ĐẶC BIỆT</h1>
      <section aria-label="Rạp đặc biệt" className="relative my-8">
        <div className="grid gap-5 md:grid-cols-3">
          {[0, 1, 2].map((offset) => {
            const v = premiumVenues[(first + offset) % premiumVenues.length]
            return (
              <Link
                key={v.slug}
                to={v.slug === 'parc-mall' ? '/amenities/parc-mall' : '/cinemas/' + v.slug}
                className="block"
              >
                <img
                  src={asset(v.image)}
                  alt={v.name}
                  className="aspect-[4/3] w-full rounded-lg object-cover"
                />
                <h2 className="mt-3 text-2xl">{v.name}</h2>
                <p className="mt-1 leading-6">{v.address}</p>
              </Link>
            )
          })}
        </div>
        <button
          className="gallery-arrow left-0"
          aria-label="Rạp trước"
          onClick={() => setFirst((first + 6) % 7)}
        >
          ‹
        </button>
        <button
          className="gallery-arrow right-0"
          aria-label="Rạp tiếp theo"
          onClick={() => setFirst((first + 1) % 7)}
        >
          ›
        </button>
      </section>
      {[
        { title: 'TRẢI NGHIỆM CÔNG NGHỆ', items: premiumTechnology },
        { title: 'TRẢI NGHIỆM PHONG CÁCH', items: premiumStyles },
      ].map((group) => (
        <section key={group.title} className="py-12">
          <h2 className="mb-10 text-center text-[32px] font-semibold">{group.title}</h2>
          <div
            className={
              'grid gap-5 ' + (group.items.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3')
            }
          >
            {group.items.map((item) => (
              <button key={item.name} onClick={() => setExperience(item)}>
                <img
                  src={asset(item.image)}
                  alt=""
                  className="aspect-video w-full rounded-lg object-cover"
                />
                <h3 className="mt-4 text-xl">{item.name}</h3>
              </button>
            ))}
          </div>
        </section>
      ))}
      <h2 className="mt-12 text-center text-[32px] font-semibold">TRẢI NGHIỆM TIỆN ÍCH</h2>
      <AmenityTabs />
      {experience && (
        <Dialog title={experience.name} onClose={() => setExperience(null)} wide>
          <img src={asset(experience.image)} alt={experience.name} className="w-full" />
          <Link
            to={experience.name.includes('IMAX') ? '/movies/imax' : '/special-cinemas'}
            onClick={() => setExperience(null)}
            className="mt-5 inline-block text-brand"
          >
            Khám phá hệ thống rạp →
          </Link>
        </Dialog>
      )}
    </div>
  )
}
function AmenityTabs({ active }: { active?: string }) {
  return (
    <nav
      aria-label="Trải nghiệm tiện ích"
      className="mx-auto my-12 grid max-w-[1040px] grid-cols-2 items-center gap-8 md:grid-cols-4"
    >
      {amenities.map((a) => (
        <Link
          key={a.slug}
          to={'/amenities/' + a.slug}
          aria-current={active === a.slug ? 'page' : undefined}
          className={'text-center ' + (active === a.slug ? 'font-semibold' : '')}
        >
          <img
            src={asset(a.image)}
            alt=""
            className={
              'mb-3 aspect-[1.2] w-full rounded-2xl object-cover ' +
              (active === a.slug ? '' : 'p-2')
            }
          />
          {a.name}
        </Link>
      ))}
    </nav>
  )
}
export function AmenityDetailPage({ slug }: { slug: string }) {
  const parc = slug === 'parc-mall'
  const venue = amenities.find((v) => v.slug === slug)
  const [hall, setHall] = useState('CINEMUNCH EATERY')
  if (!parc && !venue)
    return (
      <div className="container-page py-16">
        <h1>Trải nghiệm đang cập nhật</h1>
      </div>
    )
  const name = parc ? 'Galaxy Parc Mall' : venue!.name
  const images = parc ? parcGallery : venue!.gallery
  return (
    <div className="container-page experience-page py-12 text-black">
      <h1 className={parc ? 'sr-only' : 'text-center text-[32px] font-semibold'}>
        {parc ? name : 'TRẢI NGHIỆM TIỆN ÍCH'}
      </h1>
      {parc ? (
        <div
          role="tablist"
          aria-label="Khám phá phòng chiếu"
          className="mx-auto mb-10 grid max-w-3xl grid-cols-3 gap-6"
        >
          {[amenities[2], premiumStyles[4], amenities[1]].map((item) => (
            <button
              key={item.name}
              role="tab"
              aria-selected={hall === item.name}
              onClick={() => setHall(item.name)}
              className={hall === item.name ? 'font-bold' : ''}
            >
              <img
                src={asset(item.image)}
                alt=""
                className="mb-3 aspect-[1.2] w-full rounded-xl object-cover"
              />
              {item.name}
            </button>
          ))}
        </div>
      ) : (
        <AmenityTabs active={slug} />
      )}
      {parc && hall !== 'CINEMUNCH EATERY' && (
        <div className="mx-auto my-6 max-w-xl">
          <img
            src={asset(hall === 'CINE DE PLAY' ? amenities[1].image : premiumStyles[4].image)}
            alt={hall}
            className="w-full rounded-xl"
          />
        </div>
      )}
      <div className="mx-auto max-w-[1140px]">
        <Gallery
          key={slug}
          title={name}
          numbered
          initialIndex={
            slug === 'cine-de-play'
              ? 1
              : slug === 'cinemunch-eatery'
                ? 2
                : slug === 'didim-playground'
                  ? 3
                  : 0
          }
          images={images.map((src, i) => ({ src: asset(src), alt: name + ' - ' + (i + 1) }))}
        />
      </div>
      {!parc && (
        <section className="my-12">
          <h2 className="mb-7 text-2xl font-semibold">Cụm rạp</h2>
          <div className="grid gap-7 md:grid-cols-2">
            {venue!.venues.map((id) => {
              const v = premiumVenues.find((v) => v.slug === id)!
              return (
                <article key={id} data-testid="participating-venue">
                  <h3 className="mb-2 text-xl font-semibold">{v.name}</h3>
                  <p className="leading-7">{v.address}</p>
                </article>
              )
            })}
          </div>
        </section>
      )}
      <section className="my-12">
        <h2 className="mb-6 text-2xl font-semibold">Mô tả</h2>
        <div className="space-y-5 leading-8">
          {parc ? (
            <p>{premiumVenues[6].address}</p>
          ) : (
            venue!.description.map((p) => <p key={p}>{p}</p>)
          )}
        </div>
      </section>
      {!parc && (
        <section className="my-12">
          <h2 className="mb-6 text-2xl font-semibold">Tiện ích</h2>
          <div className="grid gap-10 md:grid-cols-3">
            {venue!.benefits.map((b) => (
              <article key={b.title} data-testid="amenity-benefit">
                <h3 className="mb-4 text-xl font-semibold">{b.title}</h3>
                <p className="leading-7">{b.body}</p>
              </article>
            ))}
          </div>
        </section>
      )}
      <Link
        to={'/booking' + (parc ? '?cinema=parc-mall' : '')}
        className="mx-auto my-10 block w-fit rounded bg-brand px-12 py-3 text-white"
      >
        Đặt vé ngay
      </Link>
    </div>
  )
}
export function U22Page() {
  const [city, setCity] = useState('TP Hồ Chí Minh')
  const [cinema, setCinema] = useState('nguyen-du')
  const [guide, setGuide] = useState(true)
  const [first, setFirst] = useState(0)
  return (
    <>
      <h1 className="sr-only">Cine chào U22</h1>
      <img src={asset('cine-chao-u22-1ab83f95.webp')} alt="Cine chào CineG" className="w-full" />
      {guide && (
        <button
          className="fixed inset-0 z-40 bg-black/60"
          aria-label="Đóng hướng dẫn khu vực"
          onClick={() => setGuide(false)}
        />
      )}
      <div className="mx-auto max-w-[1200px] px-4">
        <div
          className={'relative my-6 flex items-center gap-4 ' + (guide ? 'z-50' : '')}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setGuide(false)
          }}
        >
          {guide && (
            <button
              className="absolute -top-12 left-12 rounded-full bg-blue-800 px-7 py-2 text-sm font-bold text-white"
              onClick={() => setGuide(false)}
            >
              Chọn khu vực để bắt đầu
            </button>
          )}
          <div className="grid w-full grid-cols-2 overflow-hidden rounded-full border-2 border-yellow-400 bg-white">
            <select
              className="min-w-0 bg-white px-6 py-4 text-sm"
              aria-label="Khu vực U22"
              value={city}
              onFocus={() => setGuide(false)}
              onChange={(e) => {
                setCity(e.target.value)
                setCinema(cinemaDetails.find((c) => c.city === e.target.value)!.slug)
              }}
            >
              {['TP Hồ Chí Minh', 'Đà Nẵng'].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              className="min-w-0 border-l border-yellow-400 px-6 py-4 text-sm"
              aria-label="Rạp U22"
              value={cinema}
              onChange={(e) => {
                setCinema(e.target.value)
                setGuide(false)
              }}
            >
              {cinemaDetails
                .filter((c) => c.city === city)
                .map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>
          <button
            className="rounded-full border border-blue-500 bg-white px-2 text-blue-500"
            aria-label="Hướng dẫn chọn khu vực"
            onClick={() => setGuide(!guide)}
          >
            ?
          </button>
        </div>
        <p className="sr-only">Chọn rạp gần bạn để xem giá vé và suất chiếu U22.</p>
        <div className="my-12 grid gap-8 md:grid-cols-2">
          <section>
            <h2 className="mb-5 border-l-4 border-yellow-500 pl-3 text-3xl font-bold">Giá vé</h2>
            {cinema === 'nguyen-du' ? (
              <img
                src={asset('bang-gia-ve-xem-phim-u22-493499a4.jpg')}
                alt="Bảng giá vé xem phim U22"
                className="w-full"
              />
            ) : (
              <p className="rounded bg-gray-50 p-8">
                Bảng giá U22 tại rạp này đang cập nhật. Vui lòng liên hệ quầy vé.
              </p>
            )}
          </section>
          <section>
            <h2 className="mb-5 border-l-4 border-yellow-500 pl-3 text-3xl font-bold">
              Bắp Nước U22
            </h2>
            <img
              src={asset('combo-bap-nuoc-u22-vui-ve-3a45a8ea.webp')}
              alt="Combo bắp nước U22 vui vẻ"
              className="w-full"
            />
          </section>
        </div>
        <section className="space-y-4 text-sm leading-7">
          <h2 className="text-2xl font-bold">Điều kiện U22</h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>Áp dụng khách hàng thành viên từ 22 tuổi trở xuống.</li>
            <li>Giá vé U22 thay đổi tùy theo rạp phim và ngày mua trong tuần.</li>
            <li>Áp dụng tích điểm thành viên.</li>
            <li>
              <strong>Không áp dụng mua online.</strong>
            </li>
            <li>Không áp dụng các suất chiếu đặc biệt và suất chiếu sớm.</li>
            <li>Không áp dụng đồng thời với các chương trình khuyến mãi khác.</li>
            <li>
              Combo U22 cần mua trực tiếp tại quầy. Vui lòng xuất trình đồng thời giấy tờ tùy thân
              có ngày sinh hoặc vé U22 kèm thông tin thành viên hợp lệ (thẻ thành viên, app) khi mua
              combo.
            </li>
            <li>Mỗi khách hàng mua tối đa 01 Combo 1/ Combo 2 U22 mỗi lần.</li>
            <li>Trong mọi trường hợp, quyết định của Galaxy Cinema là quyết định cuối cùng.</li>
          </ul>
          <button
            onClick={() => window.dispatchEvent(new Event('cine-register'))}
            className="rounded bg-brand px-10 py-3 text-white"
          >
            Đăng ký ngay
          </button>
        </section>
        <section className="relative my-16">
          <h2 className="section-title mb-8">Phim đang chiếu</h2>
          <div className="grid grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => {
              const m = homeMovies[(first + i) % homeMovies.length]
              return (
                <Link key={m.slug} to={'/movies/' + m.slug}>
                  <img
                    src={m.artwork.poster!}
                    alt={m.title}
                    className="aspect-[2/3] w-full rounded object-cover"
                  />
                  <h3 className="mt-3 font-semibold">{m.title}</h3>
                </Link>
              )
            })}
          </div>
          <button
            className="gallery-arrow right-0"
            aria-label="Phim tiếp theo"
            onClick={() => setFirst((first + 1) % homeMovies.length)}
          >
            ›
          </button>
        </section>
      </div>
      <CinemaIntroduction />
    </>
  )
}
