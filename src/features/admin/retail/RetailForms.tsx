import { useEffect, useState, type FormEvent } from 'react'
import {
  adjustAdminRetailStock,
  createAdminRetailPriceVersion,
  createAdminRetailProduct,
  createAdminRetailVariant,
  updateAdminRetailProduct,
  updateAdminRetailVariant,
  type AdminRetailCatalogProductDetail,
  type AdminRetailCatalogVariant,
  type AdminRetailMovementReason,
  type AdminRetailStockAdjustmentResult,
} from '../../../api/admin-retail'
import {
  Drawer,
  ErrorNotice,
  Field,
  FormGrid,
  Notice,
  formatMoney,
  formatNumber,
  fromLocalInputValue,
  inputClass,
  textareaClass,
  useAdminMutation,
  parseMoneyInput,
} from '../ui'
import { reasonLabels, slugify, useCommandKey } from './shared'

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const skuPattern = /^[A-Za-z0-9._-]{1,80}$/

function SubmitButtons({
  pending,
  label,
  onClose,
  form,
}: {
  pending: boolean
  label: string
  onClose: () => void
  form: string
}) {
  return (
    <>
      <button type="button" className="admin-button admin-button-secondary" onClick={onClose}>
        Hủy
      </button>
      <button
        type="submit"
        form={form}
        className="admin-button admin-button-primary"
        disabled={pending}
      >
        {pending ? 'Đang lưu…' : label}
      </button>
    </>
  )
}

/* --------------------------------------------------------------- product */

export function ProductDrawer({
  open,
  product,
  onClose,
  onSaved,
}: {
  open: boolean
  product?: AdminRetailCatalogProductDetail
  onClose: () => void
  onSaved?: (product: AdminRetailCatalogProductDetail) => void
}) {
  const editing = Boolean(product)
  const published = product?.status === 'published'
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [category, setCategory] = useState('')
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const mutation = useAdminMutation()
  const command = useCommandKey()

  useEffect(() => {
    if (!open) return
    setTitle(product?.title ?? '')
    setSlug(product?.slug ?? '')
    setSlugTouched(Boolean(product))
    setCategory(product?.category ?? '')
    setDescription(product?.description ?? '')
    setErrors({})
    mutation.setError(null)
    command.rotate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, product?.id])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const next: Record<string, string> = {}
    if (!title.trim()) next.title = 'Nhập tên sản phẩm.'
    if (!slugPattern.test(slug)) next.slug = 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang.'
    if (!slugPattern.test(category)) next.category = 'Danh mục dạng slug, ví dụ: movie-verse.'
    setErrors(next)
    if (Object.keys(next).length) return

    const result = await mutation.run(() =>
      product
        ? updateAdminRetailProduct(
            product.id,
            {
              expectedUpdatedAt: product.updatedAt,
              title: title.trim(),
              description,
              category,
              ...(published || slug === product.slug ? {} : { slug }),
            },
            command.key,
          )
        : createAdminRetailProduct(
            { slug, title: title.trim(), description, category },
            command.key,
          ),
    )
    if (!result) return
    command.rotate()
    if (!product || result.data.slug !== product.slug) {
      window.location.href = `/admin/retail/products/${encodeURIComponent(result.data.slug)}`
      return
    }
    onSaved?.(result.data)
    onClose()
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={editing ? 'Chỉnh sửa sản phẩm' : 'Tạo bản nháp sản phẩm'}
      description={
        published
          ? 'Sản phẩm đang bán: chỉ sửa được tên, mô tả và danh mục. Mọi thay đổi đều được ghi nhật ký.'
          : 'Bản nháp chưa hiển thị với khách hàng cho đến khi được xuất bản.'
      }
      footer={
        <SubmitButtons
          form="retail-product-form"
          pending={mutation.pending}
          label={editing ? 'Lưu thay đổi' : 'Tạo bản nháp'}
          onClose={onClose}
        />
      }
    >
      <form id="retail-product-form" className="space-y-4" onSubmit={submit} noValidate>
        <ErrorNotice error={mutation.error} />
        <Field label="Tên sản phẩm" required error={errors.title}>
          <input
            className={inputClass}
            value={title}
            maxLength={180}
            onChange={(event) => {
              setTitle(event.target.value)
              if (!slugTouched) setSlug(slugify(event.target.value))
            }}
          />
        </Field>
        <FormGrid>
          <Field
            label="Slug (đường dẫn)"
            required
            error={errors.slug}
            hint={
              published ? 'Không thể đổi slug của sản phẩm đã xuất bản.' : 'Ví dụ: minion-kevin'
            }
          >
            <input
              className={`${inputClass} font-mono`}
              value={slug}
              maxLength={160}
              disabled={published}
              onChange={(event) => {
                setSlugTouched(true)
                setSlug(event.target.value.toLowerCase())
              }}
            />
          </Field>
          <Field
            label="Danh mục"
            required
            error={errors.category}
            hint="Ví dụ: movie-verse, fan-wibu"
          >
            <input
              className={`${inputClass} font-mono`}
              value={category}
              maxLength={80}
              onChange={(event) => setCategory(event.target.value.toLowerCase())}
            />
          </Field>
        </FormGrid>
        <Field label="Mô tả" hint={`${description.length}/4000 ký tự`}>
          <textarea
            className={textareaClass}
            value={description}
            maxLength={4000}
            rows={6}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
      </form>
    </Drawer>
  )
}

/* --------------------------------------------------------------- variant */

export function VariantDrawer({
  open,
  productId,
  productStatus,
  variant,
  onClose,
  onSaved,
}: {
  open: boolean
  productId: string
  productStatus: 'draft' | 'published' | 'archived'
  variant?: AdminRetailCatalogVariant
  onClose: () => void
  onSaved: () => void
}) {
  const [sku, setSku] = useState('')
  const [label, setLabel] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const mutation = useAdminMutation()
  const command = useCommandKey()
  const skuLocked = Boolean(variant) && productStatus !== 'draft'

  useEffect(() => {
    if (!open) return
    setSku(variant?.sku ?? '')
    setLabel(variant?.label ?? '')
    setErrors({})
    mutation.setError(null)
    command.rotate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, variant?.id])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const next: Record<string, string> = {}
    if (!skuPattern.test(sku)) next.sku = 'SKU gồm chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.'
    if (!label.trim()) next.label = 'Nhập tên biến thể.'
    setErrors(next)
    if (Object.keys(next).length) return
    const result = await mutation.run(() =>
      variant
        ? updateAdminRetailVariant(
            variant.id,
            { label: label.trim(), ...(skuLocked || sku === variant.sku ? {} : { sku }) },
            command.key,
          )
        : createAdminRetailVariant(productId, { sku, label: label.trim() }, command.key),
    )
    if (!result) return
    command.rotate()
    onSaved()
    onClose()
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={variant ? 'Chỉnh sửa biến thể' : 'Thêm biến thể'}
      description={
        variant
          ? undefined
          : productStatus === 'published'
            ? 'Biến thể mới chỉ hiển thị với khách hàng sau khi được đặt giá.'
            : 'Tồn kho của biến thể bắt đầu từ 0; dùng “Điều chỉnh tồn kho” để nhập hàng.'
      }
      footer={
        <SubmitButtons
          form="retail-variant-form"
          pending={mutation.pending}
          label={variant ? 'Lưu thay đổi' : 'Thêm biến thể'}
          onClose={onClose}
        />
      }
    >
      <form id="retail-variant-form" className="space-y-4" onSubmit={submit} noValidate>
        <ErrorNotice error={mutation.error} />
        <Field
          label="Mã SKU"
          required
          error={errors.sku}
          hint={
            skuLocked
              ? 'SKU của sản phẩm đã xuất bản không thể thay đổi.'
              : 'Ví dụ: CV-MINION-KEVIN-M'
          }
        >
          <input
            className={`${inputClass} font-mono`}
            value={sku}
            maxLength={80}
            disabled={skuLocked}
            onChange={(event) => setSku(event.target.value.toUpperCase())}
          />
        </Field>
        <Field label="Tên biến thể" required error={errors.label} hint="Ví dụ: Size M, Màu xanh">
          <input
            className={inputClass}
            value={label}
            maxLength={120}
            onChange={(event) => setLabel(event.target.value)}
          />
        </Field>
      </form>
    </Drawer>
  )
}

/* ----------------------------------------------------------------- price */

export function PriceDrawer({
  open,
  variant,
  productStatus,
  onClose,
  onSaved,
}: {
  open: boolean
  variant: AdminRetailCatalogVariant | null
  productStatus: 'draft' | 'published' | 'archived'
  onClose: () => void
  onSaved: () => void
}) {
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState('VND')
  const [validFrom, setValidFrom] = useState('')
  const [error, setError] = useState('')
  const mutation = useAdminMutation()
  const command = useCommandKey()

  useEffect(() => {
    if (!open) return
    setAmount('')
    setCurrency(variant?.currentPrice?.currency ?? 'VND')
    setValidFrom('')
    setError('')
    mutation.setError(null)
    command.rotate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, variant?.id])

  if (!variant) return null

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!variant) return
    const parsed = parseMoneyInput(amount)
    if (!parsed.ok) {
      setError(parsed.error)
      return
    }
    const digits = parsed.value
    setError('')
    const from = validFrom ? fromLocalInputValue(validFrom) : null
    const result = await mutation.run(() =>
      createAdminRetailPriceVersion(
        variant.id,
        { amount: digits, currency, ...(from ? { validFrom: from } : {}) },
        command.key,
      ),
    )
    if (!result) return
    command.rotate()
    onSaved()
    onClose()
  }

  const preview = parseMoneyInput(amount)
  const digits = preview.ok ? preview.value : ''
  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`Đặt giá mới · ${variant.label}`}
      description="Mỗi lần đổi giá tạo một phiên bản giá mới không thể sửa. Phiên bản hiện tại sẽ tự kết thúc khi giá mới có hiệu lực."
      footer={
        <SubmitButtons
          form="retail-price-form"
          pending={mutation.pending}
          label={productStatus === 'published' ? 'Áp dụng giá mới' : 'Lưu giá nháp'}
          onClose={onClose}
        />
      }
    >
      <form id="retail-price-form" className="space-y-4" onSubmit={submit} noValidate>
        <ErrorNotice error={mutation.error} />
        {productStatus === 'published' ? (
          <Notice tone="warning">
            Sản phẩm đang bán: giá mới sẽ hiển thị với khách hàng từ thời điểm hiệu lực.
          </Notice>
        ) : (
          <Notice>Giá nháp sẽ được áp dụng khi sản phẩm được xuất bản.</Notice>
        )}
        <div className="rounded-xl border border-[#e3e7ef] bg-[#f7f9fc] px-4 py-3 text-sm">
          <p className="text-xs font-bold text-[#6b7080]">Giá đang áp dụng</p>
          <p className="mt-1 font-extrabold text-[#1f2433]">
            {variant.currentPrice
              ? `${formatMoney(variant.currentPrice.amount, variant.currentPrice.currency)} · phiên bản ${variant.currentPrice.version}`
              : 'Chưa có'}
          </p>
          {variant.pendingPrice && (
            <p className="mt-1 text-xs text-[#6b7080]">
              Giá chờ áp dụng:{' '}
              {formatMoney(variant.pendingPrice.amount, variant.pendingPrice.currency)} (phiên bản{' '}
              {variant.pendingPrice.version})
            </p>
          )}
        </div>
        <FormGrid>
          <Field
            label="Giá bán"
            required
            error={error}
            hint={digits ? formatMoney(digits, currency) : undefined}
          >
            <input
              className={`${inputClass} tabular-nums`}
              inputMode="numeric"
              value={amount}
              placeholder="179000"
              onChange={(event) => setAmount(event.target.value)}
            />
          </Field>
          <Field label="Tiền tệ">
            <select
              className={inputClass}
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
            >
              <option value="VND">VND</option>
              <option value="USD">USD</option>
            </select>
          </Field>
        </FormGrid>
        <Field
          label="Hiệu lực từ"
          hint="Để trống để áp dụng ngay. Thời điểm trong quá khứ sẽ được tính là bây giờ."
        >
          <input
            type="datetime-local"
            className={inputClass}
            value={validFrom}
            onChange={(event) => setValidFrom(event.target.value)}
          />
        </Field>
      </form>
    </Drawer>
  )
}

/* ----------------------------------------------------------------- stock */

const increaseReasons: AdminRetailMovementReason[] = ['restock', 'return']
const decreaseReasons: AdminRetailMovementReason[] = ['damage', 'loss']

export function StockDrawer({
  open,
  variant,
  onClose,
  onSaved,
}: {
  open: boolean
  variant: Pick<AdminRetailCatalogVariant, 'id' | 'sku' | 'label' | 'inventory'> | null
  onClose: () => void
  onSaved: (result: AdminRetailStockAdjustmentResult) => void
}) {
  const [reason, setReason] = useState<AdminRetailMovementReason>('restock')
  const [quantity, setQuantity] = useState('')
  const [direction, setDirection] = useState<1 | -1>(1)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const mutation = useAdminMutation()
  const command = useCommandKey()

  useEffect(() => {
    if (!open) return
    setReason('restock')
    setQuantity('')
    setDirection(1)
    setNote('')
    setError('')
    mutation.setError(null)
    command.rotate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, variant?.id])

  if (!variant) return null
  const available = variant.inventory?.availableQuantity ?? 0
  const reserved = variant.inventory?.reservedQuantity ?? 0
  // Whole, non-negative quantities only: never truncate "3.7" or "5abc" silently.
  const valid = /^\d{1,9}$/.test(quantity.trim())
  const value = valid ? Number(quantity.trim()) : Number.NaN
  const delta = !valid
    ? 0
    : reason === 'count'
      ? value - available
      : increaseReasons.includes(reason)
        ? value
        : decreaseReasons.includes(reason)
          ? -value
          : direction * value
  const after = available + delta

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!variant) return
    if (!valid || (reason !== 'count' && value === 0)) {
      setError(reason === 'count' ? 'Nhập số lượng kiểm kê thực tế.' : 'Nhập số lượng lớn hơn 0.')
      return
    }
    if (delta === 0) {
      setError('Số lượng kiểm kê trùng với tồn kho hiện tại; không cần điều chỉnh.')
      return
    }
    if (after < 0) {
      setError('Tồn kho khả dụng sau điều chỉnh không thể nhỏ hơn 0.')
      return
    }
    if (reason === 'correction' && !note.trim()) {
      setError('Điều chỉnh sai lệch cần ghi chú lý do.')
      return
    }
    setError('')
    const result = await mutation.run(() =>
      adjustAdminRetailStock(
        variant.id,
        {
          delta,
          reasonCode: reason,
          ...(note.trim() ? { note: note.trim() } : {}),
          expectedAvailable: available,
        },
        command.key,
      ),
    )
    if (!result) return
    command.rotate()
    onSaved(result.data)
    onClose()
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Điều chỉnh tồn kho"
      description={`${variant.label} · ${variant.sku}. Mỗi điều chỉnh được ghi vào sổ biến động kho và không thể sửa hoặc xóa.`}
      footer={
        <SubmitButtons
          form="retail-stock-form"
          pending={mutation.pending}
          label="Ghi nhận điều chỉnh"
          onClose={onClose}
        />
      }
    >
      <form id="retail-stock-form" className="space-y-4" onSubmit={submit} noValidate>
        <ErrorNotice error={mutation.error} />
        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            ['Khả dụng', available],
            ['Đang giữ chỗ', reserved],
            ['Sau điều chỉnh', valid ? after : available],
          ].map(([label, amount]) => (
            <div
              key={label as string}
              className="rounded-xl border border-[#e3e7ef] bg-[#f7f9fc] px-3 py-3"
            >
              <p className="text-[11px] font-bold text-[#6b7080]">{label}</p>
              <p
                className={`mt-1 text-xl font-extrabold tabular-nums ${typeof amount === 'number' && amount < 0 ? 'text-[#d03b3b]' : 'text-[#1f2433]'}`}
              >
                {formatNumber(amount as number)}
              </p>
            </div>
          ))}
        </div>
        <Field label="Lý do" required>
          <select
            className={inputClass}
            value={reason}
            onChange={(event) => setReason(event.target.value as AdminRetailMovementReason)}
          >
            {(Object.keys(reasonLabels) as AdminRetailMovementReason[]).map((code) => (
              <option key={code} value={code}>
                {reasonLabels[code]}
                {increaseReasons.includes(code)
                  ? ' (+)'
                  : decreaseReasons.includes(code)
                    ? ' (−)'
                    : ''}
              </option>
            ))}
          </select>
        </Field>
        {reason === 'correction' && (
          <Field label="Chiều điều chỉnh">
            <div className="flex gap-2">
              {([1, -1] as const).map((sign) => (
                <button
                  key={sign}
                  type="button"
                  className={`admin-button admin-button-sm ${direction === sign ? 'admin-button-blue' : 'admin-button-secondary'}`}
                  onClick={() => setDirection(sign)}
                >
                  {sign === 1 ? 'Tăng (+)' : 'Giảm (−)'}
                </button>
              ))}
            </div>
          </Field>
        )}
        <Field
          label={reason === 'count' ? 'Số lượng kiểm kê thực tế' : 'Số lượng'}
          required
          error={error}
          hint={
            reason === 'count' && valid
              ? `Chênh lệch: ${delta > 0 ? '+' : ''}${formatNumber(delta)}`
              : 'Chỉ thay đổi số lượng khả dụng; hàng đang giữ chỗ không bị ảnh hưởng.'
          }
        >
          <input
            className={`${inputClass} tabular-nums`}
            inputMode="numeric"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value.replace(/[^\d]/g, ''))}
          />
        </Field>
        <Field
          label="Ghi chú"
          required={reason === 'correction'}
          hint="Tối đa 500 ký tự, ví dụ số phiếu nhập hoặc biên bản."
        >
          <textarea
            className={textareaClass}
            value={note}
            maxLength={500}
            rows={3}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
      </form>
    </Drawer>
  )
}
