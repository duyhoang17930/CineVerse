import { useEffect, useState, type FormEvent } from 'react'
import { PublicApiError } from '../../api/client'
import {
  listAdminRetailProducts,
  readAdminRetailProduct,
  type AdminRetailProduct,
} from '../../api/admin'

export function RetailWorkspace({ slug }: { slug?: string }) {
  return slug ? <RetailProductDetail slug={slug} /> : <RetailProductQueue />
}

function RetailProductQueue() {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [cursor, setCursor] = useState<string | undefined>()
  const [previousCursors, setPreviousCursors] = useState<Array<string | undefined>>([])
  const [products, setProducts] = useState<AdminRetailProduct[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void listAdminRetailProducts({
      limit: 20,
      ...(search ? { q: search } : {}),
      ...(cursor ? { cursor } : {}),
    })
      .then((result) => {
        if (!active) return
        setProducts(result.data)
        setNextCursor(result.page.nextCursor)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setProducts([])
        setNextCursor(null)
        setError(
          reason instanceof PublicApiError
            ? reason.message
            : 'Retail products could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [search, cursor, reloadKey])

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearch(searchInput.trim())
    setCursor(undefined)
    setPreviousCursors([])
  }

  return (
    <section aria-labelledby="retail-products-heading">
      <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
        CineTag operations
      </p>
      <h1
        id="retail-products-heading"
        className="mt-2 text-2xl font-black tracking-tight sm:text-3xl"
      >
        Products and stock
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6d6d77]">
        Review published products, current price versions, and stock counts. Private product media,
        draft records, and customer orders are not shown here.
      </p>

      <div className="mt-6 rounded-2xl border border-[#e4e4e8] bg-white p-4 shadow-sm sm:p-5">
        <form className="flex flex-wrap items-end gap-3" onSubmit={submitSearch}>
          <label className="min-w-56 flex-1 text-xs font-bold">
            Search products
            <input
              className="mt-1.5 h-10 w-full rounded-xl border border-[#d9d9de] px-3 text-sm font-normal outline-none focus:border-[#e36e13] focus:ring-2 focus:ring-[#e36e13]/15"
              value={searchInput}
              maxLength={120}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Name or product slug"
            />
          </label>
          <button className="admin-button admin-button-primary" type="submit">
            Search
          </button>
        </form>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-[#e4e4e8] bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-[#ededf0] px-5 py-4">
          <p className="text-sm font-extrabold">Published Retail catalog</p>
          <p className="text-xs text-[#777781]" aria-live="polite">
            {loading ? 'Loading products…' : `${products.length} records on this page`}
          </p>
        </div>
        {error && <LoadError error={error} retry={() => setReloadKey((key) => key + 1)} />}
        {loading ? (
          <p className="px-5 py-12 text-center text-sm text-[#777781]" role="status">
            Loading products and stock…
          </p>
        ) : products.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#777781]">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Variants</th>
                  <th className="px-5 py-3">Available stock</th>
                  <th className="px-5 py-3">Reserved</th>
                  <th className="px-5 py-3">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {products.map((product) => {
                  const inventory = product.variants.flatMap((variant) =>
                    variant.inventory ? [variant.inventory] : [],
                  )
                  const inventoryIncomplete = inventory.length !== product.variants.length
                  const available = inventory.reduce((sum, row) => sum + row.availableQuantity, 0)
                  const reserved = inventory.reduce((sum, row) => sum + row.reservedQuantity, 0)
                  return (
                    <tr key={product.id}>
                      <td className="px-5 py-4">
                        <a
                          href={`/admin/retail/products/${encodeURIComponent(product.slug)}`}
                          className="font-bold text-[#c85d08] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#e36e13]"
                        >
                          {product.title}
                        </a>
                        <p className="mt-1 font-mono text-[10px] text-[#85858e]">{product.slug}</p>
                      </td>
                      <td className="px-5 py-4 text-xs">{product.category}</td>
                      <td className="px-5 py-4 text-xs">
                        {product.variantCount}
                        {product.variantsTruncated ? '+' : ''}
                      </td>
                      <td className="px-5 py-4 font-bold">
                        {inventoryIncomplete
                          ? '—'
                          : `${product.variantsTruncated ? '≥' : ''}${available}`}
                      </td>
                      <td className="px-5 py-4">
                        {inventoryIncomplete
                          ? '—'
                          : `${product.variantsTruncated ? '≥' : ''}${reserved}`}
                      </td>
                      <td className="px-5 py-4 text-xs">{formatDate(product.updatedAt)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-bold">No published products found</p>
            <p className="mt-1 text-xs text-[#777781]">
              Products appear here after the Retail owner publishes them.
            </p>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#ededf0] px-5 py-3">
          <button
            type="button"
            className="admin-button admin-button-secondary"
            disabled={loading || previousCursors.length === 0}
            onClick={() => {
              const previous = [...previousCursors]
              setCursor(previous.pop())
              setPreviousCursors(previous)
            }}
          >
            Previous
          </button>
          <button
            type="button"
            className="admin-button admin-button-secondary"
            disabled={loading || !nextCursor}
            onClick={() => {
              if (nextCursor) {
                setPreviousCursors([...previousCursors, cursor])
                setCursor(nextCursor)
              }
            }}
          >
            Next page
          </button>
        </div>
      </div>
    </section>
  )
}

function RetailProductDetail({ slug }: { slug: string }) {
  const [product, setProduct] = useState<AdminRetailProduct | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    void readAdminRetailProduct(slug)
      .then((result) => {
        if (active) setProduct(result.data)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setProduct(null)
        setError(
          reason instanceof PublicApiError
            ? reason.message
            : 'Product details could not be loaded.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [slug])

  if (loading) {
    return (
      <p className="py-12 text-center text-sm text-[#777781]" role="status">
        Loading product…
      </p>
    )
  }
  if (error || !product) {
    return (
      <div>
        <a
          href="/admin/retail/products"
          className="text-xs font-extrabold text-[#c85d08] hover:underline"
        >
          ← Back to products
        </a>
        <div
          className="mt-5 rounded-2xl border border-red-200 bg-white p-5 text-sm text-red-700"
          role="alert"
        >
          {error || 'The product was not found.'}
        </div>
      </div>
    )
  }

  return (
    <section aria-labelledby="retail-product-heading">
      <a
        href="/admin/retail/products"
        className="text-xs font-extrabold text-[#c85d08] hover:underline"
      >
        ← Back to products
      </a>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#e36e13]">
            Published product
          </p>
          <h1
            id="retail-product-heading"
            className="mt-2 text-2xl font-black tracking-tight sm:text-3xl"
          >
            {product.title}
          </h1>
          <p className="mt-1 font-mono text-xs text-[#777781]">
            {product.slug} · {product.category}
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700">
          {product.status}
        </span>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,.8fr)]">
        <article className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
          <h2 className="text-sm font-extrabold">Product description</h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#5e5e68]">
            {product.description || 'No description recorded.'}
          </p>
        </article>
        <article className="rounded-2xl border border-[#e4e4e8] bg-white p-5 shadow-sm">
          <h2 className="text-sm font-extrabold">Source and publication</h2>
          <dl className="mt-3 space-y-3 text-xs">
            <Metadata label="Source owner" value={product.sourceOwner} />
            <Metadata label="Source reference" value={product.sourceReference} />
            <Metadata
              label="Published"
              value={product.publishedAt ? formatDate(product.publishedAt) : 'Not recorded'}
            />
            <Metadata label="Last updated" value={formatDate(product.updatedAt)} />
          </dl>
        </article>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-[#e4e4e8] bg-white shadow-sm">
        <div className="border-b border-[#ededf0] px-5 py-4">
          <h2 className="text-sm font-extrabold">Variants, prices, and stock</h2>
          <p className="mt-1 text-xs text-[#777781]">
            Current published prices and inventory snapshots; all values are read-only.
          </p>
        </div>
        {product.variantsTruncated && (
          <p
            className="border-b border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-800"
            role="status"
          >
            Showing the first 100 of {product.variantCount} variants.
          </p>
        )}
        {product.variants.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead className="bg-[#f8f8f9] text-[10px] uppercase tracking-wider text-[#777781]">
                <tr>
                  <th className="px-5 py-3">Variant</th>
                  <th className="px-5 py-3">Current price</th>
                  <th className="px-5 py-3">Available</th>
                  <th className="px-5 py-3">Reserved</th>
                  <th className="px-5 py-3">Sold</th>
                  <th className="px-5 py-3">Inventory source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ededf0]">
                {product.variants.map((variant) => (
                  <tr key={variant.id}>
                    <td className="px-5 py-4">
                      <p className="font-bold">{variant.label}</p>
                      <p className="mt-1 font-mono text-[10px] text-[#85858e]">
                        {variant.sku} · {variant.status}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      {variant.price ? (
                        <>
                          <p className="font-bold">
                            {money(variant.price.amount, variant.price.currency)}
                          </p>
                          <p className="mt-1 text-[10px] text-[#85858e]">
                            v{variant.price.version} · from {formatDate(variant.price.validFrom)}
                          </p>
                          {variant.price.validUntil && (
                            <p className="mt-1 text-[10px] text-[#85858e]">
                              Until {formatDate(variant.price.validUntil)}
                            </p>
                          )}
                          <p className="mt-1 text-[10px] text-[#85858e]">
                            Source: {variant.price.sourceOwner}
                          </p>
                        </>
                      ) : (
                        'No current published price'
                      )}
                    </td>
                    <td className="px-5 py-4 font-bold">
                      {variant.inventory?.availableQuantity ?? '—'}
                    </td>
                    <td className="px-5 py-4">{variant.inventory?.reservedQuantity ?? '—'}</td>
                    <td className="px-5 py-4">{variant.inventory?.soldQuantity ?? '—'}</td>
                    <td className="px-5 py-4 text-xs">
                      {variant.inventory ? (
                        <>
                          <p>{variant.inventory.sourceOwner}</p>
                          <p
                            className="mt-1 max-w-56 truncate text-[10px] text-[#85858e]"
                            title={variant.inventory.sourceReference}
                          >
                            {variant.inventory.sourceReference}
                          </p>
                        </>
                      ) : (
                        'Inventory record missing'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 py-12 text-center text-sm text-[#777781]">No variants are recorded.</p>
        )}
      </div>
      <p className="mt-4 text-xs text-[#777781]">
        Product media remains private in this view. Product publishing and stock adjustments are not
        available.
      </p>
    </section>
  )
}

function Metadata({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="font-bold text-[#777781]">{label}</dt>
      <dd className="mt-0.5 break-words text-[#282830]">{value}</dd>
    </div>
  )
}

function LoadError({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div
      className="mx-5 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      <span>{error}</span>
      <button type="button" className="font-extrabold underline" onClick={retry}>
        Try again
      </button>
    </div>
  )
}

function money(value: string, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(BigInt(value))
  } catch {
    return `${value} ${currency}`
  }
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
