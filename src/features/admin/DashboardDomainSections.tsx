import type { AdminPermission } from '../../api/admin'
import { readAdminCinemaOverview } from '../../api/admin-cinema'
import { readAdminBookingOverview } from '../../api/admin-booking'
import { readAdminRetailOverview } from '../../api/admin-retail'
import { MiniStat, SectionHeading, SectionState, shortDay } from './AdminDashboard'
import {
  BarList,
  ColumnChart,
  DonutChart,
  Panel,
  StackedBar,
  StatCard,
  formatMoney,
  formatNumber,
  statusColors,
  statusDatums,
  useAdminResource,
} from './ui'

/** Headline KPIs and charts for Cinema, Booking offers, and Retail. */
export function DomainDashboardSections({
  permissions,
  refreshKey,
}: {
  permissions: AdminPermission[]
  refreshKey: number
}) {
  const can = (permission: AdminPermission) => permissions.includes(permission)
  const canCinema = can('cinema.venues.read') || can('cinema.venues.manage')
  const canBooking = can('booking.offers.read') || can('booking.offers.manage')
  const canRetail = can('retail.catalog.read')
  return (
    <>
      {canBooking && <BookingSection refreshKey={refreshKey} />}
      {canCinema && <CinemaSection refreshKey={refreshKey} />}
      {canRetail && <RetailSection refreshKey={refreshKey} />}
    </>
  )
}

function BookingSection({ refreshKey }: { refreshKey: number }) {
  const { data, loading, error } = useAdminResource(
    () => readAdminBookingOverview(),
    [refreshKey],
    'Không thể tải số liệu bán vé.',
  )
  const overview = data?.data
  return (
    <section>
      <SectionHeading title="Bán vé & ưu đãi" href="/admin/booking/offers" linkLabel="Quản lý ưu đãi" />
      <SectionState loading={loading && !overview} error={error}>
        {overview && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Doanh thu vé 14 ngày"
                value={formatMoney(overview.revenue.last14Days, overview.currency)}
                hint={`Hôm nay: ${formatMoney(overview.revenue.today, overview.currency)}`}
                accent="#1baf7a"
                icon="₫"
              />
              <StatCard
                label="Đơn hàng hôm nay"
                value={formatNumber(overview.orders.today)}
                hint={`${formatNumber(overview.orders.total)} đơn từ trước đến nay`}
                icon="🎟"
              />
              <StatCard
                label="Ghế đang giữ"
                value={formatNumber(overview.seatHolds.active)}
                hint="Khách đang trong bước chọn ghế/thanh toán"
                accent="#f58020"
                icon="◫"
              />
              <StatCard
                label="Ưu đãi đang chạy"
                value={formatNumber(overview.promotions.active)}
                hint={`${formatNumber(overview.concessions.active)} giá bắp nước đang áp dụng`}
                accent="#c98500"
                icon="%"
                href="/admin/booking/offers"
              />
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Panel title="Doanh thu mỗi ngày" description="Đơn đã thanh toán/xác nhận, 14 ngày qua">
                <ColumnChart
                  items={overview.daily.map((day) => ({
                    label: shortDay(day.date),
                    value: Number(day.revenue),
                  }))}
                  format={(value) => formatMoney(value, overview.currency)}
                  color="#1baf7a"
                  emptyLabel="Chưa có doanh thu trong 14 ngày qua"
                />
              </Panel>
              <Panel title="Số đơn mỗi ngày" description="Tất cả đơn vé được tạo, 14 ngày qua">
                <ColumnChart
                  items={overview.daily.map((day) => ({
                    label: shortDay(day.date),
                    value: day.orders,
                  }))}
                  emptyLabel="Chưa có đơn vé trong 14 ngày qua"
                />
              </Panel>
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Panel title="Đơn vé theo trạng thái">
                <StackedBar
                  items={statusDatums(overview.orders.byStatus, [
                    'confirmed',
                    'paid',
                    'awaiting_payment',
                    'reconciliation',
                    'expired',
                    'cancelled',
                  ])}
                />
              </Panel>
              <Panel title="Mức sử dụng khuyến mãi" description="Lượt đã dùng / giới hạn">
                <BarList
                  items={overview.promotions.usage.map((promotion) => ({
                    label: `${promotion.label} (${promotion.redemptionCount}/${promotion.maximumRedemptions})`,
                    value: promotion.usagePercent,
                  }))}
                  format={(value) => `${Math.round(value)}%`}
                  color="#f58020"
                  emptyLabel="Không có khuyến mãi nào đang chạy"
                />
              </Panel>
            </div>
          </div>
        )}
      </SectionState>
    </section>
  )
}

function CinemaSection({ refreshKey }: { refreshKey: number }) {
  const { data, loading, error } = useAdminResource(
    () => readAdminCinemaOverview(),
    [refreshKey],
    'Không thể tải số liệu rạp chiếu.',
  )
  const overview = data?.data
  return (
    <section>
      <SectionHeading title="Rạp & lịch chiếu" href="/admin/cinema/schedules" linkLabel="Mở lịch chiếu" />
      <SectionState loading={loading && !overview} error={error}>
        {overview && (
          <div className="grid gap-6 lg:grid-cols-3">
            <Panel
              className="lg:col-span-2"
              title="Suất chiếu 14 ngày tới"
              description="Số suất đang mở bán theo ngày"
            >
              <div className="mb-5 grid gap-3 sm:grid-cols-3">
                <MiniStat label="Suất sắp chiếu" value={formatNumber(overview.upcomingSessions)} />
                <MiniStat label="Đang mở bán" value={formatNumber(overview.upcomingOpenSessions)} />
                <MiniStat label="Tổng số ghế" value={formatNumber(overview.publishedSeats)} />
              </div>
              <ColumnChart
                items={overview.sessionsPerDay.map((day) => ({
                  label: shortDay(day.date),
                  value: day.open,
                }))}
                emptyLabel="Chưa có suất chiếu nào được mở bán — tạo suất chiếu trong mục Lịch chiếu"
              />
            </Panel>
            <Panel title="Hệ thống rạp" description="Bản ghi đã xuất bản">
              <BarList
                items={[
                  { label: 'Thành phố', value: overview.counts.cities.published },
                  { label: 'Rạp', value: overview.counts.venues.published },
                  { label: 'Phòng chiếu', value: overview.counts.auditoriums.published },
                  { label: 'Sơ đồ ghế', value: overview.counts.layouts.published },
                  { label: 'Hạng vé', value: overview.counts.ticketClasses.published },
                  { label: 'Quy tắc giá', value: overview.counts.pricingRules.published },
                ]}
              />
              <div className="mt-6">
                <p className="mb-3 text-xs font-bold text-[#6b7080]">Trạng thái bán của suất chiếu</p>
                <DonutChart
                  size={120}
                  centerLabel="Suất chiếu"
                  items={[
                    { label: 'Đang mở bán', value: overview.salesStates.open, color: statusColors.good },
                    { label: 'Tạm đóng', value: overview.salesStates.closed, color: statusColors.neutral },
                    { label: 'Đã hủy', value: overview.salesStates.cancelled, color: statusColors.critical },
                  ]}
                />
              </div>
            </Panel>
          </div>
        )}
      </SectionState>
    </section>
  )
}

function RetailSection({ refreshKey }: { refreshKey: number }) {
  const { data, loading, error } = useAdminResource(
    () => readAdminRetailOverview(),
    [refreshKey],
    'Không thể tải số liệu CineTag.',
  )
  const overview = data?.data
  return (
    <section>
      <SectionHeading title="CineTag" href="/admin/retail/products" linkLabel="Quản lý sản phẩm" />
      <SectionState loading={loading && !overview} error={error}>
        {overview && (
          <div className="grid gap-6 lg:grid-cols-3">
            <Panel title="Tồn kho">
              <div className="grid grid-cols-2 gap-3">
                <MiniStat label="Sản phẩm đang bán" value={formatNumber(overview.products.published)} />
                <MiniStat label="Còn trong kho" value={formatNumber(overview.units.available)} />
                <MiniStat
                  label="Sắp hết hàng"
                  value={formatNumber(overview.stock.lowStockVariants)}
                  tone={overview.stock.lowStockVariants ? 'warning' : undefined}
                />
                <MiniStat
                  label="Hết hàng"
                  value={formatNumber(overview.stock.outOfStockVariants)}
                  tone={overview.stock.outOfStockVariants ? 'critical' : undefined}
                />
              </div>
            </Panel>
            <Panel
              title="Sắp hết hàng"
              description={`Còn ≤ ${overview.lowStockThreshold} sản phẩm`}
              actions={
                <a
                  href="/admin/retail/products"
                  className="text-xs font-bold text-[#034ea2] hover:underline"
                >
                  Nhập kho →
                </a>
              }
            >
              <BarList
                items={overview.stock.lowStock.map((item) => ({
                  label: `${item.productTitle} · ${item.label}`,
                  value: item.availableQuantity,
                  color: item.availableQuantity <= 2 ? statusColors.critical : statusColors.serious,
                }))}
                emptyLabel="Không có sản phẩm nào sắp hết hàng"
              />
            </Panel>
            <Panel title="Doanh thu CineTag" description="Đơn đã thanh toán, 14 ngày qua">
              <ColumnChart
                items={overview.revenue.days.map((day) => ({
                  label: shortDay(day.date),
                  value: Number(day.amount),
                }))}
                format={(value) => formatMoney(value, overview.revenue.currency)}
                color="#f58020"
                height={140}
                emptyLabel="Chưa có doanh thu CineTag trong 14 ngày qua"
              />
              <p className="mt-3 text-xs text-[#6b7080]">
                Tổng: <strong>{formatMoney(overview.revenue.total, overview.revenue.currency)}</strong>
              </p>
            </Panel>
          </div>
        )}
      </SectionState>
    </section>
  )
}
