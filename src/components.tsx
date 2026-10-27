import {
  createContext,
  useContext,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react'
import type { Article, Cinema, Movie, Product, Promotion } from './types'
import { routeSlug } from './data'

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

export function PageHeading({
  title,
  eyebrow,
  description,
  crumbs = [],
  action,
}: {
  title: string
  eyebrow?: string
  description?: string
  crumbs?: string[]
  action?: ReactNode
}) {
  return (
    <div className="mb-8">
      {crumbs.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold text-muted">
          <Link to="/" className="hover:text-brand">
            Trang chủ
          </Link>
          {crumbs.map((crumb, i) => (
            <span key={i} className="flex items-center gap-2">
              <Icon name="chevron" size={12} />
              <span>{crumb}</span>
            </span>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          {eyebrow && (
            <div className="mb-2 text-[11px] font-black uppercase tracking-[.2em] text-brand">
              {eyebrow}
            </div>
          )}
          <h1 className="text-3xl font-black tracking-tight text-ink sm:text-4xl">{title}</h1>
          {description && (
            <p className="mt-3 max-w-2xl text-sm leading-7 text-muted sm:text-base">
              {description}
            </p>
          )}
        </div>
        {action}
      </div>
    </div>
  )
}

export function SectionHeading({
  title,
  subtitle,
  action,
  className = '',
}: {
  title: string
  subtitle?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={'mb-5 flex items-end justify-between gap-4 ' + className}>
      <div>
        <h2 className="text-xl font-black tracking-tight text-ink sm:text-2xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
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

export function Pill({
  children,
  color = 'gray',
}: {
  children: ReactNode
  color?: 'gray' | 'orange' | 'green' | 'black'
}) {
  const styles = {
    gray: 'bg-[#f1f1f3] text-[#62626b]',
    orange: 'bg-[#fff0e3] text-[#b75207]',
    green: 'bg-[#e8f7ef] text-[#16834b]',
    black: 'bg-black/75 text-white',
  }
  return (
    <span
      className={
        'inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ' +
        styles[color]
      }
    >
      {children}
    </span>
  )
}

export function PosterImage({
  src,
  alt,
  className = '',
  fallback = '/assets/reference/fallback-poster.svg',
}: {
  src?: string
  alt: string
  className?: string
  fallback?: string
}) {
  return (
    <img
      src={src || fallback}
      alt={alt}
      loading="lazy"
      className={className}
      onError={(event) => {
        event.currentTarget.onerror = null
        event.currentTarget.src = fallback
      }}
    />
  )
}

export function MovieCard({ movie, compact = false }: { movie: Movie; compact?: boolean }) {
  return (
    <article className="group min-w-0">
      <Link
        to={'/movies/' + movie.slug}
        className="relative block overflow-hidden rounded-2xl bg-[#e7e7ea] shadow-sm ring-1 ring-black/5"
      >
        <PosterImage
          src={movie.poster}
          alt={movie.title}
          className={
            'aspect-[2/3] w-full object-cover transition duration-500 group-hover:scale-[1.04] ' +
            (compact ? 'max-h-64' : '')
          }
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/0 to-black/10 opacity-90" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {movie.age && <Pill color="black">{movie.age}</Pill>}
          {movie.imax && <Pill color="orange">IMAX</Pill>}
        </div>
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
          <span className="flex items-center gap-1 text-xs font-black">
            <Icon name="star" size={14} className="fill-[#ffc54f] text-[#ffc54f]" />
            {movie.score.toFixed(1)}
          </span>
          <span className="rounded-lg bg-white/15 px-2 py-1 text-[10px] font-bold backdrop-blur">
            {movie.duration} phút
          </span>
        </div>
      </Link>
      <div className="pt-3">
        <Link
          to={'/movies/' + movie.slug}
          className="line-clamp-2 min-h-10 text-sm font-extrabold leading-5 text-ink transition hover:text-brand"
        >
          {movie.title}
        </Link>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Link
            to={'/booking?movie=' + movie.slug}
            className="rounded-lg bg-brand px-2 py-2 text-center text-[10px] font-black text-white transition hover:bg-brand-dark"
          >
            MUA VÉ
          </Link>
          <button
            className="rounded-lg border border-line bg-white px-2 py-2 text-[10px] font-black text-muted hover:border-brand hover:text-brand"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent('cine-toast', {
                  detail: 'Trailer sẽ được mở khi có dữ liệu phim.',
                }),
              )
            }
          >
            TRAILER
          </button>
        </div>
      </div>
    </article>
  )
}

export function ArticleCard({
  article,
  horizontal = false,
}: {
  article: Article
  horizontal?: boolean
}) {
  const basePath =
    article.category === 'Bình luận phim'
      ? '/reviews/'
      : article.category === 'Phim hay tháng'
        ? '/movies/monthly/'
        : '/blog/'
  return (
    <Link
      to={basePath + article.slug}
      className={
        'group overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-0.5 hover:shadow-lg ' +
        (horizontal ? 'grid grid-cols-[130px_1fr] sm:grid-cols-[190px_1fr]' : 'block')
      }
    >
      <PosterImage
        src={article.image}
        alt={article.title}
        className={'w-full object-cover ' + (horizontal ? 'h-full min-h-32' : 'aspect-[16/9]')}
      />
      <div className="p-4">
        <div className="mb-2 flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-brand">
          {article.category}
          <span className="size-1 rounded-full bg-[#c7c7cc]" />
          {article.date}
        </div>
        <h3 className="line-clamp-2 text-base font-black leading-6 text-ink group-hover:text-brand">
          {article.title}
        </h3>
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted">{article.excerpt}</p>
        <div className="mt-3 flex items-center gap-3 text-[10px] font-bold text-muted">
          <span>{article.views} lượt xem</span>
          <span className="flex items-center gap-1">
            <Icon name="heart" size={13} /> Thích
          </span>
        </div>
      </div>
    </Link>
  )
}

export function CinemaCard({ cinema }: { cinema: Cinema }) {
  return (
    <Link
      to={'/cinemas/' + cinema.slug}
      className="group overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-1 hover:shadow-xl"
    >
      <div className="relative">
        <PosterImage
          src={cinema.image}
          alt={cinema.name}
          className="aspect-[16/9] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 text-white">
          <div className="text-[10px] font-black uppercase tracking-widest text-orange-200">
            {cinema.city}
          </div>
          <h3 className="mt-1 text-lg font-black">{cinema.name}</h3>
        </div>
      </div>
      <div className="p-4">
        <p className="flex items-start gap-2 text-xs leading-5 text-muted">
          <Icon name="location" size={15} className="mt-0.5 shrink-0 text-brand" />
          {cinema.address}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {cinema.features.slice(0, 3).map((f) => (
            <Pill key={f}>{f}</Pill>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between text-xs font-black text-brand">
          XEM LỊCH CHIẾU <Icon name="arrow" size={15} />
        </div>
      </div>
    </Link>
  )
}

export function PromotionCard({ promotion }: { promotion: Promotion }) {
  return (
    <Link
      to={'/promotions/' + promotion.slug}
      className="group overflow-hidden rounded-2xl border border-line bg-white transition hover:shadow-xl"
    >
      <PosterImage
        src={promotion.image}
        alt={promotion.title}
        className="aspect-[16/9] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
      />
      <div className="p-4">
        <Pill color="orange">Ưu đãi</Pill>
        <h3 className="mt-3 line-clamp-2 font-black leading-6 text-ink group-hover:text-brand">
          {promotion.title}
        </h3>
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted">{promotion.excerpt}</p>
        <span className="mt-4 inline-flex items-center gap-2 text-xs font-black text-brand">
          KHÁM PHÁ <Icon name="arrow" size={15} />
        </span>
      </div>
    </Link>
  )
}

export function ProductCard({
  product,
  onAdd,
}: {
  product: Product
  onAdd: (product: Product) => void
}) {
  return (
    <article className="group overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-1 hover:shadow-xl">
      <Link
        to={'/cinetag/' + routeSlug(product.category)}
        className="relative block overflow-hidden bg-[#f3f3f5]"
      >
        <PosterImage
          src={product.image}
          alt={product.title}
          className="aspect-square w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <span className="absolute left-3 top-3">
          <Pill color="orange">CineTag</Pill>
        </span>
      </Link>
      <div className="p-4">
        <div className="text-[10px] font-black uppercase tracking-widest text-muted">
          {product.category}
        </div>
        <h3 className="mt-2 line-clamp-2 min-h-10 text-sm font-black leading-5">{product.title}</h3>
        <div className="mt-3 flex items-center justify-between gap-2">
          <strong className="text-base text-brand">
            {product.price.toLocaleString('vi-VN')} ₫
          </strong>
          <button
            onClick={() => onAdd(product)}
            aria-label={'Thêm ' + product.title + ' vào giỏ'}
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff0e3] text-brand transition hover:bg-brand hover:text-white"
          >
            <Icon name="cart" />
          </button>
        </div>
      </div>
    </article>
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

export function InfoCard({
  icon,
  title,
  children,
}: {
  icon: IconName
  title: string
  children: ReactNode
}) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <div className="mb-3 grid size-10 place-items-center rounded-xl bg-[#fff0e3] text-brand">
        <Icon name={icon} />
      </div>
      <h3 className="font-black text-ink">{title}</h3>
      <div className="mt-2 text-sm leading-6 text-muted">{children}</div>
    </div>
  )
}

export function Stat({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-[#f7f7f8] px-3 py-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-brand shadow-sm">
        <Icon name={icon} size={16} />
      </span>
      <span>
        <span className="block text-[10px] font-bold uppercase tracking-wider text-muted">
          {label}
        </span>
        <strong className="mt-0.5 block text-sm text-ink">{value}</strong>
      </span>
    </div>
  )
}
