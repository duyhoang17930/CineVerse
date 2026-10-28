import { useEffect, useState } from 'react'
import { Button, EmptyState, Link } from '../components'
import { RulesContent, BenefitsContent, GuideContent } from './membership/MemberPolicyContent'
import { apiMode } from '../api/mode'
import { publicApi } from '../api/public-api'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

export function MembershipPage({ tab }: { tab: string }) {
  return apiMode ? <ApiMembershipPage tab={tab} /> : <FixtureMembershipPage tab={tab} />
}

function ApiMembershipPage({ tab }: { tab: string }) {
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
          <img
            src="/assets/reference/camera-53468653.png"
            alt="Member account"
            className="mx-auto h-36 object-contain"
          />
          <h1 className="my-5 text-center text-xl font-bold">CineVerse member account</h1>
          <div className="my-6 flex justify-center gap-3">
            <Button onClick={() => window.dispatchEvent(new Event('cine-register'))}>
              Register
            </Button>
            <Button variant="outline" onClick={() => window.dispatchEvent(new Event('cine-login'))}>
              Sign in
            </Button>
          </div>
          <p className="border-t border-line py-4 text-sm">
            Account data and membership balances are loaded from the Identity service.
          </p>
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
                        {saving ? 'Saving…' : 'Save profile'}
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
                              {String(consent.purpose)} · {String(consent.policyVersion)} ·{' '}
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
                  ['rules', 'Thể lệ'],
                  ['benefits', 'Quyền lợi'],
                  ['guide', 'Hướng dẫn'],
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

function FixtureMembershipPage({ tab }: { tab: string }) {
  const [section, setSection] = useState('policy')
  const tabs = [
    { slug: 'rules', title: 'Thể lệ', id: 11 },
    { slug: 'benefits', title: 'Quyền lợi', id: 12 },
    { slug: 'guide', title: 'Hướng dẫn', id: 13 },
  ]
  const active = tabs.find((item) => item.slug === tab) || tabs[0]

  return (
    <div className="bg-[#f8f8f8]">
      <div className="container-page grid gap-8 py-10 lg:gap-16 lg:grid-cols-[384px_minmax(0,1fr)]">
        <aside className="h-fit rounded bg-white p-6 shadow-lg">
          <img
            src="/assets/reference/camera-53468653.png"
            alt="Thành viên Galaxy Cinema"
            className="mx-auto h-36 object-contain"
          />
          <h1 className="my-5 text-center text-xl font-bold">
            Đăng ký thành viên G-star
            <br />
            Nhận ngay ưu đãi!
          </h1>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            {[
              ['camera-182b900b.png', 'Tích điểm'],
              ['camera-29d42a07.png', 'Đổi quà'],
              ['camera-cefed58a.png', 'Ưu đãi đặc biệt'],
            ].map(([icon, label]) => (
              <div key={label}>
                <img
                  src={'/assets/reference/' + icon}
                  alt=""
                  className="mx-auto mb-3 h-9 object-contain"
                />
                {label}
              </div>
            ))}
          </div>
          <div className="my-6 flex justify-center gap-3">
            <Button onClick={() => window.dispatchEvent(new Event('cine-register'))}>
              Đăng ký
            </Button>
            <Button variant="outline" onClick={() => window.dispatchEvent(new Event('cine-login'))}>
              Đăng nhập
            </Button>
          </div>
          <a className="block border-t border-line py-4 text-sm" href="tel:19002224">
            HOTLINE hỗ trợ: <span className="text-[#034ea2]">19002224 (9:00–22:00)</span>
          </a>
          <a
            href="mailto:hotro@galaxystudio.vn"
            className="block border-t border-line py-4 text-sm"
          >
            Email: hotro@galaxystudio.vn
          </a>
          <Link to="/support" className="block border-t border-line pt-4 text-sm">
            Câu hỏi thường gặp →
          </Link>
        </aside>
        <section className="min-w-0">
          <div className="mb-4 grid grid-cols-2 border-b border-gray-300">
            {[
              ['notice', 'Thông báo'],
              ['policy', 'Chính sách'],
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() => setSection(value)}
                className={
                  'border-b-2 py-3 text-center font-bold ' +
                  (value === section
                    ? 'border-[#034ea2] text-[#034ea2]'
                    : 'border-transparent text-muted')
                }
              >
                {label}
              </button>
            ))}
          </div>
          {section === 'notice' ? (
            <div className="rounded bg-white p-6">
              <EmptyState
                title="Bạn chưa có thông báo mới"
                detail="Đăng nhập để xem thông báo và quà tặng dành riêng cho bạn."
                action={
                  <Button onClick={() => window.dispatchEvent(new Event('cine-login'))}>
                    Đăng nhập
                  </Button>
                }
              />
            </div>
          ) : (
            <article className="member-policy rounded bg-white p-5 sm:p-7">
              <nav aria-label="Chính sách thành viên" className="mb-6 flex justify-evenly gap-2">
                {tabs.map((item) => (
                  <Link
                    key={item.slug}
                    to={'/membership/' + item.slug}
                    className={
                      'rounded-full px-4 py-2 text-sm font-bold ' +
                      (item.slug === active.slug ? 'bg-[#034ea2] text-white' : 'text-muted')
                    }
                  >
                    {item.title}
                  </Link>
                ))}
              </nav>
              {active.slug === 'rules' ? (
                <RulesContent />
              ) : active.slug === 'benefits' ? (
                <BenefitsContent />
              ) : (
                <GuideContent />
              )}
            </article>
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
