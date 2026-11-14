import { useState, type FormEvent } from 'react'
import { listAdminCinemaVenues } from '../../../api/admin'
import {
  commandAdminCinemaTicketClass,
  createAdminCinemaPriceRule,
  createAdminCinemaTicketClass,
  deleteAdminCinemaTicketClass,
  listAdminCinemaTicketClasses,
  updateAdminCinemaPriceRule,
  updateAdminCinemaTicketClass,
  type AdminCinemaPriceRule,
  type AdminCinemaPriceRuleInput,
  type AdminCinemaStatus,
  type AdminCinemaTicketClass,
} from '../../../api/admin-cinema'
import {
  DataTable,
  Drawer,
  ErrorNotice,
  Field,
  FormGrid,
  Mono,
  Notice,
  Pager,
  Panel,
  Toolbar,
  inputClass,
  useAdminMutation,
  useAdminResource,
  useCursorPager,
  parseMoneyInput,
} from '../ui'
import { formatOptions } from './SessionForm'
import { CinemaStatusBadge, StatusSelect, WorkflowActions, formatDateTimeVi, slugify, statusLabel, weekdayLabels } from './shared'

/* ---------------------------------------------------------- ticket classes */

export function TicketClassManager({
  canManage,
  canPublish,
}: {
  canManage: boolean
  canPublish: boolean
}) {
  const [status, setStatus] = useState<AdminCinemaStatus | ''>('')
  const pager = useCursorPager()
  const [editing, setEditing] = useState<AdminCinemaTicketClass | 'new' | null>(null)
  const classes = useAdminResource(
    () =>
      listAdminCinemaTicketClasses({
        limit: 25,
        ...(status ? { status } : {}),
        ...(pager.cursor ? { cursor: pager.cursor } : {}),
      }),
    [status, pager.cursor],
    'Không tải được hạng vé.',
  )
  const rows = classes.data?.data ?? []
  return (
    <>
      <Toolbar>
        <StatusSelect value={status} onChange={(value) => { setStatus(value); pager.reset() }} />
        {canManage && (
          <button type="button" className="admin-button admin-button-primary ml-auto" onClick={() => setEditing('new')}>
            + Thêm hạng vé
          </button>
        )}
      </Toolbar>
      <ErrorNotice error={classes.error} />
      <Panel title="Hạng vé" description="Hạng vé (người lớn, HSSV, VIP…) phải được xuất bản trước khi xuất bản giá vé." padded={false}>
        <DataTable
          rows={rows}
          loading={classes.loading}
          rowKey={(row) => row.id}
          caption="Danh sách hạng vé"
          empty={<div className="p-8 text-center text-sm text-[#6b7080]">Chưa có hạng vé nào.</div>}
          columns={[
            { key: 'label', header: 'Hạng vé', render: (row) => <><p className="font-bold text-[#1f2433]">{row.label}</p><Mono>{row.slug} · {row.locale}</Mono></> },
            { key: 'rules', header: 'Quy tắc giá', align: 'right', render: (row) => row.pricingRuleCount },
            { key: 'status', header: 'Trạng thái', render: (row) => <CinemaStatusBadge status={row.status} /> },
            { key: 'updated', header: 'Cập nhật', render: (row) => <span className="text-xs">{formatDateTimeVi(row.updatedAt)}</span> },
            {
              key: 'actions',
              header: <span className="sr-only">Thao tác</span>,
              align: 'right',
              render: (row) => (
                <div className="flex justify-end">
                  <WorkflowActions
                    status={row.status}
                    publishedAt={row.publishedAt}
                    canManage={canManage}
                    canPublish={canPublish}
                    onCommand={(action) => commandAdminCinemaTicketClass(row.id, { action, expectedUpdatedAt: row.updatedAt })}
                    onDelete={row.pricingRuleCount === 0 ? () => deleteAdminCinemaTicketClass(row.id, row.updatedAt) : undefined}
                    onDone={classes.reload}
                    extra={
                      canManage && row.status !== 'archived' && row.status !== 'in_review' ? (
                        <button type="button" className="admin-button admin-button-secondary admin-button-sm" onClick={() => setEditing(row)}>Sửa</button>
                      ) : null
                    }
                  />
                </div>
              ),
            },
          ]}
        />
        <Pager
          hasPrevious={pager.hasPrevious}
          hasNext={Boolean(classes.data?.page.nextCursor)}
          onPrevious={pager.previous}
          onNext={() => pager.next(classes.data?.page.nextCursor)}
          summary={`${rows.length} hạng vé`}
        />
      </Panel>
      {editing && (
        <TicketClassDrawer
          ticketClass={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            classes.reload()
          }}
        />
      )}
    </>
  )
}

function TicketClassDrawer({
  ticketClass,
  onClose,
  onSaved,
}: {
  ticketClass: AdminCinemaTicketClass | null
  onClose: () => void
  onSaved: () => void
}) {
  const [label, setLabel] = useState(ticketClass?.label ?? '')
  const [slug, setSlug] = useState(ticketClass?.slug ?? '')
  const [slugTouched, setSlugTouched] = useState(Boolean(ticketClass))
  const [locale, setLocale] = useState(ticketClass?.locale ?? 'vi')
  const mutation = useAdminMutation()
  const published = ticketClass?.status === 'published'

  async function submit(event: FormEvent) {
    event.preventDefault()
    const input = { label: label.trim(), slug, locale }
    const result = await mutation.run(() =>
      ticketClass
        ? updateAdminCinemaTicketClass(ticketClass.id, input, ticketClass.updatedAt)
        : createAdminCinemaTicketClass(input),
    )
    if (result) onSaved()
  }

  return (
    <Drawer
      open
      title={ticketClass ? 'Sửa hạng vé' : 'Thêm hạng vé'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" form="ticket-class-form" className="admin-button admin-button-primary" disabled={mutation.pending}>
            {mutation.pending ? 'Đang lưu…' : 'Lưu'}
          </button>
        </>
      }
    >
      <form id="ticket-class-form" className="space-y-4" onSubmit={(event) => void submit(event)}>
        {published && <Notice tone="info">Hạng vé đã xuất bản: chỉ có thể đổi tên hiển thị.</Notice>}
        <ErrorNotice error={mutation.error} />
        <FormGrid>
          <Field label="Tên hạng vé" required>
            <input
              className={inputClass}
              required
              maxLength={120}
              value={label}
              onChange={(event) => {
                setLabel(event.target.value)
                if (!slugTouched) setSlug(slugify(event.target.value))
              }}
            />
          </Field>
          <Field label="Slug" hint="Dùng khi khách chọn vé (ví dụ: adult)" required>
            <input className={inputClass} required disabled={published} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={(event) => { setSlugTouched(true); setSlug(event.target.value) }} />
          </Field>
          <Field label="Ngôn ngữ" required>
            <select className={inputClass} disabled={published} value={locale} onChange={(event) => setLocale(event.target.value)}>
              <option value="vi">Tiếng Việt (vi)</option>
              <option value="en">Tiếng Anh (en)</option>
            </select>
          </Field>
        </FormGrid>
      </form>
    </Drawer>
  )
}

/* ------------------------------------------------------------ price rules */

export function PriceRuleDrawer({
  rule,
  onClose,
  onSaved,
}: {
  rule: AdminCinemaPriceRule | null
  onClose: () => void
  onSaved: () => void
}) {
  const venues = useAdminResource(() => listAdminCinemaVenues({ limit: 50 }), [], 'Không tải được danh sách rạp.')
  const classes = useAdminResource(() => listAdminCinemaTicketClasses({ limit: 100 }), [], 'Không tải được hạng vé.')
  const [venueId, setVenueId] = useState(rule?.venueId ?? '')
  const [ticketClassId, setTicketClassId] = useState(rule?.ticketClassId ?? '')
  const [formatSlug, setFormatSlug] = useState(rule?.formatSlug ?? '')
  const [days, setDays] = useState<number[]>(rule ? [rule.dayOfWeek] : [1, 2, 3, 4])
  const [startsLocalTime, setStartsLocalTime] = useState(rule?.startsLocalTime ?? '08:00')
  const [endsLocalTime, setEndsLocalTime] = useState(rule?.endsLocalTime ?? '23:59')
  const [validFrom, setValidFrom] = useState(rule?.validFrom ?? new Date().toISOString().slice(0, 10))
  const [validUntil, setValidUntil] = useState(rule?.validUntil ?? '')
  const [priority, setPriority] = useState(rule?.priority ?? 0)
  const [amount, setAmount] = useState(rule?.amount ?? '')
  const [feeAmount, setFeeAmount] = useState(rule?.feeAmount ?? '0')
  const [currency, setCurrency] = useState(rule?.currency ?? 'VND')
  const [progress, setProgress] = useState('')
  const mutation = useAdminMutation()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!days.length) {
      mutation.setError('Chọn ít nhất một ngày trong tuần.')
      return
    }
    const parsedAmount = parseMoneyInput(amount)
    if (!parsedAmount.ok) {
      mutation.setError(`Giá vé: ${parsedAmount.error}`)
      return
    }
    const parsedFee = feeAmount.trim() ? parseMoneyInput(feeAmount, { allowZero: true }) : ({ ok: true, value: '0' } as const)
    if (!parsedFee.ok) {
      mutation.setError(`Phí dịch vụ: ${parsedFee.error}`)
      return
    }
    const base = (dayOfWeek: number): AdminCinemaPriceRuleInput => ({
      venueId,
      ticketClassId,
      formatSlug: formatSlug || null,
      dayOfWeek,
      startsLocalTime,
      endsLocalTime,
      validFrom,
      validUntil: validUntil || null,
      priority: Number(priority),
      amount: parsedAmount.value,
      feeAmount: parsedFee.value,
      currency,
    })
    const result = await mutation.run(async () => {
      if (rule) return updateAdminCinemaPriceRule(rule.id, base(days[0]!), rule.updatedAt)
      let last: unknown
      for (const [index, day] of days.entries()) {
        setProgress(`Đang tạo ${index + 1}/${days.length}…`)
        last = await createAdminCinemaPriceRule(base(day))
      }
      return last
    })
    setProgress('')
    if (result) onSaved()
  }

  return (
    <Drawer
      open
      width="max-w-2xl"
      title={rule ? `Sửa quy tắc giá v${rule.version}` : 'Thêm quy tắc giá'}
      description={rule ? 'Chỉ bản nháp mới được sửa. Để đổi giá đã xuất bản, hãy tạo bản sửa đổi.' : 'Chọn nhiều ngày để tạo một quy tắc nháp cho mỗi ngày.'}
      onClose={onClose}
      footer={
        <>
          <span className="mr-auto self-center text-xs text-[#6b7080]">{progress}</span>
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>Hủy</button>
          <button type="submit" form="price-rule-form" className="admin-button admin-button-primary" disabled={mutation.pending}>
            {mutation.pending ? 'Đang lưu…' : 'Lưu'}
          </button>
        </>
      }
    >
      <form id="price-rule-form" className="space-y-4" onSubmit={(event) => void submit(event)}>
        <ErrorNotice error={mutation.error ?? (venues.error || classes.error || null)} />
        <FormGrid>
          <Field label="Rạp" required>
            <select className={inputClass} required value={venueId} onChange={(event) => setVenueId(event.target.value)}>
              <option value="">Chọn rạp…</option>
              {(venues.data?.data ?? []).filter((v) => v.status !== 'archived' || v.id === venueId).map((venue) => (
                <option key={venue.id} value={venue.id}>{venue.name} ({statusLabel(venue.status)})</option>
              ))}
            </select>
          </Field>
          <Field label="Hạng vé" required>
            <select className={inputClass} required value={ticketClassId} onChange={(event) => setTicketClassId(event.target.value)}>
              <option value="">Chọn hạng vé…</option>
              {(classes.data?.data ?? []).filter((c) => c.status !== 'archived' || c.id === ticketClassId).map((item) => (
                <option key={item.id} value={item.id}>{item.label} · {item.locale} ({statusLabel(item.status)})</option>
              ))}
            </select>
          </Field>
          <Field label="Định dạng" hint="Để trống để áp dụng mọi định dạng">
            <input className={inputClass} list="price-formats" pattern="[a-z0-9]+(-[a-z0-9]+)*" value={formatSlug} onChange={(event) => setFormatSlug(event.target.value.toLowerCase())} />
            <datalist id="price-formats">{formatOptions.map((item) => <option key={item} value={item} />)}</datalist>
          </Field>
          <Field label="Độ ưu tiên" hint="Số lớn hơn được ưu tiên khi trùng điều kiện">
            <input type="number" className={inputClass} min={-100} max={100} value={priority} onChange={(event) => setPriority(Number(event.target.value))} />
          </Field>
        </FormGrid>
        <fieldset>
          <legend className="text-xs font-bold text-[#3b4152]">Ngày trong tuần<span className="ml-0.5 text-[#d03b3b]">*</span></legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {weekdayLabels.map((label, day) => {
              const selected = days.includes(day)
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    setDays((current) =>
                      rule ? [day] : selected ? current.filter((item) => item !== day) : [...current, day].sort(),
                    )
                  }
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold ${selected ? 'border-[#034ea2] bg-[#034ea2] text-white' : 'border-[#d5dbe6] bg-white text-[#3b4152]'}`}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </fieldset>
        <FormGrid>
          <Field label="Từ giờ" required>
            <input type="time" className={inputClass} required value={startsLocalTime} onChange={(event) => setStartsLocalTime(event.target.value)} />
          </Field>
          <Field label="Đến giờ" required>
            <input type="time" className={inputClass} required value={endsLocalTime} onChange={(event) => setEndsLocalTime(event.target.value)} />
          </Field>
          <Field label="Hiệu lực từ ngày" required>
            <input type="date" className={inputClass} required value={validFrom} onChange={(event) => setValidFrom(event.target.value)} />
          </Field>
          <Field label="Hiệu lực đến ngày" hint="Để trống nếu không giới hạn">
            <input type="date" className={inputClass} value={validUntil} onChange={(event) => setValidUntil(event.target.value)} />
          </Field>
          <Field label="Giá vé" hint="Số nguyên, ví dụ 90000" required>
            <input className={inputClass} required inputMode="numeric" pattern="[0-9]{1,15}" value={amount} onChange={(event) => setAmount(event.target.value)} />
          </Field>
          <Field label="Phí dịch vụ" hint="Số nguyên, mặc định 0">
            <input className={inputClass} inputMode="numeric" pattern="[0-9]{0,15}" value={feeAmount} onChange={(event) => setFeeAmount(event.target.value)} />
          </Field>
          <Field label="Tiền tệ" required>
            <input className={inputClass} required maxLength={3} pattern="[A-Z]{3}" value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} />
          </Field>
        </FormGrid>
      </form>
    </Drawer>
  )
}
