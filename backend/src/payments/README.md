# payments

Standalone payments module. It knows nothing about branches, terminals or service requests: a payment has an
opaque `referenceId` (uuid) supplied by the caller, an amount in paisa and a provider. It has no controllers;
`ServiceRequestsModule` imports `PaymentsModule` and uses `PaymentsService`.

## Public API (`PaymentsService`)

- `initiate(session, { referenceId, amountPaisa, currency, provider, description, returnUrl(paymentId) })` asks the
  provider first (no database transaction is open during the network call), then stores the attempt (`initiated`) and
  returns `{ paymentId, provider, method, url, fields }` for the browser redirect.
- `verify(session, paymentId, params, expectedReferenceId)` re-verifies with the provider using the amount and
  provider reference STORED on the payment (never values from the browser). Returns the decided payment
  (`verified` / `failed`, or still `initiated` when the provider cannot confirm yet). A decided payment is returned
  as is, so repeating is safe. The caller (not this module) decides what a verified payment means.
- `statusByReference(session, ids)` summarises attempts per reference: `unpaid` / `initiated` / `verified` / `failed`.

## Providers (`providers/`)

Each implements `PaymentProvider { initiate, verify }`; network calls use native `fetch` with
`AbortSignal.timeout(PAYMENT_REQUEST_TIMEOUT_MS)`. Errors are `PaymentProviderError` (`not_configured` -> 503,
`unavailable` -> 502).

| Provider | Initiate | Verify |
| --- | --- | --- |
| eSewa | HTML form POST to `{ESEWA_BASE_URL}/api/epay/main/v2/form` with an HMAC-SHA256 signature | Status API (`ESEWA_STATUS_BASE_URL`, derived from the base URL when unset) and the signed return payload; `COMPLETE` with the stored amount |
| Khalti | `POST /epayment/initiate/` (`Authorization: Key <secret>`) | `POST /epayment/lookup/` with the stored `pidx`; `Completed` with the stored amount |
| Fonepay | Redirect (GET) with an HMAC-SHA512 verification value | Verification value of the return parameters, amount and reference compared |

Only a confirmed status AND matching amount and reference counts as `verified`; mismatches are `failed`, unknown or
pending states stay `initiated`.

## Table `payments`

`reference_id`, `provider`, `amount_paisa` (> 0), `currency` (`NPR`), `status` (`initiated|verified|failed`),
`provider_ref`, `provider_transaction_id`, `raw` (provider response, no secrets), `verified_at`. Unique
`(provider, provider_ref)`; unique `(provider, provider_transaction_id)` where set, so one provider transaction can never
settle two payments. RLS follows the owning service request (business members with `request:read`, platform staff).

## Config

`src/config/payment.config.ts` (`PAYMENT_*`, `ESEWA_*`, `KHALTI_*`, `FONEPAY_*`; see `.env.example`). Sandbox URLs are
defaults outside production only; production requires explicit URLs and credentials.

## Tests

`src/payments/test/`: provider specs with a mocked `fetch` (tampered signature, amount mismatch, expired, pending),
`payments.service.spec.ts`. Real-database coverage is in `test/service-requests/service-requests.db-spec.ts`.
