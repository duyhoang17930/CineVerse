import { useMemo, useState } from 'react'
import { Link } from '../components'
import { listAllCatalogContent } from '../api/catalog-data'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

type Career = { slug: string; title: string; summary?: string | null; sourceUrl?: string | null }

function meta(item: Career): [string, string, string] {
  const parts = (item.summary ?? '').split(' · ')
  return [parts[0] ?? '', parts[1] ?? '', parts[2] ?? '']
}

export function CareersPage() {
  const [query, setQuery] = useState('')
  const [city, setCity] = useState('')
  const [category, setCategory] = useState('')
  const [type, setType] = useState('')
  const resource = useApiResource('published-careers', () =>
    listAllCatalogContent('service').then((data) =>
      (data as Career[]).filter((item) => item.summary && item.title && (item as Career & { category?: string }).category === 'career'),
    ),
  )
  const jobs = resource.data ?? []
  const cities = useMemo(() => [...new Set(jobs.map((item) => meta(item)[0]).filter(Boolean))], [jobs])
  const types = useMemo(() => [...new Set(jobs.map((item) => meta(item)[1]).filter(Boolean))], [jobs])
  const categories = useMemo(() => [...new Set(jobs.map((item) => meta(item)[2]).filter(Boolean))], [jobs])
  const visible = jobs.filter((item) => {
    const [jobCity, jobType, jobCategory] = meta(item)
    return item.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()) &&
      (!city || city === jobCity) && (!type || type === jobType) && (!category || category === jobCategory)
  })

  return (
    <div className="min-h-screen bg-[#f1f1f1] text-[#444]">
      <header className="bg-white">
        <div className="mx-auto flex max-w-[1170px] flex-wrap items-center justify-between gap-5 px-4 py-3">
          <Link to="/" aria-label="Về CineVerse Cinema"><span className="text-xl font-bold">CineVerse Cinema</span></Link>
          <nav className="flex flex-wrap gap-6 text-sm font-semibold sm:gap-12">
            <a href="#jobs">Jobs</a><Link to="/feedback">Feedback</Link><Link to="/feedback">Contact Us</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1170px] px-4 py-10">
        <section id="jobs" className="rounded bg-white p-4 sm:p-9">
          <h1 className="mb-6 text-center text-xl font-semibold">Vị trí đang tuyển</h1>
          <form onSubmit={(event) => event.preventDefault()} className="grid gap-3 bg-[#999] p-4 md:grid-cols-4">
            <input aria-label="Từ khóa công việc" placeholder="Nhập từ khóa" value={query} onChange={(event) => setQuery(event.target.value)} className="ui-input" />
            <select aria-label="Vị trí" value={city} onChange={(event) => setCity(event.target.value)} className="ui-input"><option value="">Tất cả khu vực</option>{cities.map((item) => <option key={item}>{item}</option>)}</select>
            <select aria-label="Ngành nghề" value={category} onChange={(event) => setCategory(event.target.value)} className="ui-input"><option value="">Tất cả ngành nghề</option>{categories.map((item) => <option key={item}>{item}</option>)}</select>
            <select aria-label="Loại công việc" value={type} onChange={(event) => setType(event.target.value)} className="ui-input"><option value="">Tất cả loại hình</option>{types.map((item) => <option key={item}>{item}</option>)}</select>
          </form>
          <ApiResourceMessage state={resource} isEmpty={resource.status === 'ready' && jobs.length === 0} empty="CineVerse Cinema chưa công bố vị trí tuyển dụng." />
          {resource.status === 'ready' && visible.map((item) => {
            const [jobCity, jobType, jobCategory] = meta(item)
            return (
              <article data-testid="career-job" key={item.slug} className="flex flex-wrap items-center justify-between gap-4 border-b px-3 py-7">
                <div><h2 className="font-semibold">{item.title}</h2><p className="mt-3 text-sm text-gray-500">{[jobCity, jobCategory].filter(Boolean).join(' · ')}</p>{item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-brand underline">Xem yêu cầu và ứng tuyển</a>}</div>
                {jobType && <span className="rounded border border-[#2ba656] px-4 py-2 text-xs text-[#2ba656]">{jobType}</span>}
              </article>
            )
          })}
          {resource.status === 'ready' && jobs.length > 0 && visible.length === 0 && <p role="status" className="py-12 text-center">Không có vị trí phù hợp.</p>}
        </section>
      </main>
    </div>
  )
}
