# Payments service

Payments stores immutable order amount/currency snapshots and idempotent attempt records. Attempt creation first
reads the owner-scoped order through the private API of the service that owns it: Booking for tickets
(`orderType: booking`, the default) or Retail for the CineTag shop (`orderType: retail`). Callers cannot provide an amount, currency,
provider status or redirect URL. Orders must still be awaiting payment, unexpired, and have no pending/failed Stars
reservation.

## VNPay

VNPay (API 2.1.0) is the payment provider. It is enabled when `VNPAY_TMN_CODE` and
`VNPAY_HASH_SECRET` are set; without them, attempts are recorded as `provider_unconfigured` and
`providerAvailable` is false. Never add card number or CVV fields: customers pay on VNPay's page.

1. **Create attempt.** `POST /api/v1/payments/attempts` creates a `pending` attempt with
   `provider_reference` = the attempt id without dashes (`vnp_TxnRef`). It expires with the
   order's seat hold (`vnp_ExpireDate`). The response carries `paymentUrl`, a VNPay link signed
   with HMAC-SHA512. While an order has a pending attempt, the same attempt (and the same,
   deterministic link) is returned, so a customer cannot open two charges for one order.
2. **IPN.** VNPay calls `GET /api/v1/payments/vnpay/ipn` on the public URL registered in the
   VNPay merchant portal (`VNPAY_IPN_URL`; ngrok in local development). The Gateway passes only
   `vnp_*` parameters to Payments, which verifies the signature, terminal code and amount, then:
   - success: asks Booking (`/internal/v1/booking/orders/:id/payment-confirmation`) to confirm
     the hold, sell the seats, capture promotion/Stars benefits and confirm the order. The
     attempt becomes `succeeded`. If the seat hold had already expired, Booking moves the
     order to `reconciliation` and the attempt becomes `late_success` (refund or rebook by staff);
   - success for a shop order: asks Retail (`/internal/v1/retail/orders/:id/payment-confirmation`)
     to mark the order paid and its reserved stock sold. If the order was already cancelled or
     expired, it moves to `reconciliation` and the attempt becomes `late_success`;
   - customer cancelled (code 24): `cancelled`; any other failure: `failed`. The order stays
     payable while its hold lasts.
   Responses follow VNPay's contract: `00` success, `01` unknown transaction, `02` already
   processed, `04` wrong amount, `97` bad signature, `99` error (VNPay retries).
3. **Return.** VNPay sends the customer to `VNPAY_RETURN_URL` (`/payment/vnpay`), which calls
   `GET /api/v1/payments/vnpay/return`. The signed result is verified and applied the same way as
   the IPN, so the result page is correct even if the IPN is late or unreachable.

The attempt row is locked while a result is applied, and every received result is recorded in
`payments.provider_events`, so a repeated or concurrent IPN/return cannot confirm an order twice.

The staff payment-attempt routes are read-only and require the Identity-verified
`payments.reconciliation.read` permission on every request. Until payment-review access is approved for a staff
role, Identity limits this permission to `platform_admin`. Responses omit order and member IDs, provider
references, idempotency hashes, and provider event identifiers/hashes. They are bounded and `no-store`; refund, settlement,
provider, and cross-service audit actions are not exposed by this view.

Set `IDENTITY_SERVICE_URL` and `IDENTITY_STAFF_SERVICE_TOKEN` for the staff API. The Payments database login
uses `cineverse_payments_runtime`. It needs its own URL and a `PAYMENTS_SERVICE_TOKEN` shared only with the
Gateway. Payments calls Booking with `BOOKING_SERVICE_TOKEN` and Retail with
`RETAIL_SERVICE_TOKEN` (at `RETAIL_SERVICE_URL`); it does not query their tables directly. VNPay credentials come only from the
environment and are never logged.
