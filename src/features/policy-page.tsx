import { Breadcrumbs } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
import { SocialActions } from './catalog-pages'
import { PrivacyContent } from './policies/PrivacyContent'
import { TermsContent } from './policies/TermsContent'
import { OperationContent } from './policies/OperationContent'
import { AboutContent } from './policies/AboutContent'
export function StaticPage({ kind }: { kind: 'about' | 'terms' | 'operation' | 'privacy' }) {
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
