import { publicApi } from '../api/public-api'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

type PublishedCopy = { title?: string; summary?: string | null; bodyMarkdown?: string; sourceUrl?: string | null }

function paragraphs(copy: PublishedCopy | null | undefined): string[] {
  return (copy?.bodyMarkdown ?? '').split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)
}

export function CinemaIntroduction() {
  const resource = useApiResource('home-introduction', () =>
    publicApi.catalog.getContent('service', 'home-introduction').then(({ data }) => data as PublishedCopy),
  )
  const copy = resource.data
  return (
    <section className="container-page space-y-5 py-12 text-sm leading-7 text-[#555]">
      <ApiResourceMessage state={resource} />
      {copy && (
        <>
          <h2 className="section-title mb-8">{copy.title}</h2>
          {paragraphs(copy).map((part, index) => (
            <p key={index}>{part.replace(/^#{1,6}\s+/, '')}</p>
          ))}
          {copy.sourceUrl && (
            <p><a className="text-brand underline" href={copy.sourceUrl} target="_blank" rel="noreferrer">Nguồn CineVerse Cinema</a></p>
          )}
        </>
      )}
    </section>
  )
}

export function AppDownloadSection() {
  const resource = useApiResource('app-download-content', () =>
    publicApi.catalog.getContent('service', 'app-download').then(({ data }) => data as PublishedCopy),
  )
  const copy = resource.data
  if (!copy) return <ApiResourceMessage state={resource} />
  return (
    <section className="app-download">
      <div className="container-page py-10">
        <h2 className="mb-5 text-3xl">{copy.title}</h2>
        {copy.summary && <p className="mb-6 max-w-2xl text-sm leading-6">{copy.summary}</p>}
        <div className="space-y-4 text-sm leading-7">
          {paragraphs(copy).map((part, index) => <p key={index}>{part.replace(/^#{1,6}\s+/, '')}</p>)}
        </div>
        {copy.sourceUrl && (
          <a className="mt-6 inline-block rounded bg-brand px-5 py-3 text-white" href={copy.sourceUrl} target="_blank" rel="noreferrer">
            Mở trang ứng dụng CineVerse Cinema
          </a>
        )}
      </div>
    </section>
  )
}
