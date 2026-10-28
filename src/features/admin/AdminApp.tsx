import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { PublicApiError } from '../../api/client'
import {
  readAdminSession,
  signInForAdmin,
  signOutFromAdmin,
  type AdminPermission,
  type AdminSession,
} from '../../api/admin'
import { apiMode } from '../../api/mode'
import { SupportWorkspace } from './SupportWorkspace'
import { CatalogWorkspace } from './CatalogWorkspace'
import { CatalogContentWorkspace } from './CatalogContentWorkspace'
import { CinemaVenueWorkspace } from './CinemaVenueWorkspace'
import { CinemaPlanningWorkspace } from './CinemaPlanningWorkspace'
import { RetailWorkspace } from './RetailWorkspace'
import { BookingOffersWorkspace } from './BookingOffersWorkspace'
import { PaymentsWorkspace } from './PaymentsWorkspace'

type AccessState = 'loading' | 'anonymous' | 'denied' | 'ready' | 'error'

const adminSections: Array<{
  label: string
  description: string
  permissions: AdminPermission[]
}> = [
  {
    label: 'Catalog and content',
    description: 'Movies, editorial pages, publication workflow, and media rights.',
    permissions: ['catalog.content.read'],
  },
  {
    label: 'Cinema operations',
    description: 'Venue details, contacts, auditoriums, and seat layout history.',
    permissions: ['cinema.venues.read', 'cinema.venues.manage'],
  },
  {
    label: 'Schedules and pricing',
    description: 'Session schedules, ticket classes, and versioned price rules.',
    permissions: ['cinema.sessions.read', 'cinema.pricing.read', 'cinema.pricing.manage'],
  },
  {
    label: 'Booking offers',
    description: 'Published concession prices and active promotions.',
    permissions: ['booking.offers.read', 'booking.offers.manage'],
  },
  {
    label: 'CineTag products',
    description: 'Published product records and current stock snapshots.',
    permissions: ['retail.catalog.read'],
  },
  {
    label: 'Payment review',
    description: 'Redacted payment attempt status and reconciliation signals.',
    permissions: ['payments.reconciliation.read'],
  },
  {
    label: 'Support cases',
    description: 'Customer feedback queue, case status, and staff notes.',
    permissions: ['support.cases.read'],
  },
]

export function AdminApp({ pathname }: { pathname: string }) {
  const [state, setState] = useState<AccessState>(apiMode ? 'loading' : 'error')
  const [session, setSession] = useState<AdminSession | null>(null)
  const [message, setMessage] = useState('')

  const loadSession = useCallback(async () => {
    try {
      const current = await readAdminSession()
      setSession(current)
      setState(current.permissions.length ? 'ready' : 'denied')
      setMessage('')
    } catch (error) {
      setSession(null)
      if (error instanceof PublicApiError && error.status === 401) {
        setState('anonymous')
        setMessage('')
      } else {
        setState('error')
        setMessage(
          error instanceof PublicApiError
            ? error.message
            : 'Staff access could not be checked. Try again shortly.',
        )
      }
    }
  }, [])

  useEffect(() => {
    if (!apiMode) return
    const onSessionExpired = () => {
      setSession(null)
      setState('anonymous')
      setMessage('Your staff session expired. Sign in again to continue.')
    }
    window.addEventListener('cineverse:admin-session-expired', onSessionExpired)
    void loadSession()
    return () => window.removeEventListener('cineverse:admin-session-expired', onSessionExpired)
  }, [loadSession])

  if (!apiMode) {
    return (
      <AdminMessage
        eyebrow="Staff workspace"
        title="Admin requires API mode"
        body="Set VITE_CINEVERSE_DATA_MODE=api and configure the public Gateway before opening the staff console."
      />
    )
  }

  if (state === 'loading') {
    return (
      <AdminMessage
        eyebrow="Staff workspace"
        title="Checking staff access"
        body="CineVerse is verifying this session and its current permissions."
        busy
      />
    )
  }

  if (state === 'anonymous') {
    return <AdminLogin onSignedIn={loadSession} notice={message} />
  }

  if (state === 'denied') {
    return (
      <AdminMessage
        eyebrow="Access restricted"
        title="This account has no admin permissions"
        body="Sign in with an account provisioned for CineVerse staff. If you believe access should be enabled, contact your administrator."
        notice={message}
        action={
          <button className="admin-button admin-button-secondary" onClick={() => void endSession()}>
            Sign out
          </button>
        }
      />
    )
  }

  if (state === 'error' || !session) {
    return (
      <AdminMessage
        eyebrow="Staff workspace"
        title="Admin is temporarily unavailable"
        body={message || 'Staff access could not be checked. Try again shortly.'}
        action={
          <button className="admin-button admin-button-primary" onClick={() => void loadSession()}>
            Try again
          </button>
        }
      />
    )
  }

  const visibleSections = adminSections.filter((section) =>
    section.permissions.some((permission) => session.permissions.includes(permission)),
  )
  const supportCaseId = pathname.match(/^\/admin\/support\/([0-9a-f-]+)$/i)?.[1]
  const isSupportArea = pathname === '/admin/support' || Boolean(supportCaseId)
  const canReadSupport = session.permissions.includes('support.cases.read')
  const movieRoute = pathname.match(/^\/admin\/catalog\/movies\/([0-9a-f-]+)(?:\/(edit))?$/i)
  const catalogMovieId = movieRoute?.[1]
  const catalogMovieEdit = movieRoute?.[2] === 'edit'
  const catalogMovieCreate = pathname === '/admin/catalog/movies/new'
  const isCatalogMovieArea =
    pathname === '/admin/catalog/movies' || Boolean(catalogMovieId) || catalogMovieCreate
  const contentRoute = pathname.match(/^\/admin\/catalog\/content\/([0-9a-f-]+)(?:\/(edit))?$/i)
  const catalogContentId = contentRoute?.[1]
  const catalogContentEdit = contentRoute?.[2] === 'edit'
  const catalogContentCreate = pathname === '/admin/catalog/content/new'
  const isCatalogContentArea =
    pathname === '/admin/catalog/content' || Boolean(catalogContentId) || catalogContentCreate
  const isCatalogArea = isCatalogMovieArea || isCatalogContentArea
  const canReadCatalog = session.permissions.includes('catalog.content.read')
  const canEditCatalog = session.permissions.includes('catalog.content.edit')
  const cinemaVenueId = pathname.match(/^\/admin\/cinema\/venues\/([0-9a-f-]+)$/i)?.[1]
  const isCinemaArea = pathname === '/admin/cinema/venues' || Boolean(cinemaVenueId)
  const canReadCinema =
    session.permissions.includes('cinema.venues.read') ||
    session.permissions.includes('cinema.venues.manage')
  const cinemaScheduleId = pathname.match(/^\/admin\/cinema\/schedules\/([0-9a-f-]+)$/i)?.[1]
  const isScheduleArea = pathname === '/admin/cinema/schedules' || Boolean(cinemaScheduleId)
  const isPricingArea = pathname === '/admin/cinema/pricing'
  const isCinemaPlanningArea = isScheduleArea || isPricingArea
  const canReadSchedules = session.permissions.includes('cinema.sessions.read')
  const canReadPricing =
    session.permissions.includes('cinema.pricing.read') ||
    session.permissions.includes('cinema.pricing.manage')
  const isOffersArea = pathname === '/admin/booking/offers'
  const canReadOffers =
    session.permissions.includes('booking.offers.read') ||
    session.permissions.includes('booking.offers.manage')
  const retailProductSlug = pathname.match(/^\/admin\/retail\/products\/([a-z0-9-]+)$/i)?.[1]
  const isRetailArea = pathname === '/admin/retail/products' || Boolean(retailProductSlug)
  const canReadRetail = session.permissions.includes('retail.catalog.read')
  const paymentAttemptId = pathname.match(/^\/admin\/payments\/attempts\/([0-9a-f-]+)$/i)?.[1]
  const isPaymentsArea = pathname === '/admin/payments/attempts' || Boolean(paymentAttemptId)
  const canReadPayments = session.permissions.includes('payments.reconciliation.read')
  const isWorkspaceArea =
    isSupportArea ||
    isCatalogArea ||
    isCinemaArea ||
    isCinemaPlanningArea ||
    isOffersArea ||
    isRetailArea ||
    isPaymentsArea

  if (isSupportArea && !canReadSupport) {
    return (
      <AdminMessage
        eyebrow="Access restricted"
        title="You cannot view support cases"
        body="Your current staff permissions do not include support case access."
        action={
          <a className="admin-button admin-button-secondary" href="/admin">
            Return to overview
          </a>
        }
      />
    )
  }

  if (isCatalogArea && !canReadCatalog) {
    return (
      <AdminMessage
        eyebrow="Access restricted"
        title="You cannot view catalog records"
        body="Your current staff permissions do not include Catalog access."
        action={
          <a className="admin-button admin-button-secondary" href="/admin">
            Return to overview
          </a>
        }
      />
    )
  }

  if (isCinemaArea && !canReadCinema) {
    return (
      <AdminMessage
        eyebrow="Access restricted"
        title="You cannot view cinema records"
        body="Your current staff permissions do not include venue access."
        action={
          <a className="admin-button admin-button-secondary" href="/admin">
            Return to overview
          </a>
        }
      />
    )
  }

  if (isScheduleArea && !canReadSchedules) {
    return (
      <AdminMessage
        eyebrow="Access restricted"
        title="You cannot view schedules"
        body="Your current staff permissions do not include session access."
        action={
          <a className="admin-button admin-button-secondary" href="/admin">
            Return to overview
          </a>
        }
      />
    )
  }

  if (isPricingArea && !canReadPricing) {
    return (
      <AdminMessage
        eyebrow="Access restricted"
        title="You cannot view ticket pricing"
        body="Your current staff permissions do not include pricing access."
        action={
          <a className="admin-button admin-button-secondary" href="/admin">
            Return to overview
          </a>
        }
      />
    )
  }

  if (isOffersArea && !canReadOffers) {
    return (
      <AdminMessage
        eyebrow="Access restricted"
        title="You cannot view booking offers"
        body="Your current staff permissions do not include offer access."
        action={
          <a className="admin-button admin-button-secondary" href="/admin">
            Return to overview
          </a>
        }
      />
    )
  }

  if (isRetailArea && !canReadRetail) {
    return (
      <AdminMessage
        eyebrow="Access restricted"
        title="You cannot view Retail records"
        body="Your current staff permissions do not include CineTag catalog access."
        action={
          <a className="admin-button admin-button-secondary" href="/admin">
            Return to overview
          </a>
        }
      />
    )
  }

  if (isPaymentsArea && !canReadPayments) {
    return (
      <AdminMessage
        eyebrow="Access restricted"
        title="You cannot view payment records"
        body="Your current staff permissions do not include payment review access."
        action={
          <a className="admin-button admin-button-secondary" href="/admin">
            Return to overview
          </a>
        }
      />
    )
  }

  async function endSession() {
    try {
      await signOutFromAdmin()
      setSession(null)
      setState('anonymous')
      setMessage('')
    } catch (error) {
      setMessage(
        error instanceof PublicApiError
          ? error.message
          : 'Sign out could not be completed. Try again.',
      )
    }
  }

  return (
    <div className="admin-shell min-h-screen bg-[#f4f4f6] text-[#202027]">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:shadow-lg"
      >
        Skip to admin content
      </a>
      <header className="flex min-h-16 items-center justify-between border-b border-[#34343c] bg-[#202027] px-5 text-white md:px-8">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-[#f58020] text-sm font-black">
            CV
          </span>
          <div>
            <div className="text-xs font-black tracking-[.16em]">CINEVERSE</div>
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-[.2em] text-white/55">
              Staff console
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {import.meta.env.DEV && (
            <span className="rounded-full border border-amber-300/40 bg-amber-300/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-amber-200">
              Development
            </span>
          )}
          <span className="hidden max-w-44 truncate text-sm text-white/75 sm:inline">
            {session.staff.displayName || 'Staff account'}
          </span>
          <button
            className="rounded-lg border border-white/20 px-3 py-2 text-xs font-bold transition hover:bg-white/10"
            onClick={() => void endSession()}
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="mx-auto grid min-h-[calc(100vh-64px)] max-w-[1600px] md:grid-cols-[250px_1fr]">
        <aside className="border-b border-[#e2e2e6] bg-white p-5 md:border-b-0 md:border-r md:p-6">
          <p className="mb-3 px-3 text-[10px] font-black uppercase tracking-[.2em] text-[#8b8b95]">
            Workspace
          </p>
          <nav aria-label="Admin navigation" className="space-y-1">
            <a
              href="/admin"
              aria-current={isWorkspaceArea ? undefined : 'page'}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold ${isWorkspaceArea ? 'text-[#5e5e68] hover:bg-[#f7f7f8]' : 'bg-[#fff0e3] text-[#c85d08]'}`}
            >
              <span aria-hidden="true">⌂</span>
              Overview
            </a>
            {canReadCatalog && (
              <a
                href="/admin/catalog/movies"
                aria-current={isCatalogMovieArea ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold ${isCatalogMovieArea ? 'bg-[#fff0e3] text-[#c85d08]' : 'text-[#5e5e68] hover:bg-[#f7f7f8]'}`}
              >
                <span aria-hidden="true">▣</span>
                Movie records
              </a>
            )}
            {canReadCinema && (
              <a
                href="/admin/cinema/venues"
                aria-current={isCinemaArea ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold ${isCinemaArea ? 'bg-[#fff0e3] text-[#c85d08]' : 'text-[#5e5e68] hover:bg-[#f7f7f8]'}`}
              >
                <span aria-hidden="true">⌂</span>
                Cinema venues
              </a>
            )}
            {canReadSchedules && (
              <a
                href="/admin/cinema/schedules"
                aria-current={isScheduleArea ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold ${isScheduleArea ? 'bg-[#fff0e3] text-[#c85d08]' : 'text-[#5e5e68] hover:bg-[#f7f7f8]'}`}
              >
                <span aria-hidden="true">◷</span>
                Schedules
              </a>
            )}
            {canReadPricing && (
              <a
                href="/admin/cinema/pricing"
                aria-current={isPricingArea ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold ${isPricingArea ? 'bg-[#fff0e3] text-[#c85d08]' : 'text-[#5e5e68] hover:bg-[#f7f7f8]'}`}
              >
                <span aria-hidden="true">₫</span>
                Ticket pricing
              </a>
            )}
            {canReadOffers && (
              <a
                href="/admin/booking/offers"
                aria-current={isOffersArea ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold ${isOffersArea ? 'bg-[#fff0e3] text-[#c85d08]' : 'text-[#5e5e68] hover:bg-[#f7f7f8]'}`}
              >
                <span aria-hidden="true">%</span>
                Booking offers
              </a>
            )}
            {canReadRetail && (
              <a
                href="/admin/retail/products"
                aria-current={isRetailArea ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold ${isRetailArea ? 'bg-[#fff0e3] text-[#c85d08]' : 'text-[#5e5e68] hover:bg-[#f7f7f8]'}`}
              >
                <span aria-hidden="true">▦</span>
                CineTag products
              </a>
            )}
            {canReadPayments && (
              <a
                href="/admin/payments/attempts"
                aria-current={isPaymentsArea ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold ${isPaymentsArea ? 'bg-[#fff0e3] text-[#c85d08]' : 'text-[#5e5e68] hover:bg-[#f7f7f8]'}`}
              >
                <span aria-hidden="true">$</span>
                Payment review
              </a>
            )}
            {canReadCatalog && (
              <a
                href="/admin/catalog/content"
                aria-current={isCatalogContentArea ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold ${isCatalogContentArea ? 'bg-[#fff0e3] text-[#c85d08]' : 'text-[#5e5e68] hover:bg-[#f7f7f8]'}`}
              >
                <span aria-hidden="true">¶</span>
                Editorial content
              </a>
            )}
            {canReadSupport && (
              <a
                href="/admin/support"
                aria-current={isSupportArea ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold ${isSupportArea ? 'bg-[#fff0e3] text-[#c85d08]' : 'text-[#5e5e68] hover:bg-[#f7f7f8]'}`}
              >
                <span aria-hidden="true">?</span>
                Support cases
              </a>
            )}
          </nav>
          <div className="mt-8 rounded-2xl bg-[#f7f7f8] p-4">
            <p className="text-xs font-extrabold">Access is permission-based</p>
            <p className="mt-1.5 text-xs leading-5 text-[#70707a]">
              Catalog draft and workflow actions use separate permissions. Support actions are
              available to authorized staff; other management workflows remain read-only.
            </p>
          </div>
        </aside>

        <main id="admin-main" className="min-w-0 p-5 md:p-8 lg:p-10">
          {message && (
            <p className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {message}
            </p>
          )}
          {!isWorkspaceArea && (
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
                  CineVerse operations
                </p>
                <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
                  {isSupportArea
                    ? supportCaseId
                      ? 'Case detail'
                      : 'Support cases'
                    : isCatalogArea
                      ? catalogMovieId
                        ? 'Movie record'
                        : 'Movie records'
                      : 'Overview'}
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6d6d77]">
                  {isSupportArea
                    ? supportCaseId
                      ? 'Review the request, audited activity, and permitted staff actions.'
                      : 'Review incoming requests and filter by their current status.'
                    : isCatalogArea
                      ? catalogMovieId
                        ? 'Inspect publication details, relationships, and media rights metadata.'
                        : 'Search across permissioned movie records and their publication states.'
                      : 'Your staff workspace is connected. Management modules will be enabled as their audited service workflows are implemented.'}
                </p>
              </div>
              <span className="rounded-full border border-[#d8d8dd] bg-white px-3 py-1.5 text-xs font-bold text-[#666671]">
                {session.permissions.length} active permissions
              </span>
            </div>
          )}

          {isSupportArea ? (
            <div className="mt-8">
              <SupportWorkspace caseId={supportCaseId} permissions={session.permissions} />
            </div>
          ) : isCatalogMovieArea ? (
            <div className="mt-8">
              <CatalogWorkspace
                movieId={catalogMovieId}
                create={catalogMovieCreate}
                edit={catalogMovieEdit}
                canEdit={canEditCatalog}
                permissions={session.permissions}
              />
            </div>
          ) : isCatalogContentArea ? (
            <div className="mt-8">
              <CatalogContentWorkspace
                contentId={catalogContentId}
                create={catalogContentCreate}
                edit={catalogContentEdit}
                canEdit={canEditCatalog}
                permissions={session.permissions}
              />
            </div>
          ) : isCinemaArea ? (
            <div className="mt-8">
              <CinemaVenueWorkspace venueId={cinemaVenueId} />
            </div>
          ) : isCinemaPlanningArea ? (
            <div className="mt-8">
              <CinemaPlanningWorkspace
                area={isPricingArea ? 'pricing' : 'schedules'}
                scheduleId={cinemaScheduleId}
              />
            </div>
          ) : isOffersArea ? (
            <div className="mt-8">
              <BookingOffersWorkspace />
            </div>
          ) : isRetailArea ? (
            <div className="mt-8">
              <RetailWorkspace slug={retailProductSlug} />
            </div>
          ) : isPaymentsArea ? (
            <div className="mt-8">
              <PaymentsWorkspace attemptId={paymentAttemptId} />
            </div>
          ) : (
            <>
              <section className="mt-8 rounded-2xl border border-[#ead9c8] bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-sm font-extrabold">Workflows follow service permissions</h2>
                    <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[#6d6d77]">
                      The console uses the public Gateway and owner-service APIs. Support changes
                      are audited. Catalog drafts and lifecycle actions are permission-gated;
                      Cinema, Retail, and payment review stay read-only. Publication, stock
                      adjustment, membership, provider, and fulfillment actions remain disabled
                      until owner policies are ready.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#fff0e3] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#c85d08]">
                    In progress
                  </span>
                </div>
              </section>

              <section className="mt-8" aria-labelledby="available-sections-heading">
                <div className="mb-4 flex items-end justify-between gap-4">
                  <div>
                    <h2 id="available-sections-heading" className="text-base font-black">
                      Your work areas
                    </h2>
                    <p className="mt-1 text-xs text-[#777781]">
                      Areas are shown only when your account has a matching staff permission.
                    </p>
                  </div>
                </div>
                {visibleSections.length ? (
                  <div className="grid gap-4 lg:grid-cols-2">
                    {visibleSections.map((section) => {
                      const supportReady = section.label === 'Support cases' && canReadSupport
                      const catalogReady = section.label === 'Catalog and content' && canReadCatalog
                      const cinemaReady = section.label === 'Cinema operations' && canReadCinema
                      const planningReady =
                        section.label === 'Schedules and pricing' &&
                        (canReadSchedules || canReadPricing)
                      const offersReady = section.label === 'Booking offers' && canReadOffers
                      const retailReady = section.label === 'CineTag products' && canReadRetail
                      const paymentsReady = section.label === 'Payment review' && canReadPayments
                      const sectionReady =
                        supportReady ||
                        catalogReady ||
                        cinemaReady ||
                        planningReady ||
                        offersReady ||
                        retailReady ||
                        paymentsReady
                      return (
                        <article
                          key={section.label}
                          className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <h3 className="text-sm font-extrabold">{section.label}</h3>
                            <span className="shrink-0 rounded-full bg-[#f2f2f4] px-2.5 py-1 text-[10px] font-bold text-[#777781]">
                              {sectionReady ? 'Available' : 'Coming soon'}
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-[#6d6d77]">
                            {section.description}
                          </p>
                          {supportReady && (
                            <a
                              className="mt-4 inline-flex text-xs font-extrabold text-[#c85d08] hover:underline"
                              href="/admin/support"
                            >
                              Open support queue
                            </a>
                          )}
                          {catalogReady && (
                            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                              <a
                                className="inline-flex text-xs font-extrabold text-[#c85d08] hover:underline"
                                href="/admin/catalog/movies"
                              >
                                Open movie records
                              </a>
                              <a
                                className="inline-flex text-xs font-extrabold text-[#c85d08] hover:underline"
                                href="/admin/catalog/content"
                              >
                                Open editorial content
                              </a>
                            </div>
                          )}
                          {cinemaReady && (
                            <a
                              className="mt-4 inline-flex text-xs font-extrabold text-[#c85d08] hover:underline"
                              href="/admin/cinema/venues"
                            >
                              Open venue records
                            </a>
                          )}
                          {planningReady && (
                            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                              {canReadSchedules && (
                                <a
                                  className="inline-flex text-xs font-extrabold text-[#c85d08] hover:underline"
                                  href="/admin/cinema/schedules"
                                >
                                  Open schedules
                                </a>
                              )}
                              {canReadPricing && (
                                <a
                                  className="inline-flex text-xs font-extrabold text-[#c85d08] hover:underline"
                                  href="/admin/cinema/pricing"
                                >
                                  Open ticket pricing
                                </a>
                              )}
                            </div>
                          )}
                          {offersReady && (
                            <a
                              className="mt-4 inline-flex text-xs font-extrabold text-[#c85d08] hover:underline"
                              href="/admin/booking/offers"
                            >
                              Open offers and concessions
                            </a>
                          )}
                          {retailReady && (
                            <a
                              className="mt-4 inline-flex text-xs font-extrabold text-[#c85d08] hover:underline"
                              href="/admin/retail/products"
                            >
                              Open CineTag products
                            </a>
                          )}
                          {paymentsReady && (
                            <a
                              className="mt-4 inline-flex text-xs font-extrabold text-[#c85d08] hover:underline"
                              href="/admin/payments/attempts"
                            >
                              Open payment review
                            </a>
                          )}
                        </article>
                      )
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-[#d7d7dc] bg-white p-8 text-center text-sm text-[#6d6d77]">
                    No work areas are assigned to this account.
                  </div>
                )}
              </section>

              <section className="mt-8" aria-labelledby="admin-access-heading">
                <h2 id="admin-access-heading" className="text-base font-black">
                  Access overview
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {session.permissions.map((permission) => (
                    <span
                      key={permission}
                      className="rounded-lg border border-[#e1e1e5] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#565660]"
                    >
                      {permission}
                    </span>
                  ))}
                </div>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  )
}

function AdminLogin({ onSignedIn, notice }: { onSignedIn: () => Promise<void>; notice?: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      await signInForAdmin(email, password)
      await onSignedIn()
    } catch (reason) {
      setError(
        reason instanceof PublicApiError
          ? reason.message
          : 'Sign in could not be completed. Try again.',
      )
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f4f6] px-5 py-12 text-[#202027]">
      <section className="w-full max-w-md rounded-3xl border border-[#e5e5e9] bg-white p-7 shadow-xl sm:p-9">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-[#fff0e3] text-sm font-black text-[#e36e13]">
            CV
          </span>
          <div>
            <p className="text-xs font-black tracking-[.16em]">CINEVERSE</p>
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[.18em] text-[#888891]">
              Staff console
            </p>
          </div>
        </div>
        <p className="mt-8 text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
          Secure staff access
        </p>
        <h1 className="mt-2 text-2xl font-black">Sign in to admin</h1>
        <p className="mt-2 text-sm leading-6 text-[#6d6d77]">
          Use your CineVerse staff account. Staff permissions are checked by the server after sign
          in.
        </p>
        {notice && (
          <p
            className="mt-4 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-800"
            role="status"
          >
            {notice}
          </p>
        )}
        <form className="mt-7 space-y-4" onSubmit={submit}>
          <label className="block text-xs font-bold">
            Email
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-[#d9d9de] px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
              type="email"
              autoComplete="username"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label className="block text-xs font-bold">
            Password
            <input
              className="mt-1.5 h-11 w-full rounded-xl border border-[#d9d9de] px-3 text-sm outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <button
            className="admin-button admin-button-primary w-full"
            type="submit"
            disabled={pending}
          >
            {pending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="mt-5 text-center text-[11px] leading-5 text-[#85858e]">
          This page is for provisioned staff accounts. Public registration does not grant admin
          access.
        </p>
      </section>
    </main>
  )
}

function AdminMessage({
  eyebrow,
  title,
  body,
  busy = false,
  notice,
  action,
}: {
  eyebrow: string
  title: string
  body: string
  busy?: boolean
  notice?: string
  action?: ReactNode
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f4f4f6] px-5 py-12 text-[#202027]">
      <section
        className="w-full max-w-lg rounded-3xl border border-[#e5e5e9] bg-white p-8 text-center shadow-xl sm:p-10"
        aria-busy={busy}
      >
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#fff0e3] text-lg font-black text-[#e36e13]">
          CV
        </span>
        <p className="mt-6 text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
          {eyebrow}
        </p>
        <h1 className="mt-2 text-2xl font-black">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-[#6d6d77]" role={busy ? 'status' : undefined}>
          {body}
        </p>
        {notice && (
          <p
            className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-left text-sm text-red-700"
            role="alert"
          >
            {notice}
          </p>
        )}
        {action && <div className="mt-6">{action}</div>}
      </section>
    </main>
  )
}
