import { Link } from '../components'

export function Brand({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link to="/" aria-label="Galaxy Cinema trang chủ" className="shrink-0">
      <img
        src={
          inverse
            ? '/assets/reference/galaxy-cinema-d6507e38.svg'
            : '/assets/reference/galaxy-cinema-dc3db847.png'
        }
        alt="Galaxy Cinema"
        className="h-auto w-24 lg:w-[115px]"
      />
    </Link>
  )
}
