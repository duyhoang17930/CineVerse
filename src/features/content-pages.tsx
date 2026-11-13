import { useEffect, useState } from 'react'
import { Button, Link } from '../components'
import { publicApi } from '../api/public-api'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

export function MembershipPage({ tab }: { tab: string }) {
  return <ApiMembershipPage tab={tab} />
}

function ApiMembershipPage({ tab }: { tab: string }) {
  const memberCopy = useApiResource('membership-intro', () =>
    publicApi.catalog.getContent('service', 'membership-intro').then(({ data }) =>
      data as { title?: string; summary?: string | null },
    ),
  )
  const session = useApiResource('membership-session', () => publicApi.auth.session())
  const enabled = Boolean(session.data?.user)
  const userId = session.data?.user?.id ?? 'signed-out'
  const profile = useApiResource(
    'membership-profile:' + userId,
    () => publicApi.auth.profile(),
    enabled,
  )
  const membership = useApiResource(
    'membership-account:' + userId,
    () => publicApi.auth.membership(),
    enabled,
  )
  const consents = useApiResource(
    'membership-consents:' + userId,
    () => publicApi.auth.consents(),
    enabled,
  )
  const activeTab = ['rules', 'benefits', 'guide'].includes(tab) ? tab : 'rules'
  const [section, setSection] = useState<'account' | 'policy'>('policy')
  const copy = useApiResource(
    'membership-policy:' + activeTab,
    () =>
      publicApi.catalog.getContent('policy', 'membership-' + activeTab).then(({ data }) => data),
    section === 'policy',
  )
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    const refreshSession = () => session.retry()
    window.addEventListener('cine-auth-changed', refreshSession)
    return () => window.removeEventListener('cine-auth-changed', refreshSession)
  }, [session.retry])
  const membershipData = membership.data?.membership
  useEffect(() => setName(''), [userId])
  const policy = copy.data as { title?: string; bodyMarkdown?: string } | null
  return (
    <div className="bg-[#f8f8f8]">
      <div className="container-page grid gap-8 py-10 lg:gap-16 lg:grid-cols-[384px_minmax(0,1fr)]">
        <aside className="h-fit rounded bg-white p-6 shadow-lg">
          <ApiResourceMessage state={memberCopy} />
          {memberCopy.data?.title && <h1 className="my-5 text-center text-xl font-bold">{memberCopy.data.title}</h1>}
          {memberCopy.data?.summary && <p className="mb-5 text-center text-sm text-muted">{memberCopy.data.summary}</p>}
          <div className="my-6 flex justify-center gap-3">
            <Button onClick={() => window.dispatchEvent(new Event('cine-register'))}>
              Register
            </Button>
            <Button variant="outline" onClick={() => window.dispatchEvent(new Event('cine-login'))}>
              Sign in
            </Button>
          </div>
        </aside>
        <section className="min-w-0">
          <div className="mb-4 grid grid-cols-2 border-b border-gray-300">
            {[
              ['account', 'Account'],
              ['policy', 'Policy'],
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() => setSection(value as 'account' | 'policy')}
                className={
                  'border-b-2 py-3 text-center font-bold ' +
                  (section === value
                    ? 'border-[#034ea2] text-[#034ea2]'
                    : 'border-transparent text-muted')
                }
              >
                {label}
              </button>
            ))}
          </div>
          {section === 'account' ? (
            <div className="rounded bg-white p-6">
              {!enabled ? (
                <>
                  <ApiResourceMessage state={session} />
                  <p>Sign in to view your profile, membership balance and consent history.</p>
                  <button
                    className="mt-4 font-semibold text-brand"
                    onClick={() => window.dispatchEvent(new Event('cine-login'))}
                  >
                    Sign in
                  </button>
                </>
              ) : (
                <>
                  <ApiResourceMessage state={profile} />
                  <ApiResourceMessage state={membership} />
                  {profile.status === 'ready' && (
                    <form
                      className="mt-5 max-w-lg space-y-4"
                      onSubmit={async (event) => {
                        event.preventDefault()
                        setSaving(true)
                        setMessage('')
                        try {
                          const result = await publicApi.auth.updateProfile(
                            name || profile.data.profile.displayName || 'Member',
                          )
                          setName(result.profile.displayName || '')
                          setMessage('Profile saved.')
                        } catch (cause) {
                          setMessage(
                            cause instanceof Error ? cause.message : 'Profile could not be saved.',
                          )
                        } finally {
                          setSaving(false)
                        }
                      }}
                    >
                      <label className="ui-label">
                        Display name
                        <input
                          className="ui-input mt-2"
                          value={name || profile.data.profile.displayName || ''}
                          onChange={(event) => setName(event.target.value)}
                          required
                          maxLength={80}
                        />
                      </label>
                      <Button type="submit" disabled={saving}>
                        {saving ? 'Savingâ€¦' : 'Save profile'}
                      </Button>
                    </form>
                  )}
                  {membership.status === 'ready' && (
                    <dl className="mt-6 flex flex-wrap gap-8 rounded bg-blue-50 p-4 text-sm">
                      <div>
                        <dt className="text-muted">Membership</dt>
                        <dd className="font-semibold">
                          {String(membershipData?.status ?? 'unknown')}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Stars balance</dt>
                        <dd className="font-semibold">
                          {String(membershipData?.starsBalance ?? '0')}
                        </dd>
                      </div>
                    </dl>
                  )}
                  <ApiResourceMessage state={consents} />
                  {consents.status === 'ready' && (
                    <section className="mt-6">
                      <h2 className="font-semibold">Consent history</h2>
                      {consents.data.consents.length ? (
                        <ul className="mt-2 space-y-2 text-sm">
                          {consents.data.consents.map((consent, index) => (
                            <li key={index}>
                              {String(consent.purpose)} Â· {String(consent.policyVersion)} Â·{' '}
                              {String(consent.accepted)}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-sm text-muted">No consent records are available.</p>
                      )}
                    </section>
                  )}
                </>
              )}
            </div>
          ) : (
            <article className="member-policy rounded bg-white p-5 sm:p-7">
              <nav aria-label="Membership policy" className="mb-6 flex justify-evenly gap-2">
                {[
                  ['rules', 'Thá»ƒ lá»‡'],
                  ['benefits', 'Quyá»n lá»£i'],
                  ['guide', 'HÆ°á»›ng dáº«n'],
                ].map(([value, label]) => (
                  <Link
                    key={value}
                    to={'/membership/' + value}
                    className={
                      'rounded-full px-4 py-2 text-sm font-bold ' +
                      (value === activeTab ? 'bg-[#034ea2] text-white' : 'text-muted')
                    }
                  >
                    {label}
                  </Link>
                ))}
              </nav>
              <ApiResourceMessage state={copy} />
              {copy.status === 'ready' && (
                <>
                  <h2 className="mb-4 text-lg font-semibold">{policy?.title}</h2>
                  <div className="policy-copy space-y-4">
                    {(policy?.bodyMarkdown || '')
                      .split(/\n\s*\n/)
                      .filter(Boolean)
                      .map((part, index) => (
                        <p key={index} className="whitespace-pre-wrap">
                          {part.replace(/^#{1,6}\s+/, '')}
                        </p>
                      ))}
                  </div>
                </>
              )}
            </article>
          )}
          {message && (
            <p role="status" className="mt-4 text-sm">
              {message}
            </p>
          )}
        </section>
      </div>
    </div>
  )
}

export { StaticPage } from './policy-page'
export { SupportPage } from './support-pages'
export { ArticleDetailPage } from './article-page'
export { PersonDetailPage } from './people-page'
