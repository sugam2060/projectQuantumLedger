# platform

Routes used by Fortis staff (platform users) and the public business-enquiry form.
Platform users are a separate identity from business users (`platform_users`).

## Endpoints (prefix `/api/v1`)

| Method | Path                                                 | Auth                               | Notes                                                                                                                                                                                                                                                                                        |
| ------ | ---------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/platform/businesses`                               | `platform:business:read`           | Paginated business directory with `city`, `country`, `branchCount`, `terminalCounts` (active + inactive). `GET /platform` is a deprecated alias of the same handler                                                                                                                                                                                  |
| GET    | `/platform/business/:business_id`                    | `platform:business:read`           | Business, branches, memberships. Requires `x-client-type` web/mobile/desktop                                                                                                                                                                                                                 |
| GET    | `/platform/business/:business_id/:branch_id`         | `platform:business:read`           | Branch, terminals, active employees                                                                                                                                                                                                                                                          |
| POST   | `/platform/businesses/create?requested_business_id=` | `platform:business:provision`      | Provision a business from a reviewed request; queues the owner redeem-code email                                                                                                                                                                                                             |
| GET    | `/platform/businesses/:businessId/audit-logs`        | `platform:audit:read`              | Platform + access logs of one business, newest first; `?branchId&terminalId&action&from&to&limit&cursor`; 404 unknown business |
| POST   | `/platform/businesses/request`                       | public, web only, rate limited     | Multipart enquiry with PAN front/back and registration certificate                                                                                                                                                                                                                           |
| GET    | `/platform/user/me`                                  | platform user, `@SelfService`      | Staff profile for the platform client: `{ user, role, status, isBootstrap, effectivePermissions?, session }`. `x-initial-load: false` omits permissions (the account is still re-read: disabled gives 401). Served by `PlatformAuthenticationController`; see `src/authentication/README.md` |
| POST   | `/platform/users/invite`                             | `platform:user:invite`             | `{ name, email, role? }` (role defaults to `support`); `x-idempotency-key`. Emails a single-use link to `<PLATFORM_FRONTEND_BASE_URL>/accept-invitation?token=`                                                                                                                              |
| POST   | `/platform/users/invitations/accept`                 | public, strict throttle            | `{ token, password }` creates the staff account with the invited name and role. One generic 400 otherwise                                                                                                                                                                                    |
| GET    | `/platform/dashboard/summary`                        | `platform:dashboard:read`          | Counts: businesses (total/active/inactive), pending requests, branches, terminals by status, staff                                                                                                                                                                                           |
| GET    | `/platform/business-requests`                        | `platform:business-request:read`   | `?status&limit&cursor`; newest first; `{ items, nextCursor }`                                                                                                                                                                                                                                |
| GET    | `/platform/business-requests/:requestId`             | `platform:business-request:read`   | Detail with `reviewedBy` and the three document URLs                                                                                                                                                                                                                                         |
| POST   | `/platform/business-requests/:requestId/reject`      | `platform:business-request:review` | `{ notes }`; 409 unless pending. Audited. Approval is **provisioning** (above): it marks the request approved in its transaction                                                                                                                                                             |
| GET    | `/platform/users`                                    | `platform:user:read`               | Staff list `?status&role&limit&cursor` (no secrets)                                                                                                                                                                                                                                          |
| PATCH  | `/platform/users/:platformUserId`                    | `platform:user:update`             | `{ role?, status? }` (status `active` \| `disabled`). Rules below. Audited                                                                                                                                                                                                                   |
| GET    | `/platform/users/invitations`                        | `platform:invitation:read`         | `?status=open\|accepted\|revoked\|expired`; the token is never returned                                                                                                                                                                                                                      |
| POST   | `/platform/users/invitations/:invitationId/revoke`   | `platform:invitation:revoke`       | 200; 404 when unknown or not open. Audited                                                                                                                                                                                                                                                   |

Branch and terminal creation moved to paid service requests (`src/service-requests/`); the two direct create routes were removed. Staff provision them with `POST /platform/service-requests/:id/provision`, which calls `PlatformBusinessesService.createBranchInTransaction` / `addTerminalsInTransaction`.

## Rules

- Every platform route needs a platform permission (`@RequiredPlatformPermission`), derived from the staff member's role (`admin`, `manager`, `support`; bootstrap = admin). See `../authorization/README.md`.
- Staff invitation links carry a random token; only its SHA-256 is stored (the old links used the stored hash itself as the secret). Acceptance is decided by `app.accept_platform_invitation`.
- Writes that may be retried are idempotent through Redis (`idempotency:{actor}:{operation}:{keyHash}`), and a different payload for the same key returns 409.
- Provisioning, branch creation and invitations write their audit row in the same transaction as the data; emails are enqueued on the BullMQ `email` queue after commit (failures logged).
- A public business request never creates a business. Staff review it, then provision it (approve) or reject it.
- **Staff changes** go through `app.update_platform_user` (SECURITY DEFINER): the caller must be an active admin; nobody changes themselves or the bootstrap account; only the bootstrap account touches admins or grants `admin`. Disabling an account or changing its role ends its sessions. Every refusal is the same generic 403.
- The staff directory is readable by every active staff member (`platform_users_select` RLS), so the dashboard can count staff; `password_hash` stays unreadable for `fortis_app`. The list route itself needs `platform:user:read` (admin).
- Lists use keyset pagination (`common/utils/keyset-cursor.util.ts`); a cursor only fits the filters it was issued for.

## Layout

| Route group       | Controller                              | Service                                                  | Repository                           |
| ----------------- | --------------------------------------- | -------------------------------------------------------- | ------------------------------------ |
| Businesses        | `platform-businesses.controller.ts`     | `platform-businesses.service.ts`                         | `platform-businesses.repository.ts`  |
| Business requests | `business-requests.controller.ts`       | `business-requests.service.ts`                           | `business-requests.repository.ts`    |
| Platform users    | `platform-users.controller.ts`          | `platform-users.service.ts`, `platform-staff.service.ts` | `platform-users.repository.ts`       |
| Staff invitations | `platform-invitations.controller.ts`    | `platform-invitations.service.ts`                        | `platform-invitations.repository.ts` |
| Request review    | `business-request-review.controller.ts` | `business-request-review.service.ts`                     | `business-requests.repository.ts`    |
| Dashboard         | `platform-dashboard.controller.ts`      | `platform-dashboard.service.ts`                          | `platform-dashboard.repository.ts`   |

All SQL lives in the repositories.

## Tests

Unit tests are in `test/`. E2E tests (guards and validation, no database) are in `../../test/platform/platform-admin.e2e-spec.ts`; the data paths run against Postgres in `../../test/platform/platform-admin.db-spec.ts`; the SQL function is in `../../test/database/round1-sql.db-spec.ts`.
