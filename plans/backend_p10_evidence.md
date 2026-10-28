# P10 evidence — CineTag products and carts

Added `20261028000009_retail_commerce.sql` for source-attributed products and versioned prices, image-rights
metadata, source-attributed stock counters, owner carts, immutable retail order lines and a durable event outbox.
Product images use a private Storage bucket and five-minute signed URLs with a policy that rechecks current rights.
No products, prices, stock, addresses, or fulfillment terms are seeded.

Retail exposes private published product list/detail, owner cart reads and absolute item updates, owner-scoped order
creation, order reads and cancellation. Order creation locks inventory deterministically, checks current prices and
currency, reserves all stock and clears the cart in one transaction. Cancellation and a restart-safe database
expiry worker restore reserved stock once. Product prices and order lines are immutable snapshots. Image paths are
returned only while rights owner/reference are present and any rights expiry remains current.

Retail orders remain separate from ticket booking. Payments does not yet accept retail orders, and no address,
shipping, returns or fulfilment promise is exposed. Hosted migration, source approval and stock contention checks
remain pending until the user creates Supabase and commerce owners provide approved product/price/inventory data.

Checks: backend build and typecheck, Compose config, Prettier, and the existing UI production build. No automated
tests or hosted migration were run.
