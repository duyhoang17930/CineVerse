import { useState, type ReactNode } from 'react'
import type { AdminPermission, AdminSession } from '../../api/admin'
import {
  readAdminCatalogOverview,
  readAdminPaymentsOverview,
  readAdminSupportOverview,
} from '../../api/admin-overview'
import {
  BarList,
  ColumnChart,
  DonutChart,
  EmptyState,
  ErrorNotice,
  LoadingRows,
  PageHeader,
  Panel,
  StatCard,
  StatusBadge,
  formatDateTime,
  formatMoney,
  formatNumber,
  statusDatums,

  useAdminResource,
} from './ui'
import { DomainDashboardSections } from './DashboardDomainSections'

export function shortDay(date: string) {
  const [, month, day] = date.split('-')
  return `${day}/${month}`
}

const contentKindLabels: Record<string, string> = {
  article: 'Bài viết',
  policy: 'Chính sách',
  faq: 'Câu hỏi thường gặp',
  service: 'Dịch vụ',
}

const auditActionLabels: Record<string, string> = {
  created: 'Tạo mới',
  updated: 'Cập nhật',
  submitted: 'Gửi duyệt',
  changes_requested: 'Yêu cầu chỉnh sửa',
  published: 'Xuất bản',
  archived: 'Lưu trữ',
  reopened: 'Mở lại',
  discarded: 'Hủy bản nháp',
}

const auditEntityLabels: Record<string, string> = {
  movie: 'Phim',
  content_entry: 'Nội dung',
  editorial_shelf: 'Kệ biên tập',
}

export function AdminDashboard({ session }: { session: AdminSession }) {
  const [refreshKey, setRefreshKey] = useState(0)
  const can = (permission: AdminPermission) => session.permissions.includes(permission)
  const greeting = session.staff.displayName ? `Xin chào, ${session.staff.displayName}` : 'Xin chào'

  return (
    <div>
      <PageHeader
        eyebrow="Vận hành CineVerse"
        title="Tổng quan"
        description={`${greeting}. Theo dõi nhanh tình trạng phim, lịch chiếu, doanh thu, tồn kho, thanh toán và hỗ trợ khách hàng. Số liệu theo múi giờ Việt Nam.`}
        actions={
          <button
            type="button"
            className="admin-button admin-button-secondary"
            onClick={() => setRefreshKey((value) => value + 1)}
          >
            ↻ Làm mới số liệu
          </button>
        }
      />

      <div className="space-y-8">
        <DomainDashboardSections permissions={session.permissions} refreshKey={refreshKey} />
        {can('catalog.content.read') && <CatalogSection refreshKey={refreshKey} />}
        {(can('payments.reconciliation.read') || can('support.cases.read')) && (
          <div className="grid gap-6 xl:grid-cols-2">
            {can('payments.reconciliation.read') && <PaymentsSection refreshKey={refreshKey} />}
            {can('support.cases.read') && <SupportSection refreshKey={refreshKey} />}
          </div>
        )}
      </div>
    </div>
  )
}

export function SectionHeading({
  title,
  href,
  linkLabel,
}: {
  title: string
  href?: string
  linkLabel?: string
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 className="admin-section-title text-lg font-extrabold text-[#1f2433]">{title}</h2>
      {href && (
        <a href={href} className="text-xs font-bold text-[#034ea2] hover:underline">
          {linkLabel ?? 'Xem chi tiết'} →
        </a>
      )}
    </div>
  )
}

export function SectionState({
  loading,
  error,
  children,
}: {
  loading: boolean
  error: string
  children: ReactNode
}) {
  if (error) return <ErrorNotice error={error} />
  if (loading) return <LoadingRows rows={3} />
  return <>{children}</>
}

function CatalogSection({ refreshKey }: { refreshKey: number }) {
  const { data, loading, error } = useAdminResource(
    () => readAdminCatalogOverview(),
    [refreshKey],
    'Không thể tải số liệu nội dung.',
  )
  const overview = data?.data
  const contentByKind = overview
    ? Object.entries(
        overview.contentByKindAndStatus.reduce<Record<string, number>>((totals, row) => {
          if (row.status === 'published') totals[row.kind] = (totals[row.kind] ?? 0) + row.count
          return totals
        }, {}),
      ).map(([kind, value]) => ({ label: contentKindLabels[kind] ?? kind, value }))
    : []
  const pendingReview = overview
    ? overview.moviesByStatus.in_review +
      overview.contentByKindAndStatus
        .filter((row) => row.status === 'in_review')
        .reduce((sum, row) => sum + row.count, 0)
    : 0

  return (
    <section>
      <SectionHeading title="Phim & nội dung" href="/admin/catalog/movies" linkLabel="Quản lý phim" />
      <SectionState loading={loading && !overview} error={error}>
        {overview && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Phim đang chiếu"
                value={formatNumber(overview.publishedMoviesByReleaseStatus.now_showing)}
                hint="Phim đã xuất bản, trạng thái đang chiếu"
                icon="▶"
                href="/admin/catalog/movies"
              />
              <StatCard
                label="Phim sắp chiếu"
                value={formatNumber(overview.publishedMoviesByReleaseStatus.coming_soon)}
                hint="Đã xuất bản, chưa khởi chiếu"
                accent="#f58020"
                icon="◷"
              />
              <StatCard
                label="Chờ duyệt"
                value={formatNumber(pendingReview)}
                hint="Phim và bài viết đang chờ duyệt xuất bản"
                accent="#c98500"
                icon="!"
              />
              <StatCard
                label="Ảnh chưa xác minh bản quyền"
                value={formatNumber(overview.mediaByRightsStatus.unverified)}
                hint={`${formatNumber(overview.mediaByRightsStatus.approved)} ảnh đã duyệt bản quyền`}
                accent="#d03b3b"
                icon="▣"
              />
            </div>
            <div className="grid gap-6 lg:grid-cols-3">
              <Panel title="Trạng thái phim" description="Số tựa phim theo trạng thái xuất bản">
                <DonutChart
                  items={statusDatums(overview.moviesByStatus, [
                    'published',
                    'draft',
                    'in_review',
                    'changes_requested',
                    'archived',
                  ])}
                  centerLabel="Tựa phim"
                />
              </Panel>
              <Panel title="Nội dung đã xuất bản" description="Theo loại nội dung">
                <BarList items={contentByKind} />
              </Panel>
              <Panel title="Thay đổi nội dung" description="Số thao tác biên tập mỗi ngày, 14 ngày qua">
                <ColumnChart
                  items={overview.changesPerDay.map((day) => ({
                    label: shortDay(day.date),
                    value: day.value,
                  }))}
                  height={150}
                />
              </Panel>
            </div>
            <Panel title="Hoạt động biên tập gần đây" padded={false}>
              {overview.recentAuditEvents.length ? (
                <ul className="divide-y divide-[#eef1f6]">
                  {overview.recentAuditEvents.map((event) => (
                    <li
                      key={event.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm"
                    >
                      <span className="min-w-0">
                        <span className="font-bold text-[#1f2433]">
                          {auditActionLabels[event.action] ?? event.action}
                        </span>{' '}
                        <span className="text-[#6b7080]">
                          {(auditEntityLabels[event.entityType] ?? event.entityType).toLowerCase()}
                        </span>{' '}
                        <span className="font-bold text-[#034ea2]">
                          {event.title ?? 'không có tiêu đề'}
                        </span>
                      </span>
                      <span className="flex items-center gap-3">
                        <StatusBadge status={event.toStatus} />
                        <span className="text-xs text-[#8a90a0]">
                          {formatDateTime(event.occurredAt)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="p-5">
                  <EmptyState title="Chưa có hoạt động biên tập" />
                </div>
              )}
            </Panel>
          </div>
        )}
      </SectionState>
    </section>
  )
}

function PaymentsSection({ refreshKey }: { refreshKey: number }) {
  const { data, loading, error } = useAdminResource(
    () => readAdminPaymentsOverview(),
    [refreshKey],
    'Không thể tải số liệu thanh toán.',
  )
  const overview = data?.data
  const vnd = overview?.succeeded.find((entry) => entry.currency === 'VND') ?? overview?.succeeded[0]
  const totalAttempts = overview
    ? Object.values(overview.attemptsByStatus).reduce((sum, value) => sum + value, 0)
    : 0
  const statusItems = overview
    ? statusDatums(overview.attemptsByStatus).filter((item) => item.value > 0)
    : []

  return (
    <section>
      <SectionHeading title="Thanh toán" href="/admin/payments/attempts" linkLabel="Xem giao dịch" />
      <SectionState loading={loading && !overview} error={error}>
        {overview && (
          <Panel>
            <div className="grid gap-4 sm:grid-cols-3">
              <MiniStat label="Tổng giao dịch" value={formatNumber(totalAttempts)} />
              <MiniStat
                label="Thành công (tổng)"
                value={vnd ? formatMoney(vnd.totalAmount, vnd.currency) : formatMoney(0)}
              />
              <MiniStat
                label="Cần xử lý"
                value={formatNumber(overview.needsAttentionCount)}
                tone={overview.needsAttentionCount ? 'critical' : undefined}
              />
            </div>
            <div className="mt-6">
              <p className="mb-3 text-xs font-bold text-[#6b7080]">
                Doanh thu thanh toán thành công mỗi ngày (14 ngày)
              </p>
              <ColumnChart
                items={(vnd?.amountPerDay ?? overview.attemptsPerDay.map((d) => ({ date: d.date, amount: '0' }))).map(
                  (day) => ({ label: shortDay(day.date), value: Number(day.amount) }),
                )}
                format={(value) => formatMoney(value, vnd?.currency ?? 'VND')}
                color="#1baf7a"
                height={140}
                emptyLabel="Chưa có giao dịch thành công trong 14 ngày qua"
              />
            </div>
            <div className="mt-6">
              <p className="mb-3 text-xs font-bold text-[#6b7080]">Giao dịch theo trạng thái</p>
              {statusItems.length ? (
                <BarList items={statusItems} />
              ) : (
                <p className="text-xs text-[#8a90a0]">Chưa có giao dịch thanh toán nào.</p>
              )}
            </div>
          </Panel>
        )}
      </SectionState>
    </section>
  )
}

function SupportSection({ refreshKey }: { refreshKey: number }) {
  const { data, loading, error } = useAdminResource(
    () => readAdminSupportOverview(),
    [refreshKey],
    'Không thể tải số liệu hỗ trợ.',
  )
  const overview = data?.data
  return (
    <section>
      <SectionHeading title="Hỗ trợ khách hàng" href="/admin/support" linkLabel="Mở hàng đợi" />
      <SectionState loading={loading && !overview} error={error}>
        {overview && (
          <Panel>
            <div className="grid gap-4 sm:grid-cols-3">
              <MiniStat
                label="Đang mở"
                value={formatNumber(overview.openCount)}
                tone={overview.openCount ? 'warning' : undefined}
              />
              <MiniStat
                label="Chờ lâu nhất"
                value={
                  overview.oldestOpenCaseAgeHours === null
                    ? '—'
                    : overview.oldestOpenCaseAgeHours >= 48
                      ? `${Math.floor(overview.oldestOpenCaseAgeHours / 24)} ngày`
                      : `${overview.oldestOpenCaseAgeHours} giờ`
                }
                tone={(overview.oldestOpenCaseAgeHours ?? 0) >= 48 ? 'critical' : undefined}
              />
              <MiniStat label="Đã giải quyết (7 ngày)" value={formatNumber(overview.resolvedLast7Days)} />
            </div>
            <div className="mt-6">
              <p className="mb-3 text-xs font-bold text-[#6b7080]">Yêu cầu mới mỗi ngày (14 ngày)</p>
              <ColumnChart
                items={overview.newCasesPerDay.map((day) => ({
                  label: shortDay(day.date),
                  value: day.value,
                }))}
                color="#f58020"
                height={140}
                emptyLabel="Không có yêu cầu mới trong 14 ngày qua"
              />
            </div>
            <div className="mt-6">
              <p className="mb-3 text-xs font-bold text-[#6b7080]">Theo trạng thái</p>
              <BarList
                items={statusDatums(overview.casesByStatus, ['new', 'in_progress', 'resolved', 'spam'])}
                emptyLabel="Chưa có yêu cầu hỗ trợ nào"
              />
            </div>
          </Panel>
        )}
      </SectionState>
    </section>
  )
}

export function MiniStat({
  label,
  value,
  tone,
}: {
  label: string
  value: ReactNode
  tone?: 'warning' | 'critical'
}) {
  const color = tone === 'critical' ? '#d03b3b' : tone === 'warning' ? '#c98500' : '#1f2433'
  return (
    <div className="rounded-xl bg-[#f7f9fc] px-4 py-3">
      <p className="text-[11px] font-bold text-[#6b7080]">{label}</p>
      <p className="mt-1 text-xl font-extrabold tabular-nums" style={{ color }}>
        {value}
      </p>
      {tone && (
        <p className="mt-0.5 text-[10px] font-bold" style={{ color }}>
          {tone === 'critical' ? '● Cần chú ý' : '● Đang theo dõi'}
        </p>
      )}
    </div>
  )
}

