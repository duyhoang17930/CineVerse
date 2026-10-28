import { Link } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import { SocialActions } from './catalog-pages'
import { directorEntries } from '../fixtures/library'
import { jamesWanCredits, jamesWanPhotos, tranThanhCredits } from '../fixtures/people'
import { JamesWanBiography } from './articles/JamesWanBiography'
import { apiMode } from '../api/mode'
import { listCatalogPeople } from '../api/people'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'
export function PersonDetailPage({ slug }: { slug: string }) {
  return apiMode ? <ApiPersonDetailPage slug={slug} /> : <FixturePersonDetailPage slug={slug} />
}

function ApiPersonDetailPage({ slug }: { slug: string }) {
  const resource = useApiResource('catalog-person:' + slug, async () => {
    const [actors, directors] = await Promise.all([
      listCatalogPeople('cast'),
      listCatalogPeople('director'),
    ])
    return [...actors, ...directors].find((person) => person.slug === slug) ?? null
  })
  const person = resource.data
  return (
    <EditorialLayout>
      <nav className="mb-4 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / Nhân vật
      </nav>
      <ApiResourceMessage state={resource} />
      {resource.status === 'ready' && !person && (
        <p role="status" className="py-8">
          No published credit record was found for this person.
        </p>
      )}
      {person && (
        <>
          <h1 className="text-2xl font-semibold">{person.name}</h1>
          <p className="my-3 text-sm text-muted">Published film credits</p>
          <section className="mt-8 grid gap-5 sm:grid-cols-2">
            {person.movies.map((movie) => (
              <article key={movie.slug} className="flex gap-3">
                <Link to={'/movies/' + movie.slug} className="w-32 shrink-0">
                  {movie.poster ? (
                    <img
                      src={movie.poster}
                      alt=""
                      className="aspect-[3/2] w-full rounded object-cover"
                    />
                  ) : (
                    <div className="grid aspect-[3/2] place-items-center rounded bg-gray-100 text-xs">
                      Artwork unavailable
                    </div>
                  )}
                </Link>
                <div>
                  <Link to={'/movies/' + movie.slug} className="text-sm font-semibold">
                    {movie.title}
                  </Link>
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </EditorialLayout>
  )
}

function FixturePersonDetailPage({ slug }: { slug: string }) {
  const [picture, setPicture] = useState<string | null>(null)
  const james = slug === 'james-wan'
  if (!james && slug !== 'tran-thanh')
    return (
      <EditorialLayout>
        <h1 className="section-title">Hồ sơ đang cập nhật</h1>
        <p className="my-6">Chưa có nội dung chi tiết cho nhân vật này.</p>
        <Link to="/people/actors">Danh sách diễn viên</Link>
      </EditorialLayout>
    )
  const title = james ? 'James Wan' : 'Trấn Thành'
  const films = james ? jamesWanCredits : tranThanhCredits
  return (
    <EditorialLayout>
      <section className="grid gap-5 sm:grid-cols-[256px_1fr]">
        <img
          src={
            '/assets/reference/' + (james ? 'james-wan-9e6f890e.webp' : 'tran-thanh-3cf35ead.webp')
          }
          alt={title}
          className="w-[256px] rounded"
        />
        <div>
          <nav className="mb-3 text-sm text-muted">
            <Link to="/">Trang chủ</Link> /{' '}
            <Link to={james ? '/people/directors' : '/people/actors'}>
              {james ? 'Đạo diễn' : 'Diễn viên'}
            </Link>{' '}
            / {title}
          </nav>
          <h1 className="text-2xl font-semibold">{title}</h1>
          <SocialActions views={james ? 69005 : 18355} share />
          <p className="my-4 text-sm leading-6">
            {james
              ? directorEntries[0].excerpt
              : 'Trấn Thành tên khai sinh Huỳnh Trấn Thành (sinh ngày 5 tháng 2 năm 1987) là một diễn viên hài, người dẫn chương trình, diễn viên lồng tiếng và diễn viên điện ảnh người Việt Nam.'}
          </p>
          <dl className="space-y-3 text-sm">
            <div>
              Ngày sinh: <span className="ml-3">{james ? '27/02/1977' : '05/02/1987'}</span>
            </div>
            <div>
              Chiều cao: <span className="ml-3">{james ? '168 cm' : 'Đang cập nhật'}</span>
            </div>
            <div>
              Quốc tịch: <span className="ml-3">{james ? 'Malaysia' : 'Việt Nam'}</span>
            </div>
          </dl>
        </div>
      </section>
      <section className="mt-10">
        <h2 className="section-title mb-6">Hình ảnh</h2>
        {james ? (
          <div className="grid grid-cols-4 gap-5">
            {jamesWanPhotos.map((image, i) => (
              <button
                key={image}
                onClick={() => setPicture(image)}
                aria-label={'Phóng to hình James Wan ' + (i + 1)}
              >
                <img
                  src={'/assets/reference/' + image}
                  alt={'James Wan ' + (i + 1)}
                  className="aspect-[3/2] w-full rounded object-cover"
                />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Đang cập nhật</p>
        )}
      </section>
      <section className="mt-10">
        <h2 className="section-title mb-6">Phim đã tham gia</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          {films.map((f) => (
            <article data-testid="film-credit" key={f.slug} className="flex gap-3">
              <Link to={'/movies/' + f.slug} className="w-32 shrink-0">
                {f.image ? (
                  <img
                    src={'/assets/reference/' + f.image}
                    alt={f.title}
                    className="aspect-[3/2] w-full rounded object-cover"
                  />
                ) : (
                  <div className="grid aspect-[3/2] place-items-center bg-gray-100 text-xs">
                    Ảnh đang cập nhật
                  </div>
                )}
              </Link>
              <div>
                <Link to={'/movies/' + f.slug} className="text-sm font-semibold">
                  {f.title}
                </Link>
                <p className="mt-1 text-xs text-muted">{f.role}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="mt-10">
        <h2 className="section-title mb-6">Tiểu sử</h2>
        {james ? <JamesWanBiography /> : <p className="text-sm text-muted">Đang cập nhật</p>}
      </section>
      {picture && (
        <Dialog title="Hình ảnh James Wan" onClose={() => setPicture(null)} wide>
          <img src={'/assets/reference/' + picture} alt="James Wan" className="w-full" />
        </Dialog>
      )}
    </EditorialLayout>
  )
}
