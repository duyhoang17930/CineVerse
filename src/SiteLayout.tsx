import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from './components'
import { Header } from './features/SiteHeader'
import { Brand } from './components/Brand'
import { Dialog } from './components/Dialog'
import { listCatalogContentDetails } from './api/catalog-data'
import { useApiResource } from './api/use-resource'

type FooterContent = {
  slug: string
  title: string
  summary?: string | null
  bodyMarkdown?: string
  category?: string | null
}

export function CinemaFooter({ flush = false }: { flush?: boolean }) {
  const resource = useApiResource('site-footer', () =>
    listCatalogContentDetails('service', ['footer-navigation', 'footer-company', 'footer-social']) as Promise<FooterContent[]>,
  )
  const entries = resource.data ?? []
  const navigation = entries.filter((item) => item.category === 'footer-navigation')
  const groups = new Map<string, Array<[string, string]>>()
  for (const item of navigation) {
    const path = (item.bodyMarkdown ?? '').trim()
    if (!item.summary || !path.startsWith('/')) continue
    const group = groups.get(item.summary) ?? []
    group.push([item.title, path])
    groups.set(item.summary, group)
  }
  const company = entries.find((item) => item.category === 'footer-company')
  const social = entries.filter((item) => item.category === 'footer-social')
  // Tolerate authored "\n" escape sequences so they never render as literal text.
  const companyLines = (company?.bodyMarkdown ?? '').replace(/\\n/g, '\n').split(/\n\s*\n/).filter(Boolean)

  return (
    <footer className={(flush ? '' : 'mt-16 ') + 'bg-[#333] py-10 text-[#ccc]'}>
      <div className="container-page">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {[...groups.entries()].map(([title, links]) => (
            <section key={title}>
              <h2 className="mb-6 text-sm font-bold uppercase text-white">{title}</h2>
              <ul className="space-y-4 text-sm">
                {links.map(([label, to]) => (
                  <li key={to}>
                    <Link className="hover:text-brand" to={to}>{label}</Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <div className="space-y-6">
            <div className="flex"><Brand inverse /></div>
            <nav aria-label="Mạng xã hội" className="flex flex-wrap gap-4 text-sm">
              {social.map((item) => (
                <a key={item.slug} href={item.bodyMarkdown} target="_blank" rel="noreferrer" className="hover:text-brand">
                  {item.title}
                </a>
              ))}
            </nav>
            {company && (
              <div className="text-xs leading-6">
                <h2 className="text-base font-semibold">{company.title}</h2>
                {companyLines.map((line, index) => <p key={index}>{line}</p>)}
              </div>
            )}
          </div>
        </div>
      </div>
    </footer>
  )
}

export function BookingHeader() {
  const [cancel, setCancel] = useState(false)
  const navigate = useNavigate()
  return (
    <>
      <header className="border-b border-line bg-white">
        <div className="container-page flex min-h-20 items-center justify-between">
          <Brand />
          <button className="text-sm text-muted" onClick={() => setCancel(true)}>
            Huỷ giao dịch <span className="ml-4 text-xl">×</span>
          </button>
        </div>
      </header>
      {cancel && (
        <Dialog title="Huỷ giao dịch?" onClose={() => setCancel(false)}>
          <p className="mb-6">Bạn có muốn huỷ lựa chọn và quay về trang chủ?</p>
          <div className="flex justify-end gap-4">
            <button onClick={() => setCancel(false)}>Tiếp tục đặt vé</button>
            <button
              className="rounded bg-brand px-5 py-3 text-white"
              onClick={() => {
                sessionStorage.removeItem('cine-booking')
                navigate('/')
              }}
            >
              Huỷ giao dịch
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
export function SiteLayout({ path, children }: { path: string; children: ReactNode }) {
  const step = new URLSearchParams(window.location.search).get('step')
  const compact = path === '/booking' && (step === 'concessions' || step === 'payment')
  return (
    <div className="min-h-screen bg-white text-ink">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:block focus:p-3">
        Chuyển đến nội dung
      </a>
      {compact ? <BookingHeader /> : <Header path={path} />}
      <main
        id="main-content"
        className={path === '/search' || path === '/booking' ? 'min-h-0' : 'min-h-[65vh]'}
      >
        {children}
      </main>
      <CinemaFooter flush={path === '/booking'} />
    </div>
  )
}
