# service-requests

Businesses no longer create or revoke branches and terminals themselves. They file a service request; paid requests
are provisioned by Fortis staff, revocations are approved by staff. Imports `PaymentsModule` (money) and
`PlatformModule` (`PlatformBusinessesService` creates the branch/terminals inside the provisioning transaction).

## Kinds and lifecycle

| Kind | Price | Created as | Platform action |
| --- | --- | --- | --- |
| `branch_create` | branch + terminal x count | `awaiting_payment` | `provision` once paid -> `provisioned` |
| `terminal_create` | terminal x count | `awaiting_payment` | `provision` once paid -> `provisioned` |
| `terminal_revoke` / `branch_revoke` | 0 | `paid` (ready for review) | `approve-revoke` -> `completed` |

`awaiting_payment -> paid` only through a payment verified by `PaymentsService.verify` whose amount equals the amount
stored on the request. `awaiting_payment -> cancelled` by the business. `reject` by staff from any open state
(a paid request needs a manual refund, recorded in the audit event). Amounts are computed on the server and the used
prices are snapshotted (`price_snapshot`); price changes never alter existing requests.

## Endpoints

See `endpoints-details.md` ("Round 4"). Business: `/businesses/:businessId/{pricing,service-requests...}` (web client only;
create and payment-start need `Idempotency-Key`). Platform: `/platform/service-requests...`, `/platform/pricing`.

## Rules and gotchas

- Business checks are business-wide (`request:create` / `request:read`), so branch-limited members are denied.
- Idempotency: business create and payment-start use Redis idempotency keys; platform actions are idempotent by state
  (compare-and-set on `status`, row lock via `lockView`), so replays return the same result and create nothing twice.
- Under RLS `SELECT ... FOR UPDATE` needs the UPDATE policy to pass, so business flows use compare-and-set updates and
  platform flows lock rows.
- Provider calls never run inside a database transaction. If a payment verified but the request was not yet marked paid
  (crash in between), repeating `verify` completes it.
- A verified payment on a request that was cancelled or rejected is logged as a warning and needs a manual refund.
- Open uniqueness: one open `branch_create` per branch code and one open revoke request per target (partial unique indexes).
- Revocation SQL: `app.platform_revoke_terminal` / `app.platform_revoke_branch` (platform only, idempotent).
- Mail for a new branch is sent after the transaction commits.

## Tests

`src/service-requests/test/` (services, pipe, DTOs, utils, controller metadata), `test/service-requests/service-requests.e2e-spec.ts`
(guards and validation, no database), `test/service-requests/service-requests.db-spec.ts` (real Postgres/Redis, mocked Khalti `fetch`:
price snapshot, unpaid 402, wrong amount stays unpaid, provision once and replay, revoke approval, RLS isolation, pagination).
