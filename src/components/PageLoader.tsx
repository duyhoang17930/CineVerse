/** Brand-orange ring spinner. Under reduced motion the ring stays still. */
function Spinner({ className = 'size-8' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={
        'inline-block animate-spin rounded-full border-[3px] border-brand/20 border-t-brand ' +
        className
      }
    />
  )
}

/** Shown while a page's code is loading (route-level Suspense fallback). */
export function PageLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="grid min-h-screen place-items-center bg-white px-4"
    >
      <div className="flex flex-col items-center gap-6">
        <img src="/assets/cineverse-logo.svg" alt="CineVerse Cinema" className="h-auto w-32" />
        <Spinner className="size-9" />
        <p className="text-sm text-muted">Đang tải…</p>
      </div>
    </div>
  )
}

/** Compact loader for a section whose data is loading. */
export function InlineLoader({ label = 'Đang tải…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-10 text-sm text-muted">
      <Spinner className="size-5" />
      <span>{label}</span>
    </div>
  )
}
