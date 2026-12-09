# authentication

Sign-in for business users (owners and staff, `users`) and Fortis staff (`platform_users`): passwords, access tokens, refresh sessions, the refresh cookie and owner registration.

## Endpoints (prefix `/api/v1`)

| Method | Path                                                                    | Auth                           | Notes                                                                                                                                                                                                                         |
| ------ | ----------------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/authentication/login`                                                 | public, strict throttle        | Email + password. `x-terminal-id` is required for every client except `web`; the terminal must be active and belong to the member's business and branch.                                                                      |
| POST   | `/authentication/terminal-login`                                        | public, strict throttle        | Desktop / POS sign-in: staff credentials + `terminalId` + `deviceKey` in the body. Always terminal-bound and device-bound; see "Terminal sign-in" below.                                                                      |
| PATCH  | `/authentication/me`                                                    | business user, `@SelfService`  | `{ name }` (1-100 chars). Own display name only; audited as `USER_PROFILE_UPDATED`.                                                                                                                                           |
| POST   | `/authentication/refresh`                                               | public, strict throttle        | Rotates the refresh token (body `refreshToken`, or the cookie for browsers).                                                                                                                                                  |
| POST   | `/authentication/logout`                                                | public                         | Always **204**. Revokes the session of the given refresh token and clears the cookie.                                                                                                                                         |
| POST   | `/authentication/logout-all`                                            | business user                  | Revokes every session of the caller: `{ revoked }`.                                                                                                                                                                           |
| GET    | `/authentication/me`                                                    | business user                  | Profile, active context, effective permissions. Re-checks that the account and membership are still active.                                                                                                                   |
| POST   | `/authentication/register-owner`                                        | public, web only               | First owner of a provisioned business (redeem code). Issues no tokens. Does not touch terminals: the initial terminal stays `inactive` until the desktop app calls `terminals/activate` with its terminal code.                                                                            |
| POST   | `/authentication/change-password`                                       | business user, strict throttle | Requires `currentPassword` (400 missing, 403 wrong); the new password must differ (400). Signs out every device and returns a new session (login-shaped).                                                                     |
| POST   | `/authentication/forgot-password`                                       | public, strict throttle        | Always **202** with the same body. Emails a 30-minute single-use link to active accounts only.                                                                                                                                |
| POST   | `/authentication/reset-password`                                        | public, strict throttle        | `{ token, newPassword }`. 204, or one generic 400. Signs out every device.                                                                                                                                                    |
| GET    | `/platform/user/me`                                                     | platform user, `@SelfService`  | Staff profile, current role and (only with `x-initial-load` true/absent) `effectivePermissions` from `PLATFORM_ROLE_PERMISSIONS`. Re-reads the account (disabled gives 401). No permissions version exists for staff. 60/min. |
| POST   | `/platform/user/login`                                                  | public, strict throttle        | Fortis staff.                                                                                                                                                                                                                 |
| POST   | `/platform/user/refresh`                                                | public, strict throttle        | Body `refreshToken` (the `refresh-token` header is a deprecated fallback).                                                                                                                                                    |
| POST   | `/platform/user/logout`                                                 | public                         | Always 204.                                                                                                                                                                                                                   |
| POST   | `/platform/user/logout-all`                                             | platform user                  |                                                                                                                                                                                                                               |
| POST   | `/platform/user/change-password`, `/forgot-password`, `/reset-password` | as above                       | Same rules for Fortis staff; links go to `PLATFORM_FRONTEND_BASE_URL/reset-password`.                                                                                                                                         |

## Terminal sign-in (design note)

**Problem.** The Electron POS app must sign staff in on a physical terminal that Fortis or the owner activated, and the resulting session must be tied to that terminal and its branch. `POST /authentication/login` already supports this (`x-terminal-id` is required for every client except `web`), but the contract is implicit: the terminal id travels in a header, a missing header on a native client is a 400 from a different layer, and the response does not say which terminal the token is bound to.

**Decision.** Add a thin, explicit route, `POST /authentication/terminal-login`, and keep everything else. No new tables, no new token kind, no new session code:

- **Same pipeline as `login`** (`AuthenticationService.signIn`): argon2 verification with the dummy-hash timing guard, `app.auth_find_user_by_email`, `bindMembership`, `SessionsRepository.create`, `TokenService.signUserToken`. One code path to audit, one place to fix.
- **Terminal in the body, client type restricted.** `terminalId` (UUID) is required in the body; `X-Client-Type` must be `desktop`, `android_pos`, `web_terminal` or `mobile` (`web` is rejected with 400). Unknown properties are rejected by the global `ValidationPipe`.
- **Binding.** The session row stores `terminal_id`; the access token carries `businessId`, `branchId` (the terminal's branch) and `terminalId`. Refresh (`POST /authentication/refresh` with `X-Terminal-Id`) rebinds from the session, so it cannot be moved to another terminal.
- **Audience separation is unchanged.** The token is a business-user token (`JWT_AUDIENCE`); platform routes still reject it.
- **Fail closed.** `app.auth_find_active_terminal` returns a terminal only when `status = 'active'` and its branch is active. A revoked, maintenance, not-yet-activated, unknown or cross-business terminal yields 401 and no session row. A member whose membership does not cover the terminal's branch (branch-limited to another branch) gets 401 too. Wrong credentials, disabled accounts and unknown emails return the same 401 message as `login`.
- **Revocation.** `POST /businesses/:id/terminals/:terminalId/revoke` (`app.revoke_terminal`) sets the terminal to `revoked` and revokes every session bound to it in one transaction, so the next refresh is a 401. The access token is stateless and lives for at most `JWT_ACCESS_TTL` (15 minutes); there is deliberately no per-request terminal lookup.
- **Audit.** Success and failure write `USER_LOGIN_SUCCESS` / `USER_LOGIN_FAILED` with the terminal id. The device key is never logged or audited.
- **Device binding (one terminal, one machine).** A terminal id alone used to be enough, so a second machine with the same terminal code and a manager's credentials could share a terminal. Now activation (`POST /businesses/:id/branches/:branchId/terminals/activate`, or `register-owner` for the first terminal) returns a one-time `deviceKey` (32 random bytes, base64url, generated with `generateOpaqueToken`). Only `hashOpaqueToken(deviceKey)` is stored (`terminals.device_key_hash`, `activated_at`). Activating an `active` or `maintenance` terminal is a 409, not an idempotent success. Sign-in sends the key (`deviceKey` in the `terminal-login` body, or `X-Device-Key` next to `X-Terminal-Id` on `POST /login`); the API loads the stored hash through `app.auth_terminal_device_hash` (the runtime role has no `SELECT` on that column) and compares with `timingSafeEqual`. A wrong key, a missing hash, or a terminal that is not active all give the same 401 `Terminal is not active` and no session. Refresh and change-password do not need the key: the session is already bound to the terminal.
- **Replacing a machine.** A manager calls `POST /businesses/:id/terminals/:terminalId/reset-activation` (`terminal:update`, `app.reset_terminal_activation`): status back to `inactive`, hash and `activated_at` cleared, sessions bound to the terminal revoked, audit `TERMINAL_ACTIVATION_RESET`. The new machine activates with the code that shows again in the terminal list. The old key fails from that moment (access tokens already issued live up to 15 minutes).
- **Migration of existing data.** Terminals that were `active` before migration 0002 have no hash and cannot sign in until they are reset once and activated again.

**Not done / trade-offs.** The route does not require a particular permission: any active member whose membership covers the branch can sign in on its terminals (a role with no permissions simply has nothing to do there). The device key is a bearer secret held by the machine: whoever copies it from the device can sign in as that terminal until a manager resets or revokes the terminal. It is not hardware attestation. Store it in the OS keychain / encrypted store on the client.

## Token contract (frontend)

- **Access token:** HS256 JWT in the JSON body as `accessToken`, sent back as `Authorization: Bearer`. Lifetime `JWT_ACCESS_TTL` (15m). Claims include `iss` and `aud`. Business-user tokens (`JWT_AUDIENCE`) and platform tokens (`JWT_PLATFORM_AUDIENCE`) are not interchangeable.
- **Refresh token:** 32 random bytes (base64url). Delivery depends on `X-Client-Type`:
  - `web`, `web_terminal`: only as the httpOnly cookie `refresh_token`, `SameSite=Lax`, `Secure` in production, scoped to `/api/v1/authentication` (or `/api/v1/platform/user`). Never in the body.
  - `desktop`, `android_pos`, `mobile`: in the JSON body as `refreshToken`.
- `remember: true` gives a refresh lifetime of `REFRESH_TOKEN_TTL_DAYS` and a persistent cookie. Otherwise it is `REFRESH_TOKEN_SESSION_TTL_HOURS` and a browser-session cookie. The access token lifetime is the same either way.
- Clients must refresh **single-flight**: refresh only after a 401, once, then retry the request. Two parallel refreshes with the same token look like token theft and sign the user out everywhere.
- A 401 from refresh clears the cookie; the client should send the user to the login page.

## Sessions and rotation

`public.sessions` stores only the SHA-256 of each refresh token. All writes go through SECURITY DEFINER functions (`script/sql/02-security-functions.sql`):

- `auth_rotate_session` is atomic. The old session gets `revoked_at` and `rotated_at`, and a new one is created.
- **Reuse vs invalid:** only a token that was already _rotated_ counts as reuse (a stale copy was replayed). Reuse revokes every session of that account and returns 401. A token revoked by logout, logout-all or a disabled account is plain invalid: 401, and nothing else is touched. Unknown and expired tokens are also plain 401.
- Revoked sessions are kept until the purge job removes them, because reuse detection needs them.

## Passwords

- New passwords: 10–128 characters.
- Reset tokens are 32 random bytes. Only their SHA-256 is stored, in `password_reset_tokens`, which the runtime role cannot read: it has RLS with no policies and is reached only through `app.auth_create_reset_token` and `app.auth_consume_reset_token`.
- Requesting a new link invalidates older ones. Consuming a link sets the hash and revokes every session in one SQL statement.
- `password_hash` columns are not readable by `fortis_app` at all (column privileges). Hashes are reached only through `app.auth_find_*_by_email` and `app.auth_current_password_hash()`.
- A reset email that cannot be queued is logged, not reported: the response must not depend on whether the account exists.

## Rules and gotchas

- **The access token is stateless.** A disabled account keeps its token until it expires (≤ 15 min). `refresh` and `/me` re-check the account; other routes rely on the short lifetime.
- **Sign-in timing:** an unknown email runs a dummy argon2 verification, so it takes as long as a wrong password. Both return the same 401 message.
- **Passwords** are argon2id (m=19456 KiB, t=2, p=1). bcrypt hashes from before the migration still verify and are upgraded on the next successful sign-in.
- **Pre-auth lookups** (`app.auth_find_*`) are the only way the API reads accounts before a user context exists. Id-based lookups answer only for the caller's own id.
- Platform routes carry `@PlatformRoute()`; every other protected route accepts only business-user tokens.

## Layout

| Concern         | Files                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| HTTP            | `authentication.controller.ts`, `platform-authentication.controller.ts`, `utils/auth-response.util.ts` |
| Rules           | `authentication.service.ts`, `platform-authentication.service.ts`                                      |
| SQL             | `authentication.repository.ts`, `platform-authentication.repository.ts`, `sessions.repository.ts`      |
| Building blocks | `password.service.ts`, `token.service.ts`, `auth-cookie.service.ts`, `strategies/`                     |

## Config

`JWT_ACCESS_SECRET` (≥ 32 characters; `JWT_SECRET` is accepted as the old name), `PASSWORD_RESET_TTL_MINUTES`, `BUSINESS_FRONTEND_BASE_URL` / `PLATFORM_FRONTEND_BASE_URL` (reset links: business accounts and Fortis staff each get a link to their own web client, `<base>/reset-password?token=...`), `JWT_ACCESS_TTL`, `JWT_ISSUER`, `JWT_AUDIENCE`, `JWT_PLATFORM_AUDIENCE`, `REFRESH_TOKEN_TTL_DAYS`, `REFRESH_TOKEN_SESSION_TTL_HOURS`, `THROTTLE_*`, `AUTH_THROTTLE_LIMIT`.

## Tests

- Unit tests are in `test/`.
- Terminal sign-in: `test/terminal-login-and-profile.spec.ts`, `../../test/authentication/terminal-login.e2e-spec.ts` (validation) and `../../test/authentication/terminal-login.db-spec.ts` (bound token, refresh, revoked / inactive / foreign terminals fail closed).
- Full flows against real Postgres and Redis are in `../../test/authentication/authentication-flows.db-spec.ts`: login on web and desktop, rotation, reuse, logout, logout-all, the disabled-account check, platform sessions and audience separation.
- The SQL functions are tested in `../../test/database/session-functions.db-spec.ts`.
