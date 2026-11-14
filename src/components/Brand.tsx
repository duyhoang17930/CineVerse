import { Link } from '../components'

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link to="/" aria-label="CineVerse Cinema trang chủ" className="shrink-0">
      <img
        src={inverse ? '/assets/cineverse-logo-inverse.svg' : '/assets/cineverse-logo.svg'}
        alt="CineVerse Cinema"
        className="h-auto w-24 lg:w-[115px]"
      />
    </Link>
  )
}
