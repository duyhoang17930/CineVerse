import { useId, type ReactNode } from 'react'
import { Link } from '../components'

export function SectionHeading({ children }: { children: ReactNode }) {
  return <h2 className="section-title">{children}</h2>
}
export function Breadcrumb({ title }: { title: string }) {
  return (
    <nav aria-label="Đường dẫn" className="mb-7 flex gap-3 text-sm text-muted">
      <Link to="/">Trang chủ</Link>
      <span aria-hidden="true">/</span>
      <span className="text-ink">{title}</span>
    </nav>
  )
}
export function AgeBadge({ age }: { age?: string }) {
  return age ? (
    <span className="rounded bg-brand px-2 py-1 text-sm font-bold text-white">{age}</span>
  ) : null
}
export function RatingBadge({ score }: { score?: number }) {
  return score === undefined ? null : (
    <span className="bg-black/50 px-3 py-1 font-bold text-white">
      <span className="text-yellow-400">★</span> {score}
    </span>
  )
}
export function Field({
  label,
  children,
  error,
}: {
  label: string
  children: ReactNode
  error?: string
}) {
  const id = useId()
  return (
    <div>
      <label className="ui-label">
        {label}
        {children}
      </label>
      {error && (
        <p id={id} role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
export function Accordion({
  title,
  children,
  open = false,
}: {
  title: string
  children: ReactNode
  open?: boolean
}) {
  return (
    <details open={open || undefined} className="border-b border-line">
      <summary className="cursor-pointer py-5 font-semibold">{title}</summary>
      <div className="pb-6 leading-7">{children}</div>
    </details>
  )
}
export function QuantityStepper({
  name,
  value,
  onChange,
  max = 10,
}: {
  name: string
  value: number
  onChange: (value: number) => void
  max?: number
}) {
  return (
    <div className="flex items-center gap-1 rounded-lg border border-line px-1">
      <button
        type="button"
        aria-label={'Giảm ' + name}
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
        className="size-7 rounded disabled:opacity-30"
      >
        −
      </button>
      <output className="w-5 text-center" aria-label={'Số lượng ' + name}>
        {value}
      </output>
      <button
        type="button"
        aria-label={'Tăng ' + name}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className="size-7 rounded disabled:opacity-30"
      >
        +
      </button>
    </div>
  )
}
export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded bg-gray-50 px-6 py-12 text-center text-muted">
      {children}
    </p>
  )
}
