# Retail service

Retail owns versioned product prices, inventory, carts and CineTag orders. Product reads include only published
products with a current published price. Images use the private `retail-private` bucket; Retail returns a signed
URL only while rights owner/reference are present and current, and Storage rechecks those rights when signing.
Products, SKUs, prices and inventory start empty. No product, stock, price, or fulfilment promises are seeded.

Cart updates set an absolute quantity and are safe to retry. Checkout reads the current published price, locks
inventory in SKU order, reserves all requested quantities in the same transaction, snapshots each line and clears
the cart. A failure rolls back the order and all stock changes. Awaiting-payment orders expire after
`RETAIL_ORDER_TTL_SECONDS` (900 seconds in development); cancellation and the expiry worker release reserved stock
exactly once. The production TTL must be explicitly configured.

Retail orders remain separate from ticket orders. The current payment scaffold accepts Booking orders only, so no
retail payment or fulfilment flow is enabled. No shipping address or return policy is collected or promised. The
gateway must pass a verified actor ID; clients never supply price, currency or stock values. Use a dedicated
`cineverse_retail_runtime` database login and a distinct `RETAIL_SERVICE_TOKEN` shared with the future Gateway.
Retail uses only Supabase's publishable key for private Storage signing and never receives a service-role key.
