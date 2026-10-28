# Backend implementation decisions

Status: P0 technical defaults recorded 2026-10-28. This is not approval to launch, import live customer/commercial data, or enable a payment provider. Product, security, finance and platform owners must approve the decisions assigned to them before the affected phases.

## Defaults adopted for the foundation

| Topic             | Working decision                                                                                                                                                                       | Owner / gate                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Node runtime      | Node 22 LTS, compatible with the installed 22.22.0 runtime; pin the major in repository and container configuration. Express 5 is the HTTP framework.                                  | Platform can update the pin after a compatibility/build check.                                     |
| Workspace         | Keep React at repository root. Add npm workspaces under services and packages. No UI folder move in this phase.                                                                        | Accepted for P1.                                                                                   |
| Service boundary  | Public Express gateway plus identity, catalog/content, cinema/scheduling, booking/reservations, payments, CineTag and support owners.                                                  | Domain owners may adjust boundaries before their migrations.                                       |
| Browser API       | Browser calls the public BFF only. Do not expose service addresses or Supabase business tables.                                                                                        | Accepted; frontend cutover remains P12.                                                            |
| Supabase topology | Target one project/database per data-owning service, plus central Auth. Use one hosted `cineverse-dev` project with isolated schemas and non-login runtime roles for development integration; do not connect production data. | Platform/finance approve production project count, region, backup tier and cost. Validate dev grants before service credentials are issued. |
| Session approach  | Prefer BFF-managed Secure, HttpOnly, SameSite cookies with CSRF/origin checks.                                                                                                         | Security/frontend approve refresh, cookie domain, CSRF token and guest retrieval before P3.        |
| Booking atomicity | One Booking service owns seat inventory, holds and ticket orders so hold-to-order transitions can be transactional. Payments owns another database; payment completion crosses a saga. | Review with booking operations before P6.                                                          |
| Events            | Domain changes publish through transactional outboxes. A durable broker is required before P13.                                                                                        | Platform selects provider, delivery guarantees, retention and dead-letter policy before P13.       |
| Payment           | No provider is selected or activated. Implement a provider-neutral contract only after agreement and sandbox instructions exist.                                                       | Finance/payment approves currency, settlement, callbacks, late-payment and refund rules before P9. |
| Data and media    | No live import in foundation. UI captures are synthetic until freshness, publication and rights are verified.                                                                          | Cinema/content/legal owners approve sources and assets before P4/P5.                               |
| Guest checkout    | Do not infer policy from anonymous UI. Guest order access stays unimplemented until secure ticket retrieval is approved.                                                               | Product/security decision before P3/P7.                                                            |
| Hosting           | Local Docker Compose for development. No production hosting vendor or public endpoint is selected.                                                                                     | Platform selects cloud, network, domains, secrets, SLO/RPO/RTO and on-call before P14.             |

## Deferred inputs that block later work

- P2: Create the hosted `cineverse-dev` project, select its region/database version, validate role denial, and record backup/restore evidence. Production project count/cost and service credentials remain owner decisions.
- P3: identity providers, verification/recovery, cookie/CSRF design, profile fields, consent, guest policy, retention and staff roles.
- P4/P5: authoritative movie/content/media and cinema/schedule/pricing sources, import owners, publication workflow and rights.
- P6/P7: hold duration, seat limits, order expiration, guest access, fees and approved ticket/concession inventory.
- P8: promotion funding, validity, eligibility, stacking, caps, Stars accounting and compensation.
- P9: contracted providers, sandbox access, provider signatures, settlement/refund policy and late-success resolution.
- P10/P11: product stock/fulfilment and support staffing/retention.
- P13/P14: broker, hosting topology, alert owners, restore objectives and release/incident process.

These inputs do not block the framework skeleton. Affected phases remain gated until the owner records an answer; examples and local data stay synthetic.
