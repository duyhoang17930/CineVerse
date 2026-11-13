import { Link } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import { publicApi } from '../api/public-api'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

type PageCopy = { title?: string; bodyMarkdown?: string }

export function StaticPage({ kind }: { kind: 'about' | 'terms' | 'operation' | 'privacy' }) {
  const contentKind = kind === 'about' ? 'service' : 'policy'
  const resource = useApiResource('published-copy:' + kind, () =>
    publicApi.catalog.getContent(contentKind, kind).then(({ data }) => data as PageCopy),
  )
  const paragraphs = (resource.data?.bodyMarkdown ?? '')
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)

  return (
    <EditorialLayout>
      <nav className="mb-4 text-sm text-muted">
        <Link to="/">Trang chủ</Link>
        {resource.data?.title && <> / {resource.data.title}</>}
      </nav>
      {resource.data?.title && <h1 className="mb-3 text-xl font-semibold">{resource.data.title}</h1>}
      <ApiResourceMessage
        state={resource}
        isEmpty={resource.status === 'ready' && paragraphs.length === 0}
        empty="Chưa có nội dung được công bố."
      />
      {resource.status === 'ready' && paragraphs.length > 0 && (
        <div className="policy-copy space-y-4">
          {paragraphs.map((part, index) => (
            <p key={index} className="whitespace-pre-wrap">
              {part.replace(/^#{1,6}\s+/, '')}
            </p>
          ))}
        </div>
      )}
    </EditorialLayout>
  )
}
