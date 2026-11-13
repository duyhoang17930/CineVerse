import { useState } from 'react'
import type { AdminPermission } from '../../api/admin'
import { readAdminBookingOverview, type AdminBookingOverview } from '../../api/admin-booking'
import { ConcessionsPanel } from './booking/ConcessionsPanel'
import { OrdersPanel } from './booking/OrdersPanel'
import { PromotionsPanel } from './booking/PromotionsPanel'
import { offerPermissions, orderStatusLabels, viNumber } from './booking/shared'
import {
  BarList,
  ColumnChart,
  ErrorNotice,
  PageHeader,
  Panel,
  StackedBar,
  StatCard,
  Tabs,
  formatCompact,
  formatMoney,
  statusColors,
  statusTone,
  useAdminResource,
  type ChartDatum,
} from './ui'

type BookingTab = 'concessions' | 'promotions' | 'orders'

export function BookingOffersWorkspace({ permissions }: { permissions: AdminPermission[] }) {
  const [tab, setTab] = useState<BookingTab>('concessions')
  const access = offerPermissions(permissions)
  const overview = useAdminResource(
    () => readAdminBookingOverview(),
    [],
    'Không tải được số liệu tổng quan.',
  )
  const stats = overview.data?.data ?? null

  return (
    <section aria-label="Ưu đãi và đơn đặt vé">
      <PageHeader
        eyebrow="Vận hành đặt vé"
        title="Bắp nước, khuyến mãi và đơn hàng"
        description="Quản lý bảng giá bắp nước và chương trình khuyến mãi theo quy trình bản nháp → xuất bản → lưu trữ, đồng thời theo dõi đơn đặt vé gần đây."
        actions={
          <button
            type="button"
            className="admin-button admin-button-secondary"
            onClick={overview.reload}
            disabled={overview.loading}
          >
            Làm mới số liệu
          </button>
        }
      />

      {!access.canManage && (
        <p className="mb-4 text-xs text-[#6b7080]">
          Tài khoản của bạn chỉ có quyền xem. Cần quyền quản lý ưu đãi để tạo hoặc sửa bản nháp.
        </p>
      )}

      <OverviewStrip stats={stats} loading={overview.loading} error={overview.error} />

      <Tabs<BookingTab>
        label="Nhóm dữ liệu đặt vé"
        value={tab}
        onChange={setTab}
        tabs={[
          {
            value: 'concessions',
            label: 'Bắp nước',
            ...(stats ? { count: stats.concessions.active } : {}),
          },
          {
            value: 'promotions',
            label: 'Khuyến mãi',
            ...(stats ? { count: stats.promotions.active } : {}),
          },
          { value: 'orders', label: 'Đơn hàng', ...(stats ? { count: stats.orders.today } : {}) },
        ]}
      />

      {tab === 'concessions' && <ConcessionsPanel access={access} onChanged={overview.reload} />}
      {tab === 'promotions' && <PromotionsPanel access={access} onChanged={overview.reload} />}
      {tab === 'orders' && <OrdersPanel />}
    </section>
  )
}

function OverviewStrip({
  stats,
  loading,
  error,
}: {
  stats: AdminBookingOverview | null
  loading: boolean
  error: string
}) {
  const placeholder = loading ? '…' : '—'
  const currency = stats?.currency ?? 'VND'
  const dayLabel = (date: string) => {
    const [, month, day] = date.split('-')
    return `${day}/${month}`
  }
  const revenueItems: ChartDatum[] =
    stats?.daily.map((day) => ({ label: dayLabel(day.date), value: Number(day.revenue) })) ?? []
  const orderItems: ChartDatum[] =
    stats?.daily.map((day) => ({ label: dayLabel(day.date), value: day.orders })) ?? []
  const statusItems: ChartDatum[] = stats
    ? Object.entries(stats.orders.byStatus).map(([status, value]) => ({
        label: orderStatusLabels[status] ?? status,
        value,
        color: statusColors[statusTone(status)],
      }))
    : []
  const usageItems: ChartDatum[] =
    stats?.promotions.usage.map((item) => ({ label: item.label, value: item.usagePercent })) ?? []

  return (
    <div className="mb-6 space-y-4">
      {error && <ErrorNotice error={error} />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Bắp nước đang áp dụng"
          value={stats ? viNumber(stats.concessions.active) : placeholder}
          hint={stats ? `${viNumber(stats.concessions.draft)} bản nháp chờ xuất bản` : undefined}
          icon="B"
        />
        <StatCard
          label="Khuyến mãi đang chạy"
          value={stats ? viNumber(stats.promotions.active) : placeholder}
          hint={stats ? `${viNumber(stats.promotions.draft)} bản nháp` : undefined}
          accent="#f58020"
          icon="%"
        />
        <StatCard
          label="Đơn hàng hôm nay"
          value={stats ? viNumber(stats.orders.today) : placeholder}
          hint={
            stats ? `${viNumber(stats.seatHolds.active)} lượt giữ ghế đang hoạt động` : undefined
          }
          accent="#1baf7a"
          icon="Đ"
        />
        <StatCard
          label="Doanh thu 14 ngày"
          value={stats ? formatMoney(stats.revenue.last14Days, currency) : placeholder}
          hint={
            stats
              ? `Hôm nay: ${formatMoney(stats.revenue.today, currency)}`
              : 'Đơn đã thanh toán hoặc xác nhận'
          }
          accent="#eda100"
          icon="₫"
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Doanh thu theo ngày"
          description="Tổng giá trị đơn đã thanh toán hoặc đã xác nhận, 14 ngày gần nhất (giờ Việt Nam)."
        >
          <ColumnChart
            items={revenueItems}
            format={(value) => formatMoney(value, currency)}
            emptyLabel="Chưa có doanh thu trong 14 ngày qua"
          />
        </Panel>
        <Panel title="Đơn hàng theo ngày" description="Tất cả đơn được tạo, mọi trạng thái.">
          <ColumnChart
            items={orderItems}
            color="#f58020"
            format={(value) => `${formatCompact(value)} đơn`}
            emptyLabel="Chưa có đơn hàng trong 14 ngày qua"
          />
        </Panel>
        <Panel
          title="Trạng thái đơn hàng"
          description="Phân bổ toàn bộ đơn theo trạng thái hiện tại."
        >
          {stats && stats.orders.total > 0 ? (
            <StackedBar items={statusItems} format={viNumber} />
          ) : (
            <p className="py-6 text-center text-xs text-[#8a90a0]">Chưa có đơn hàng</p>
          )}
        </Panel>
        <Panel
          title="Mức sử dụng khuyến mãi"
          description="Tỷ lệ lượt đã giữ hoặc đã dùng so với giới hạn của các khuyến mãi đang chạy."
        >
          <BarList
            items={usageItems}
            color="#f58020"
            format={(value) => `${value.toLocaleString('vi-VN')}%`}
            emptyLabel="Không có khuyến mãi đang chạy"
          />
        </Panel>
      </div>
    </div>
  )
}
