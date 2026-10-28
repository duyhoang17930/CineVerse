# Identity service

The browser calls the gateway at `/api/...`; it never calls these private routes or Supabase Auth directly. The gateway forwards an allow-listed set of identity operations over the private backend network. The Identity service accepts those operations only with the gateway service token.

## Gateway routes

| Method    | Path                      | Purpose                                                                                     |
| --------- | ------------------------- | ------------------------------------------------------------------------------------------- |
| GET       | `/api/auth/csrf`          | Issue the readable CSRF token cookie required for later mutations.                          |
| POST      | `/api/auth/register`      | Create an Auth user; confirmation-required responses do not reveal whether an email exists. |
| POST      | `/api/auth/login`         | Sign in with email and password.                                                            |
| POST      | `/api/auth/logout`        | Revoke the current refresh session when possible and clear the BFF cookie.                  |
| POST      | `/api/auth/refresh`       | Rotate the Supabase refresh token and reseal the session.                                   |
| POST      | `/api/auth/recovery`      | Request a password recovery message with a uniform response.                                |
| POST      | `/api/auth/verify`        | Verify an email/recovery token hash.                                                        |
| POST      | `/api/auth/password`      | Change the current account password.                                                        |
| GET       | `/api/auth/session`       | Return the current user or `null`.                                                          |
| GET/PATCH | `/api/account/profile`    | Read or update only the signed-in user's display name.                                      |
| GET       | `/api/account/membership` | Read membership status and Stars balance.                                                   |
| GET/POST  | `/api/account/consents`   | Read consent history or record an idempotent decision for the configured policy version.    |

Mutations require the CSRF cookie and matching `X-CSRF-Token` header. The gateway applies an in-memory rate limit to auth/account paths; production needs a shared limiter. Session and profile responses use `Cache-Control: no-store`.

## Private Stars accounting

Booking uses the separate `IDENTITY_STARS_SERVICE_TOKEN` to read available balances and reserve, capture or release
Stars for an order. These `/internal/v1/identity/stars/...` routes do not accept browser cookies and are not exposed
through Gateway. Reservations lock the membership row, validate the available ledger balance and append a
reservation entry atomically. Capture records a zero-delta audit entry; release appends the points back. The
operation is keyed by user and order and rejects changed amounts or reused idempotency keys. No Stars balances or
earnings are seeded by this service.

## Runtime configuration

Copy `.env.backend.example` to the ignored root `.env` file. Identity and gateway load that file for local workspace runs; Compose also reads it for variable interpolation. Set the Supabase URL/publishable key, a dedicated Identity database login URL, and random values for `SESSION_COOKIE_SECRET` (32 random bytes encoded as base64), `INTERNAL_SERVICE_TOKEN` (at least 32 random bytes encoded as base64url), `IDENTITY_STARS_SERVICE_TOKEN`, and `IDENTITY_STAFF_SERVICE_TOKEN`. The Stars token is shared only with Booking. The staff token is shared with Gateway and the owner services that verify staff permissions. Support uses a separate `SUPPORT_STAFF_SERVICE_TOKEN` shared only between Gateway and Support. Use a distinct database login that is a member only of `cineverse_identity_runtime`; do not use `service_role` for business-table access.

Generate local secrets in PowerShell with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Keep the outputs in `.env` or the deployment secret manager. The session cookie is encrypted with the first value and expires 12 hours after sign-in. Production cookies use `Secure`, `HttpOnly`, `SameSite=Lax`, and the `__Host-` prefix. The second value is shared only between Gateway and Identity; create separate values for the Identity and Booking Stars endpoints and for the staff permission check used by Gateway and owner services.

In Supabase Auth URL settings, set the Site URL to `SITE_URL`, allow the exact `/auth/callback` and `/auth/recovery` redirects, keep email confirmation enabled, and configure a production SMTP provider before enabling real account flows. Customize the confirmation and password recovery templates to send `{{ .TokenHash }}` and the matching `type` to `{{ .RedirectTo }}`; the frontend callback/recovery pages added in P12 exchange that token through the gateway. Do not use the default link that returns session tokens in the URL fragment. Set the three `CONSENT_*_VERSION` variables only after the corresponding policy text is published and approved; otherwise consent writes return an unavailable response.

Email delivery, account deletion/export, staff-role assignment, guest-order access and production session/domain settings remain gated by owner decisions. The service does not use a Supabase service-role key.
