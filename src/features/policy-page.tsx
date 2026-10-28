import { Breadcrumbs } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import { SocialActions } from './catalog-pages'
import { PrivacyContent } from './policies/PrivacyContent'
import { TermsContent } from './policies/TermsContent'
import { OperationContent } from './policies/OperationContent'
import { AboutContent } from './policies/AboutContent'
import { apiMode } from '../api/mode'
import { publicApi } from '../api/public-api'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'
export function StaticPage({ kind }: { kind: 'about' | 'terms' | 'operation' | 'privacy' }) {
  return apiMode ? <ApiStaticPage kind={kind} /> : <FixtureStaticPage kind={kind} />
}

function ApiStaticPage({ kind }: { kind: 'about' | 'terms' | 'operation' | 'privacy' }) {
  const title = {
    about: 'Về chúng tôi',
    terms: 'Thoả thuận sử dụng',
    operation: 'Quy chế hoạt động',
    privacy: 'Chính sách bảo mật',
  }[kind]
  const contentKind = kind === 'about' ? 'service' : 'policy'
  const resource = useApiResource('published-copy:' + kind, () =>
    publicApi.catalog.getContent(contentKind, kind).then(({ data }) => data),
  )
  const content = resource.data as { title?: string; bodyMarkdown?: string } | null
  const paragraphs = (content?.bodyMarkdown || '')
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
  return (
    <EditorialLayout>
      <Breadcrumbs items={[title]} />
      <h1 className="mb-3 text-xl font-semibold">{content?.title || title}</h1>
      <ApiResourceMessage state={resource} />
      {resource.status === 'ready' && (
        <div className="policy-copy space-y-4">
          {paragraphs.length ? (
            paragraphs.map((paragraph, index) => (
              <p key={index} className="whitespace-pre-wrap">
                {paragraph.replace(/^#{1,6}\s+/, '')}
              </p>
            ))
          ) : (
            <p role="status">No approved published copy is available yet.</p>
          )}
        </div>
      )}
    </EditorialLayout>
  )
}

function FixtureStaticPage({ kind }: { kind: 'about' | 'terms' | 'operation' | 'privacy' }) {
  const title = {
    about: 'Về chúng tôi',
    terms: 'Thoả thuận sử dụng',
    operation: 'Quy chế hoạt động',
    privacy: 'Chính sách bảo mật',
  }[kind]
  return (
    <EditorialLayout>
      <Breadcrumbs items={[title]} />
      <h1 className="mb-3 text-xl font-semibold">{title}</h1>
      <SocialActions
        views={{ privacy: 39949, operation: 53453, terms: 43574, about: 88878 }[kind]}
        share
      />
      <div className="policy-copy">
        {kind === 'about' ? (
          <AboutContent />
        ) : kind === 'terms' ? (
          <TermsContent />
        ) : kind === 'operation' ? (
          <OperationContent />
        ) : (
          <PrivacyContent />
        )}
      </div>
    </EditorialLayout>
  )
}
