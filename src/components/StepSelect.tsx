import { useEffect, useId, useRef, useState } from 'react'

export interface StepOption {
  value: string
  label: string
}

/**
 * CineVerse-style numbered picker ("① Chọn Phim ▾"): a button with an orange step badge that opens a
 * white list panel. Keyboard: Enter/Space/↓ opens, ↑/↓ moves, Enter selects, Esc closes.
 */
export function StepSelect({
  step,
  placeholder,
  value,
  options,
  onChange,
  disabled = false,
  loading = false,
  emptyText = 'Không có lựa chọn',
  label,
}: {
  step: number
  placeholder: string
  value: string
  options: StepOption[]
  onChange: (value: string) => void
  disabled?: boolean
  loading?: boolean
  emptyText?: string
  /** Accessible name for the control, e.g. "Phim". */
  label: string
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const listId = useId()
  const selected = options.find((option) => option.value === value)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])
  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])
  useEffect(() => {
    if (!open) return
    list.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const openList = () => {
    if (disabled) return
    setActive(
      Math.max(
        0,
        options.findIndex((option) => option.value === value),
      ),
    )
    setOpen(true)
  }
  const choose = (option: StepOption) => {
    onChange(option.value)
    setOpen(false)
  }

  return (
    <div ref={root} className="relative min-w-0">
      <button
        type="button"
        aria-label={`${label}: ${selected?.label ?? placeholder}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false)
          else if (!open && ['ArrowDown', 'Enter', ' '].includes(event.key)) {
            event.preventDefault()
            openList()
          } else if (open && event.key === 'ArrowDown') {
            event.preventDefault()
            setActive((index) => Math.min(options.length - 1, index + 1))
          } else if (open && event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((index) => Math.max(0, index - 1))
          } else if (open && event.key === 'Enter' && options[active]) {
            event.preventDefault()
            choose(options[active]!)
          }
        }}
        className="group flex h-12 w-full items-center gap-2 px-3 text-left text-sm disabled:cursor-not-allowed"
      >
        <span
          aria-hidden="true"
          className={
            'grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white ' +
            (disabled ? 'bg-[#f8b97a]' : 'bg-brand')
          }
        >
          {step}
        </span>
        <span
          className={
            'min-w-0 flex-1 truncate ' +
            (disabled ? 'text-[#b4b4b4]' : selected ? 'text-[#333]' : 'text-[#4a4a4a]')
          }
        >
          {loading ? 'Đang tải…' : (selected?.label ?? placeholder)}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className={
            'h-4 w-4 shrink-0 transition-transform ' +
            (open ? 'rotate-180 ' : '') +
            (disabled ? 'text-[#c8c8c8]' : 'text-[#777]')
          }
        >
          <path d="M5 7.5 10 12.5 15 7.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      {open && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 top-full z-30 max-h-80 w-full min-w-[240px] overflow-y-auto border border-[#e5e5e5] bg-white py-1 shadow-[0_8px_24px_rgba(0,0,0,0.12)] md:min-w-[320px]"
        >
          {options.length === 0 && (
            <li className="px-4 py-2.5 text-sm text-muted">{loading ? 'Đang tải…' : emptyText}</li>
          )}
          {options.map((option, index) => (
            <li
              key={option.value}
              role="option"
              aria-selected={option.value === value}
              data-index={index}
              onMouseEnter={() => setActive(index)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(option)}
              className={
                'cursor-pointer px-4 py-2.5 text-sm ' +
                (index === active ? 'bg-[#fff3e8] text-brand ' : 'text-[#333] ') +
                (option.value === value ? 'font-semibold' : '')
              }
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
