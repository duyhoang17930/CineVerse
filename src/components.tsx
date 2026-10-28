import {
  createContext,
  useContext,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react'

type NavigateFn = (to: string) => void
export const NavigationContext = createContext<NavigateFn>(() => undefined)
export const ToastContext = createContext<(message: string) => void>(() => undefined)
export const useNavigate = () => useContext(NavigationContext)
export const useToast = () => useContext(ToastContext)

export function Link({
  to,
  children,
  className = '',
  onClick,
  ...props
}: { to: string; children: ReactNode; className?: string; onClick?: () => void } & Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  'href' | 'children' | 'className' | 'onClick'
>) {
  const navigate = useNavigate()
  return (
    <a
      href={to}
      className={className}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.()
        if (
          event.defaultPrevented ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return
        event.preventDefault()
        navigate(to)
      }}
      {...props}
    >
      {children}
    </a>
  )
}

export type IconName =
  | 'search'
  | 'ticket'
  | 'menu'
  | 'close'
  | 'chevron'
  | 'arrow'
  | 'play'
  | 'star'
  | 'calendar'
  | 'location'
  | 'clock'
  | 'user'
  | 'gift'
  | 'heart'
  | 'share'
  | 'filter'
  | 'plus'
  | 'minus'
  | 'seat'
  | 'film'
  | 'phone'
  | 'check'
  | 'sparkle'
  | 'cart'
  | 'mail'
  | 'info'
  | 'refresh'
  | 'arrow-left'
  | 'external'
  | 'camera'

const iconPaths: Record<IconName, ReactNode> = {
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  ticket: (
    <>
      <path d="M3 8a2 2 0 0 0 0 4v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4a2 2 0 0 0 0-4V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z" />
      <path d="M13 5v2m0 4v2m0 4v2" />
    </>
  ),
  menu: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </>
  ),
  close: (
    <>
      <path d="m18 6-12 12M6 6l12 12" />
    </>
  ),
  chevron: <path d="m9 18 6-6-6-6" />,
  arrow: (
    <>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </>
  ),
  play: <path d="m8 5 12 7-12 7z" />,
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z" />,
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 11h18" />
    </>
  ),
  location: (
    <>
      <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  gift: (
    <>
      <rect x="3" y="8" width="18" height="13" rx="2" />
      <path d="M12 8v13M3 12h18M12 8H8.5a2.5 2.5 0 1 1 2.4-3.2L12 8Zm0 0h3.5a2.5 2.5 0 1 0-2.4-3.2L12 8Z" />
    </>
  ),
  heart: (
    <path d="M20.8 8.8c0 5.4-8.8 11-8.8 11s-8.8-5.6-8.8-11A4.8 4.8 0 0 1 12 6.5a4.8 4.8 0 0 1 8.8 2.3Z" />
  ),
  share: (
    <>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.7 10.7 6.6-4.4m-6.6 9.4 6.6 4.1" />
    </>
  ),
  filter: (
    <>
      <path d="M4 7h16M7 12h10m-7 5h4" />
      <circle cx="8" cy="7" r="1.5" fill="currentColor" />
      <circle cx="15" cy="12" r="1.5" fill="currentColor" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
  minus: <path d="M5 12h14" />,
  seat: (
    <>
      <path d="M7 11V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v6" />
      <path d="M5 11h14a2 2 0 0 1 2 2v4H3v-4a2 2 0 0 1 2-2Zm0 6v4m14-4v4" />
    </>
  ),
  film: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M7 4v16m10-16v16M3 9h4m-4 6h4m10-6h4m-4 6h4" />
    </>
  ),
  phone: (
    <>
      <path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M10 17h4" />
    </>
  ),
  check: <path d="m5 12 4 4L19 6" />,
  sparkle: (
    <>
      <path d="m12 3 1.6 6.4L20 11l-6.4 1.6L12 19l-1.6-6.4L4 11l6.4-1.6z" />
      <path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7z" />
    </>
  ),
  cart: (
    <>
      <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.4L22 8H6" />
      <circle cx="10" cy="20" r="1" />
      <circle cx="18" cy="20" r="1" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5m0-8h.01" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 7v5h-5M4 17v-5h5" />
      <path d="M5.5 9A7 7 0 0 1 18 6l2 1m-16 10 2 1a7 7 0 0 0 12.5-3" />
    </>
  ),
  'arrow-left': (
    <>
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </>
  ),
  external: (
    <>
      <path d="M14 3h7v7m-1-6-9 9" />
      <path d="M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6" />
    </>
  ),
  camera: (
    <>
      <path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z" />
      <circle cx="12" cy="13" r="3" />
    </>
  ),
}

export function Icon({
  name,
  size = 18,
  className = '',
}: {
  name: IconName
  size?: number
  className?: string
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {iconPaths[name]}
    </svg>
  )
}

type ButtonProps = {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'dark'
  size?: 'sm' | 'md' | 'lg'
  className?: string
  disabled?: boolean
  icon?: IconName
  type?: 'button' | 'submit'
}
export function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  icon,
  type = 'button',
}: ButtonProps) {
  const variants = {
    primary:
      'bg-brand text-white hover:bg-brand-dark shadow-[0_8px_20px_-12px_rgba(245,128,32,.9)]',
    secondary: 'bg-[#fff1e6] text-[#ba570b] hover:bg-[#ffe4cc]',
    outline: 'border border-line bg-white text-ink hover:border-brand hover:text-brand',
    ghost: 'text-muted hover:bg-black/5 hover:text-ink',
    dark: 'bg-[#202027] text-white hover:bg-black',
  }
  const sizes = {
    sm: 'min-h-9 rounded-xl px-3 text-xs',
    md: 'min-h-11 rounded-xl px-4 text-sm',
    lg: 'min-h-12 rounded-2xl px-5 text-sm',
  }
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={
        'inline-flex items-center justify-center gap-2 font-extrabold transition disabled:pointer-events-none disabled:opacity-45 ' +
        variants[variant] +
        ' ' +
        sizes[size] +
        ' ' +
        className
      }
    >
      {icon && <Icon name={icon} size={17} />}
      <span>{children}</span>
    </button>
  )
}

export function IconButton({
  name,
  label,
  onClick,
  className = '',
}: {
  name: IconName
  label: string
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={
        'grid size-10 place-items-center rounded-full text-current transition hover:bg-black/5 ' +
        className
      }
    >
      <Icon name={name} />
    </button>
  )
}

export function Breadcrumbs({ items }: { items: string[] }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold text-muted">
      <Link to="/" className="hover:text-brand">
        Trang chủ
      </Link>
      {items.map((x, i) => (
        <span className="flex items-center gap-2" key={i}>
          <Icon name="chevron" size={12} />
          {x}
        </span>
      ))}
    </div>
  )
}

export function EmptyState({
  title,
  detail,
  action,
}: {
  title: string
  detail: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-3xl border border-dashed border-[#d9d9df] bg-white px-6 py-12 text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-[#fff0e3] text-brand">
        <Icon name="film" size={25} />
      </div>
      <h3 className="mt-4 text-lg font-black text-ink">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{detail}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
