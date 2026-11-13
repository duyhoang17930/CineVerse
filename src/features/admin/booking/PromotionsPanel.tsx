import { useState, type FormEvent } from 'react'
import {
  commandAdminPromotionCampaign,
  createAdminPromotionDraft,
  deleteAdminPromotionDraft,
  listAdminPromotionCampaigns,
  updateAdminPromotionDraft,
  type AdminBookingPromotionRecord,
  type AdminOfferStatus,
} from '../../../api/admin-booking'
import {
  ConfirmDialog,
  DataTable,
  Drawer,
  EmptyState,
  ErrorNotice,
  Field,
  FormGrid,
  Notice,
  Pager,
  Panel,
  Toolbar,
  formatMoney,
  fromLocalInputValue,
  inputClass,
  toLocalInputValue,
  useAdminMutation,
  useAdminResource,
  useCursorPager,
  type Column,
} from '../ui'
import {
  OfferHistoryDrawer,
  OfferStatusBadge,
  UsageMeter,
  localeOptions,
  parseAmount,
  statusOptions,
  useConfirmTarget,
  viDateTime,
  viNumber,
  type OfferPermissions,
} from './shared'

type PromotionAction = 'publish' | 'archive' | 'revise' | 'delete'

interface FormState {
  code: string
  locale: string
  label: string
  currency: string
  discountType: 'fixed' | 'basis_points'
  /** VND for fixed, percent (e.g. "10" or "12.5") for basis points. */
  discountValue: string
  maximumDiscount: string
  minimumTicketSubtotal: string
  maximumRedemptions: string
  maximumPerMember: string
  validFrom: string
  validUntil: string
  fundingOwner: string
  sourceOwner: string
  sourceReference: string
}

const emptyForm = (): FormState => ({
  code: '',
  locale: 'vi',
  label: '',
  currency: 'VND',
  discountType: 'basis_points',
  discountValue: '',
  maximumDiscount: '',
  minimumTicketSubtotal: '0',
  maximumRedemptions: '',
  maximumPerMember: '1',
  validFrom: toLocalInputValue(new Date(Date.now() + 5 * 60_000).toISOString()),
  validUntil: '',
  fundingOwner: 'CineVerse Marketing',
  sourceOwner: 'CineVerse staff console',
  sourceReference: 'Admin console booking offers',
})

function formFromRecord(record: AdminBookingPromotionRecord): FormState {
  return {
    code: '',
    locale: record.locale,
    label: record.label,
    currency: record.currency,
    discountType: record.discountType,
    discountValue:
      record.discountType === 'basis_points'
        ? String(Number(record.discountValue) / 100)
        : record.discountValue,
    maximumDiscount: record.maximumDiscount,
    minimumTicketSubtotal: record.minimumTicketSubtotal,
    maximumRedemptions: String(record.maximumRedemptions),
    maximumPerMember: String(record.maximumPerMember),
    validFrom: toLocalInputValue(record.validFrom),
    validUntil: toLocalInputValue(record.validUntil),
    fundingOwner: record.fundingOwner ?? 'CineVerse Marketing',
    sourceOwner: record.sourceOwner ?? 'CineVerse staff console',
    sourceReference: record.sourceReference ?? 'Admin console booking offers',
  }
}

export function discountText(row: AdminBookingPromotionRecord): string {
  return row.discountType === 'fixed'
    ? formatMoney(row.discountValue, row.currency)
    : `${(Number(row.discountValue) / 100).toLocaleString('vi-VN')}%`
}

export function PromotionsPanel({
  access,
  onChanged,
}: {
  access: OfferPermissions
  onChanged: () => void
}) {
  const [status, setStatus] = useState<AdminOfferStatus | ''>('')
  const [locale, setLocale] = useState('')
  const [currentOnly, setCurrentOnly] = useState(false)
  const pager = useCursorPager()
  const list = useAdminResource(
    () =>
      listAdminPromotionCampaigns({
        ...(status ? { status } : {}),
        ...(locale ? { locale } : {}),
        ...(currentOnly ? { current: true } : {}),
        ...(pager.cursor ? { cursor: pager.cursor } : {}),
        limit: 20,
      }),
    [status, locale, currentOnly, pager.cursor],
    'Không tải được danh sách khuyến mãi.',
  )
  const [editing, setEditing] = useState<AdminBookingPromotionRecord | 'new' | null>(null)
  const [history, setHistory] = useState<AdminBookingPromotionRecord | null>(null)
  const confirm = useConfirmTarget<{ action: PromotionAction; row: AdminBookingPromotionRecord }>()
  const mutation = useAdminMutation()

  const refresh = () => {
    list.reload()
    onChanged()
  }

  const runAction = async () => {
    const target = confirm.target
    if (!target) return
    const { action, row } = target
    if (action === 'delete') {
      const deleted = await mutation.run(() => deleteAdminPromotionDraft(row.id, row.updatedAt))
      if (!deleted) return
      confirm.close()
      refresh()
      return
    }
    const result = await mutation.run(() =>
      commandAdminPromotionCampaign(row.id, { action, expectedUpdatedAt: row.updatedAt }),
    )
    if (!result) return
    confirm.close()
    refresh()
    if (action === 'revise') setEditing(result.data)
  }

  const columns: Array<Column<AdminBookingPromotionRecord>> = [
    {
      key: 'promotion',
      header: 'Khuyến mãi',
      render: (row) => (
        <div>
          <p className="font-bold text-[#1f2433]">{row.label}</p>
          <p className="mt-0.5 font-mono text-[10px] text-[#8a90a0]">
            {row.locale} · v{row.version} · {row.fundingOwner ?? 'Chưa có đơn vị tài trợ'}
          </p>
        </div>
      ),
    },
    {
      key: 'discount',
      header: 'Mức giảm',
      render: (row) => (
        <div className="text-xs">
          <p className="text-sm font-extrabold text-[#f58020]">{discountText(row)}</p>
          <p className="mt-0.5 text-[#8a90a0]">
            Tối đa {formatMoney(row.maximumDiscount, row.currency)}
          </p>
        </div>
      ),
    },
    {
      key: 'eligibility',
      header: 'Điều kiện',
      render: (row) => (
        <div className="text-xs">
          <p>Vé tối thiểu {formatMoney(row.minimumTicketSubtotal, row.currency)}</p>
          <p className="mt-0.5 text-[#8a90a0]">
            {viNumber(row.maximumPerMember)} lượt / thành viên
          </p>
        </div>
      ),
    },
    {
      key: 'usage',
      header: 'Sử dụng',
      render: (row) => (
        <div>
          <UsageMeter
            used={row.reservationCount + row.redemptionCount}
            maximum={row.maximumRedemptions}
          />
          <p className="mt-1 text-[10px] text-[#8a90a0]">
            {viNumber(row.reservationCount)} đang giữ · {viNumber(row.redemptionCount)} đã dùng
          </p>
        </div>
      ),
    },
    {
      key: 'window',
      header: 'Hiệu lực',
      render: (row) => (
        <div className="text-xs">
          <p>Từ {viDateTime(row.validFrom)}</p>
          <p className="mt-0.5 text-[#8a90a0]">
            {row.validUntil ? `Đến ${viDateTime(row.validUntil)}` : 'Không có ngày kết thúc'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (row) => <OfferStatusBadge status={row.status} current={row.isCurrent} />,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Thao tác</span>,
      align: 'right',
      render: (row) => (
        <div className="flex flex-wrap justify-end gap-1.5">
          {row.status === 'draft' && access.canManage && (
            <button
              type="button"
              className="admin-button admin-button-secondary admin-button-sm"
              onClick={() => setEditing(row)}
            >
              Sửa
            </button>
          )}
          {row.status === 'draft' && access.canPublish && (
            <button
              type="button"
              className="admin-button admin-button-primary admin-button-sm"
              onClick={() => confirm.open({ action: 'publish', row })}
            >
              Xuất bản
            </button>
          )}
          {row.status === 'draft' && access.canManage && (
            <button
              type="button"
              className="admin-button admin-button-ghost-danger admin-button-sm"
              onClick={() => confirm.open({ action: 'delete', row })}
            >
              Xóa
            </button>
          )}
          {row.status !== 'draft' && access.canManage && (
            <button
              type="button"
              className="admin-button admin-button-blue admin-button-sm"
              onClick={() => confirm.open({ action: 'revise', row })}
            >
              Tạo phiên bản mới
            </button>
          )}
          {row.status === 'published' && access.canPublish && (
            <button
              type="button"
              className="admin-button admin-button-ghost-danger admin-button-sm"
              onClick={() => confirm.open({ action: 'archive', row })}
            >
              Lưu trữ
            </button>
          )}
          <button
            type="button"
            className="admin-button admin-button-secondary admin-button-sm"
            onClick={() => setHistory(row)}
          >
            Lịch sử
          </button>
        </div>
      ),
    },
  ]

  const rows = list.data?.data ?? []
  const dialog = confirm.target ? confirmCopy(confirm.target.action, confirm.target.row) : null

  return (
    <>
      <Toolbar>
        <Field label="Trạng thái">
          <select
            className={inputClass}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as AdminOfferStatus | '')
              pager.reset()
            }}
          >
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Ngôn ngữ">
          <select
            className={inputClass}
            value={locale}
            onChange={(event) => {
              setLocale(event.target.value)
              pager.reset()
            }}
          >
            {localeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        <label className="flex h-10 items-center gap-2 text-sm font-bold text-[#3b4152]">
          <input
            type="checkbox"
            checked={currentOnly}
            onChange={(event) => {
              setCurrentOnly(event.target.checked)
              pager.reset()
            }}
          />
          Chỉ khuyến mãi đang chạy
        </label>
      </Toolbar>

      <Panel
        title="Chương trình khuyến mãi"
        description="Mã voucher chỉ được nhập một lần khi tạo và được lưu dưới dạng băm; hệ thống không bao giờ hiển thị lại mã. Điều khoản đã xuất bản không thể sửa."
        padded={false}
        actions={
          access.canManage && (
            <button
              type="button"
              className="admin-button admin-button-primary"
              onClick={() => setEditing('new')}
            >
              Tạo khuyến mãi
            </button>
          )
        }
      >
        {list.error && (
          <div className="p-4">
            <ErrorNotice error={list.error} />
          </div>
        )}
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          loading={list.loading}
          caption="Chương trình khuyến mãi"
          empty={
            <div className="p-5">
              <EmptyState
                title="Chưa có khuyến mãi nào"
                body="Tạo bản nháp khuyến mãi, kiểm tra điều khoản rồi xuất bản để áp dụng khi thanh toán."
              />
            </div>
          }
        />
        <Pager
          hasPrevious={pager.hasPrevious}
          hasNext={Boolean(list.data?.page.nextCursor)}
          onPrevious={pager.previous}
          onNext={() => pager.next(list.data?.page.nextCursor)}
          summary={list.loading ? 'Đang tải…' : `${rows.length} bản ghi trên trang này`}
        />
      </Panel>

      {editing !== null && (
        <PromotionForm
          record={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            refresh()
          }}
        />
      )}

      <ConfirmDialog
        open={dialog !== null}
        title={dialog?.title ?? ''}
        body={dialog?.body}
        confirmLabel={dialog?.confirm ?? ''}
        tone={dialog?.danger ? 'danger' : 'primary'}
        pending={mutation.pending}
        error={mutation.error}
        onConfirm={() => void runAction()}
        onCancel={() => {
          mutation.setError(null)
          confirm.close()
        }}
      />

      <OfferHistoryDrawer
        target={
          history
            ? {
                entityType: 'promotion_campaign',
                id: history.id,
                title: `${history.label} · v${history.version}`,
              }
            : null
        }
        onClose={() => setHistory(null)}
      />
    </>
  )
}

function confirmCopy(action: PromotionAction, row: AdminBookingPromotionRecord) {
  const name = `${row.label} (v${row.version})`
  switch (action) {
    case 'publish':
      return {
        title: 'Xuất bản khuyến mãi?',
        body: (
          <>
            <p>
              <strong>{name}</strong>: giảm {discountText(row)} (tối đa{' '}
              {formatMoney(row.maximumDiscount, row.currency)}), tổng{' '}
              {viNumber(row.maximumRedemptions)} lượt, {viNumber(row.maximumPerMember)} lượt mỗi
              thành viên, từ {viDateTime(row.validFrom)}.
            </p>
            <p className="mt-2">
              Sau khi xuất bản, điều khoản không thể chỉnh sửa. Nếu mã voucher này đang có một phiên
              bản xuất bản khác, hãy lưu trữ phiên bản đó trước.
            </p>
          </>
        ),
        confirm: 'Xuất bản',
        danger: false,
      }
    case 'archive':
      return {
        title: 'Lưu trữ khuyến mãi?',
        body: (
          <p>
            <strong>{name}</strong> sẽ không còn nhận lượt sử dụng mới. Các lượt đang giữ chỗ vẫn
            được xử lý theo đơn hàng tương ứng.
          </p>
        ),
        confirm: 'Lưu trữ',
        danger: true,
      }
    case 'revise':
      return {
        title: 'Tạo phiên bản mới?',
        body: (
          <p>
            Bản nháp mới sao chép điều khoản và giữ nguyên mã voucher của <strong>{name}</strong>,
            với bộ đếm lượt dùng bắt đầu từ 0. Để xuất bản bản nháp, cần lưu trữ phiên bản đang xuất
            bản của cùng mã.
          </p>
        ),
        confirm: 'Tạo bản nháp',
        danger: false,
      }
    default:
      return {
        title: 'Xóa bản nháp?',
        body: (
          <p>
            Bản nháp <strong>{name}</strong> sẽ bị xóa vĩnh viễn.
          </p>
        ),
        confirm: 'Xóa bản nháp',
        danger: true,
      }
  }
}

function PromotionForm({
  record,
  onClose,
  onSaved,
}: {
  record: AdminBookingPromotionRecord | null
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState<FormState>(() => (record ? formFromRecord(record) : emptyForm()))
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  const mutation = useAdminMutation()
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const next: Partial<Record<keyof FormState, string>> = {}
    const code = form.code.trim()
    if ((!record || code) && !/^[A-Za-z0-9][A-Za-z0-9_-]{3,39}$/.test(code)) {
      next.code = 'Mã gồm 4–40 ký tự: chữ, số, gạch ngang hoặc gạch dưới.'
    }
    if (!form.label.trim()) next.label = 'Nhập tên chương trình.'
    if (!/^[A-Z]{3}$/.test(form.currency)) next.currency = 'Mã tiền tệ gồm 3 chữ in hoa.'

    let discountValue: number | null = null
    if (form.discountType === 'basis_points') {
      const percent = Number(form.discountValue.replace(',', '.'))
      const basisPoints = Math.round(percent * 100)
      if (!Number.isFinite(percent) || basisPoints <= 0 || basisPoints > 10_000) {
        next.discountValue = 'Phần trăm phải lớn hơn 0 và tối đa 100.'
      } else discountValue = basisPoints
    } else {
      discountValue = parseAmount(form.discountValue)
      if (!discountValue) next.discountValue = 'Mức giảm phải là số nguyên dương (VND).'
    }
    const maximumDiscount = parseAmount(form.maximumDiscount)
    if (!maximumDiscount) next.maximumDiscount = 'Giảm tối đa phải là số nguyên dương (VND).'
    else if (form.discountType === 'fixed' && discountValue && maximumDiscount < discountValue) {
      next.maximumDiscount = 'Giảm tối đa phải lớn hơn hoặc bằng mức giảm cố định.'
    }
    const minimumTicketSubtotal = parseAmount(form.minimumTicketSubtotal || '0')
    if (minimumTicketSubtotal === null) next.minimumTicketSubtotal = 'Phải là số nguyên không âm.'
    const maximumRedemptions = Number(form.maximumRedemptions)
    const maximumPerMember = Number(form.maximumPerMember)
    if (!Number.isInteger(maximumRedemptions) || maximumRedemptions <= 0) {
      next.maximumRedemptions = 'Tổng lượt phải là số nguyên dương.'
    }
    if (!Number.isInteger(maximumPerMember) || maximumPerMember <= 0) {
      next.maximumPerMember = 'Số lượt phải là số nguyên dương.'
    } else if (maximumPerMember > maximumRedemptions) {
      next.maximumPerMember = 'Không được vượt quá tổng lượt.'
    }
    const validFrom = fromLocalInputValue(form.validFrom)
    const validUntil = form.validUntil ? fromLocalInputValue(form.validUntil) : null
    if (!validFrom) next.validFrom = 'Chọn thời điểm bắt đầu.'
    if (form.validUntil && !validUntil) next.validUntil = 'Thời điểm kết thúc không hợp lệ.'
    if (validFrom && validUntil && Date.parse(validUntil) <= Date.parse(validFrom)) {
      next.validUntil = 'Kết thúc phải sau thời điểm bắt đầu.'
    }
    if (!form.fundingOwner.trim()) next.fundingOwner = 'Nhập đơn vị tài trợ.'
    if (!form.sourceOwner.trim()) next.sourceOwner = 'Nhập nguồn phê duyệt.'
    if (!form.sourceReference.trim()) next.sourceReference = 'Nhập tham chiếu.'
    setErrors(next)
    if (
      Object.keys(next).length ||
      discountValue === null ||
      !maximumDiscount ||
      minimumTicketSubtotal === null ||
      !validFrom
    ) {
      return
    }

    const terms = {
      label: form.label.trim(),
      currency: form.currency,
      discountType: form.discountType,
      discountValue,
      maximumDiscount,
      minimumTicketSubtotal,
      maximumRedemptions,
      maximumPerMember,
      validFrom,
      validUntil,
      fundingOwner: form.fundingOwner.trim(),
      sourceOwner: form.sourceOwner.trim(),
      sourceReference: form.sourceReference.trim(),
    }
    const result = await mutation.run(() =>
      record
        ? updateAdminPromotionDraft(record.id, {
            ...terms,
            ...(code ? { code } : {}),
            expectedUpdatedAt: record.updatedAt,
          })
        : createAdminPromotionDraft({ ...terms, code, locale: form.locale }),
    )
    if (result) {
      setForm((prev) => ({ ...prev, code: '' }))
      onSaved()
    }
  }

  return (
    <Drawer
      open
      width="max-w-2xl"
      title={record ? `Sửa khuyến mãi · v${record.version}` : 'Tạo khuyến mãi'}
      description="Bản nháp không áp dụng khi thanh toán cho đến khi được xuất bản."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>
            Hủy
          </button>
          <button
            type="submit"
            form="promotion-form"
            className="admin-button admin-button-primary"
            disabled={mutation.pending}
          >
            {mutation.pending ? 'Đang lưu…' : 'Lưu bản nháp'}
          </button>
        </>
      }
    >
      <form
        id="promotion-form"
        className="space-y-4"
        onSubmit={(event) => void submit(event)}
        noValidate
      >
        <ErrorNotice error={mutation.error} />
        <Notice>
          Mã voucher được chuẩn hóa thành chữ in hoa và chỉ lưu dạng băm. Hãy ghi lại mã ở nơi an
          toàn — sau khi lưu, hệ thống không thể hiển thị lại.
        </Notice>
        <FormGrid>
          <Field
            label={record ? 'Mã voucher mới (không bắt buộc)' : 'Mã voucher'}
            required={!record}
            error={errors.code}
            hint={record ? 'Để trống để giữ mã hiện tại.' : 'Ví dụ: GALAXY10'}
          >
            <input
              className={`${inputClass} font-mono uppercase`}
              value={form.code}
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => set('code', event.target.value)}
            />
          </Field>
          <Field label="Ngôn ngữ" required>
            <select
              className={inputClass}
              value={form.locale}
              disabled={Boolean(record)}
              onChange={(event) => set('locale', event.target.value)}
            >
              <option value="vi">Tiếng Việt (vi)</option>
              <option value="en">Tiếng Anh (en)</option>
            </select>
          </Field>
          <Field label="Tên chương trình" required error={errors.label} className="sm:col-span-2">
            <input
              className={inputClass}
              value={form.label}
              maxLength={120}
              onChange={(event) => set('label', event.target.value)}
            />
          </Field>
          <Field label="Loại giảm giá" required>
            <select
              className={inputClass}
              value={form.discountType}
              onChange={(event) =>
                set('discountType', event.target.value as FormState['discountType'])
              }
            >
              <option value="basis_points">Theo phần trăm</option>
              <option value="fixed">Số tiền cố định</option>
            </select>
          </Field>
          <Field
            label={form.discountType === 'fixed' ? 'Mức giảm (VND)' : 'Mức giảm (%)'}
            required
            error={errors.discountValue}
            hint={form.discountType === 'fixed' ? undefined : 'Ví dụ: 10 hoặc 12,5'}
          >
            <input
              className={inputClass}
              inputMode="decimal"
              value={form.discountValue}
              onChange={(event) => set('discountValue', event.target.value)}
            />
          </Field>
          <Field label="Giảm tối đa (VND)" required error={errors.maximumDiscount}>
            <input
              className={inputClass}
              inputMode="numeric"
              value={form.maximumDiscount}
              onChange={(event) => set('maximumDiscount', event.target.value)}
            />
          </Field>
          <Field label="Giá trị vé tối thiểu (VND)" error={errors.minimumTicketSubtotal}>
            <input
              className={inputClass}
              inputMode="numeric"
              value={form.minimumTicketSubtotal}
              onChange={(event) => set('minimumTicketSubtotal', event.target.value)}
            />
          </Field>
          <Field label="Tổng số lượt" required error={errors.maximumRedemptions}>
            <input
              className={inputClass}
              inputMode="numeric"
              value={form.maximumRedemptions}
              onChange={(event) => set('maximumRedemptions', event.target.value)}
            />
          </Field>
          <Field label="Lượt tối đa mỗi thành viên" required error={errors.maximumPerMember}>
            <input
              className={inputClass}
              inputMode="numeric"
              value={form.maximumPerMember}
              onChange={(event) => set('maximumPerMember', event.target.value)}
            />
          </Field>
          <Field label="Tiền tệ" required error={errors.currency}>
            <input
              className={inputClass}
              value={form.currency}
              maxLength={3}
              onChange={(event) => set('currency', event.target.value.toUpperCase())}
            />
          </Field>
          <Field label="Đơn vị tài trợ" required error={errors.fundingOwner}>
            <input
              className={inputClass}
              value={form.fundingOwner}
              maxLength={160}
              onChange={(event) => set('fundingOwner', event.target.value)}
            />
          </Field>
          <Field label="Bắt đầu hiệu lực" required error={errors.validFrom}>
            <input
              type="datetime-local"
              className={inputClass}
              value={form.validFrom}
              onChange={(event) => set('validFrom', event.target.value)}
            />
          </Field>
          <Field
            label="Kết thúc hiệu lực"
            error={errors.validUntil}
            hint="Để trống nếu không có ngày kết thúc."
          >
            <input
              type="datetime-local"
              className={inputClass}
              value={form.validUntil}
              onChange={(event) => set('validUntil', event.target.value)}
            />
          </Field>
          <Field label="Nguồn phê duyệt" required error={errors.sourceOwner}>
            <input
              className={inputClass}
              value={form.sourceOwner}
              maxLength={160}
              onChange={(event) => set('sourceOwner', event.target.value)}
            />
          </Field>
          <Field label="Tham chiếu" required error={errors.sourceReference}>
            <input
              className={inputClass}
              value={form.sourceReference}
              maxLength={1000}
              onChange={(event) => set('sourceReference', event.target.value)}
            />
          </Field>
        </FormGrid>
      </form>
    </Drawer>
  )
}
