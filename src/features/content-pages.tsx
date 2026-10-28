import { useState } from 'react'
import { Button, EmptyState, Link } from '../components'
import { RulesContent, BenefitsContent, GuideContent } from './membership/MemberPolicyContent'

export function MembershipPage({ tab }: { tab: string }) {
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
