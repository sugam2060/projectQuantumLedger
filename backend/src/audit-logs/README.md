# audit-logs

Append-only security and access history.

| Table                 | Written by                                                  | Actor                                                                                                  |
| --------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `access_logs`         | `AuditLogsService.insertUserEvent` / `logUserEvent`         | business user (login, refresh, owner registration, terminal activation, business update, role changes) |
| `platform_audit_logs` | `AuditLogsService.insertPlatformEvent` / `logPlatformEvent` | platform user (login, refresh, provisioning, branch creation)                                          |

## Read route

`GET /businesses/:businessId/audit-logs` (`audit:read`, business-wide), served by `audit-logs.controller.ts`. It reads `access_logs` for that business, newest first, with `eventType`, `userId`, `terminalId`, `from`, `to`, `limit` and `cursor` filters (keyset on `created_at, id`; index `access_logs_business_created_idx`). RLS applies as the caller. Platform staff read a business's combined trail with `GET /platform/businesses/:businessId/audit-logs` (`platform:audit:read`, route in `src/platform/platform-audit-logs.controller.ts`): `platform_audit_logs` (by `business_id`; branch/terminal through `metadata.branchId`/`initialBranchId`/`terminalIds`) unioned with `access_logs`, one normalised shape, keyset on `created_at, id` (index `platform_audit_logs_business_created_idx`). `audit_logs` (POS data mutations) is not written by anything yet and is not exposed.

## Rules

- `insert*` takes the caller's transaction, so the audit row commits or rolls back with the change it records.
- `log*` opens its own transaction and swallows errors (logged as a warning). Use it only on failure paths where the main transaction already rolled back.
- Never put passwords, tokens or raw invitation codes in `metadata`.
- Read operations are not audited.

## Layout

`audit-logs.service.ts` (rules) → `audit-logs.repository.ts` (all SQL) → `DatabaseService`.
Other modules import `AuditLogsModule` / `AuditLogsService` from the `../audit-logs` barrel.

## Tests

`test/audit-logs.service.spec.ts`, `test/audit-logs-list.service.spec.ts`; full stack in `../../test/businesses/terminals-audit.db-spec.ts`.
