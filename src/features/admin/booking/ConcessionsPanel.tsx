import { useState, type FormEvent } from 'react'
import {
  commandAdminConcessionPrice,
  createAdminConcessionDraft,
  deleteAdminConcessionDraft,
  listAdminConcessionPrices,
  updateAdminConcessionDraft,
  type AdminBookingConcessionRecord,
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
  localeOptions,
  parseAmount,
  statusOptions,
  useConfirmTarget,
  viDateTime,
  type OfferPermissions,
} from './shared'

type ConcessionAction = 'publish' | 'archive' | 'revise' | 'delete'

interface FormState {
  code: string
  locale: string
  label: string
  amount: string
  currency: string
  validFrom: string
  validUntil: string
  sourceOwner: string
  sourceReference: string
}

const emptyForm = (): FormState => ({
  code: '',
  locale: 'vi',
  label: '',
  amount: '',
  currency: 'VND',
  validFrom: toLocalInputValue(new Date(Date.now() + 5 * 60_000).toISOString()),
  validUntil: '',
  sourceOwner: 'CineVerse staff console',
  sourceReference: 'Admin console booking offers',
})

function formFromRecord(record: AdminBookingConcessionRecord): FormState {
  return {
    code: record.code,
    locale: record.locale,
    label: record.label,
    amount: record.amount,
    currency: record.currency,
    validFrom: toLocalInputValue(record.validFrom),
    validUntil: toLocalInputValue(record.validUntil),
    sourceOwner: record.sourceOwner ?? 'CineVerse staff console',
    sourceReference: record.sourceReference ?? 'Admin console booking offers',
  }
}

export function ConcessionsPanel({
  access,
  onChanged,
}: {
  access: OfferPermissions
  onChanged: () => void
}) {
  const [status, setStatus] = useState<AdminOfferStatus | ''>('')
  const [locale, setLocale] = useState('')
  const [currentOnly, setCurrentOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const pager = useCursorPager()
  const list = useAdminResource(
    () =>
      listAdminConcessionPrices({
        ...(status ? { status } : {}),
        ...(locale ? { locale } : {}),
        ...(currentOnly ? { current: true } : {}),
        ...(query ? { q: query } : {}),
        ...(pager.cursor ? { cursor: pager.cursor } : {}),
        limit: 20,
      }),
    [status, locale, currentOnly, query, pager.cursor],
    'Không tải được bảng giá bắp nước.',
  )

  const [editing, setEditing] = useState<AdminBookingConcessionRecord | 'new' | null>(null)
  const [history, setHistory] = useState<AdminBookingConcessionRecord | null>(null)
  const confirm = useConfirmTarget<{
    action: ConcessionAction
    row: AdminBookingConcessionRecord
  }>()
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
      const deleted = await mutation.run(() => deleteAdminConcessionDraft(row.id, row.updatedAt))
      if (!deleted) return
      confirm.close()
      refresh()
      return
    }
    const result = await mutation.run(() =>
      commandAdminConcessionPrice(row.id, { action, expectedUpdatedAt: row.updatedAt }),
    )
    if (!result) return
    confirm.close()
    refresh()
    if (action === 'revise') setEditing(result.data)
  }

  const columns: Array<Column<AdminBookingConcessionRecord>> = [
    {
      key: 'item',
      header: 'Món',
      render: (row) => (
        <div>
          <p className="font-bold text-[#1f2433]">{row.label}</p>
          <p className="mt-0.5 font-mono text-[10px] text-[#8a90a0]">
            {row.code} · {row.locale} · v{row.version}
          </p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Giá',
      align: 'right',
      render: (row) => (
        <span className="font-extrabold">{formatMoney(row.amount, row.currency)}</span>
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
      render: (row) => (
        <div>
          <OfferStatusBadge status={row.status} current={row.isCurrent} />
          {row.publishedAt && (
            <p className="mt-1 text-[10px] text-[#8a90a0]">
              Xuất bản {viDateTime(row.publishedAt)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Nguồn',
      render: (row) => (
        <div className="max-w-48 text-xs">
          <p className="truncate">{row.sourceOwner ?? 'Chưa ghi nhận'}</p>
          <p
            className="mt-0.5 truncate text-[10px] text-[#8a90a0]"
            title={row.sourceReference ?? ''}
          >
            {row.sourceReference ?? '—'}
          </p>
        </div>
      ),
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
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            setQuery(search.trim())
            pager.reset()
          }}
        >
          <Field label="Tìm theo mã hoặc tên">
            <input
              className={inputClass}
              value={search}
              maxLength={80}
              placeholder="combo-1-big"
              onChange={(event) => setSearch(event.target.value)}
            />
          </Field>
          <button type="submit" className="admin-button admin-button-secondary">
            Tìm
          </button>
        </form>
        <label className="flex h-10 items-center gap-2 text-sm font-bold text-[#3b4152]">
          <input
            type="checkbox"
            checked={currentOnly}
            onChange={(event) => {
              setCurrentOnly(event.target.checked)
              pager.reset()
            }}
          />
          Chỉ giá đang áp dụng
        </label>
      </Toolbar>

      <Panel
        title="Bảng giá bắp nước"
        description="Mỗi mã món có nhiều phiên bản giá. Giá đã xuất bản không thể sửa; hãy tạo phiên bản mới rồi xuất bản để thay thế."
        padded={false}
        actions={
          access.canManage && (
            <button
              type="button"
              className="admin-button admin-button-primary"
              onClick={() => setEditing('new')}
            >
              Tạo bản nháp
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
          caption="Bảng giá bắp nước"
          empty={
            <div className="p-5">
              <EmptyState
                title="Không có giá nào phù hợp"
                body="Thử đổi bộ lọc hoặc tạo bản nháp mới."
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
        <ConcessionForm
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
                entityType: 'concession_price',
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

function confirmCopy(action: ConcessionAction, row: AdminBookingConcessionRecord) {
  const name = `${row.label} (v${row.version})`
  switch (action) {
    case 'publish':
      return {
        title: 'Xuất bản giá bắp nước?',
        body: (
          <>
            <p>
              <strong>{name}</strong> sẽ được dùng cho thanh toán từ {viDateTime(row.validFrom)} với
              giá {formatMoney(row.amount, row.currency)}.
            </p>
            <p className="mt-2">
              Phiên bản đang xuất bản của cùng mã <code>{row.code}</code> ({row.locale}) bị chồng
              thời gian sẽ tự động kết thúc tại thời điểm bắt đầu của phiên bản này, hoặc được lưu
              trữ nếu bắt đầu muộn hơn. Sau khi xuất bản, giá không thể chỉnh sửa.
            </p>
          </>
        ),
        confirm: 'Xuất bản',
        danger: false,
      }
    case 'archive':
      return {
        title: 'Lưu trữ giá này?',
        body: (
          <p>
            <strong>{name}</strong> sẽ ngừng áp dụng ngay cho các lượt thanh toán mới. Nếu không có
            phiên bản khác đang xuất bản, món này sẽ không thể bán cho đến khi có giá mới.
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
            Một bản nháp mới được sao chép từ <strong>{name}</strong>. Phiên bản hiện tại vẫn được
            giữ nguyên cho đến khi bạn xuất bản bản nháp.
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
            Bản nháp <strong>{name}</strong> sẽ bị xóa vĩnh viễn. Bản nháp chưa từng được dùng khi
            thanh toán nên thao tác này an toàn.
          </p>
        ),
        confirm: 'Xóa bản nháp',
        danger: true,
      }
  }
}

function ConcessionForm({
  record,
  onClose,
  onSaved,
}: {
  record: AdminBookingConcessionRecord | null
  onClose: () => void
  onSaved: () => void
}) {
  const [form, setForm] = useState<FormState>(() => (record ? formFromRecord(record) : emptyForm()))
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  const mutation = useAdminMutation()
  const set = (key: keyof FormState, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const next: Partial<Record<keyof FormState, string>> = {}
    const amount = parseAmount(form.amount)
    const validFrom = fromLocalInputValue(form.validFrom)
    const validUntil = form.validUntil ? fromLocalInputValue(form.validUntil) : null
    if (!record && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(form.code)) {
      next.code = 'Chỉ dùng chữ thường, số và dấu gạch ngang (ví dụ combo-1-big).'
    }
    if (!form.label.trim()) next.label = 'Nhập tên hiển thị.'
    if (amount === null) next.amount = 'Giá phải là số nguyên không âm (VND).'
    if (!/^[A-Z]{3}$/.test(form.currency)) next.currency = 'Mã tiền tệ gồm 3 chữ in hoa.'
    if (!validFrom) next.validFrom = 'Chọn thời điểm bắt đầu.'
    if (form.validUntil && !validUntil) next.validUntil = 'Thời điểm kết thúc không hợp lệ.'
    if (validFrom && validUntil && Date.parse(validUntil) <= Date.parse(validFrom)) {
      next.validUntil = 'Kết thúc phải sau thời điểm bắt đầu.'
    }
    if (!form.sourceOwner.trim()) next.sourceOwner = 'Nhập nguồn phê duyệt.'
    if (!form.sourceReference.trim()) next.sourceReference = 'Nhập tham chiếu.'
    setErrors(next)
    if (Object.keys(next).length || amount === null || !validFrom) return

    const terms = {
      label: form.label.trim(),
      amount,
      currency: form.currency,
      validFrom,
      validUntil,
      sourceOwner: form.sourceOwner.trim(),
      sourceReference: form.sourceReference.trim(),
    }
    const result = await mutation.run(() =>
      record
        ? updateAdminConcessionDraft(record.id, { ...terms, expectedUpdatedAt: record.updatedAt })
        : createAdminConcessionDraft({ ...terms, code: form.code, locale: form.locale }),
    )
    if (result) onSaved()
  }

  return (
    <Drawer
      open
      title={record ? `Sửa bản nháp · v${record.version}` : 'Tạo bản nháp giá bắp nước'}
      description="Bản nháp chưa được dùng cho thanh toán cho đến khi được xuất bản."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>
            Hủy
          </button>
          <button
            type="submit"
            form="concession-form"
            className="admin-button admin-button-primary"
            disabled={mutation.pending}
          >
            {mutation.pending ? 'Đang lưu…' : 'Lưu bản nháp'}
          </button>
        </>
      }
    >
      <form
        id="concession-form"
        className="space-y-4"
        onSubmit={(event) => void submit(event)}
        noValidate
      >
        <ErrorNotice error={mutation.error} />
        <FormGrid>
          <Field
            label="Mã món"
            required
            error={errors.code}
            hint={record ? 'Mã và ngôn ngữ cố định cho mọi phiên bản.' : 'Ví dụ: combo-1-big'}
          >
            <input
              className={inputClass}
              value={form.code}
              disabled={Boolean(record)}
              maxLength={80}
              onChange={(event) => set('code', event.target.value.toLowerCase())}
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
          <Field label="Tên hiển thị" required error={errors.label} className="sm:col-span-2">
            <input
              className={inputClass}
              value={form.label}
              maxLength={160}
              onChange={(event) => set('label', event.target.value)}
            />
          </Field>
          <Field label="Giá" required error={errors.amount} hint="Số nguyên, đơn vị đồng (VND).">
            <input
              className={inputClass}
              inputMode="numeric"
              value={form.amount}
              onChange={(event) => set('amount', event.target.value)}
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
