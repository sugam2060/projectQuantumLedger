import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { platformUsers } from '../auth/platform-users';
import { users } from '../auth/users';
import { branches } from './branches';
import { business } from './businesses';

/**
 * A business asks Fortis for something: a new branch with terminals, more
 * terminals for a branch, or the revocation of a terminal or a whole branch.
 * Creation kinds are paid first (the amount is fixed when the request is made);
 * revocation kinds cost nothing and are created in status `paid`, which for them
 * means "ready for platform review". Platform staff then provision or approve.
 *
 * RLS: business members need `request:read` / `request:create` (business-wide,
 * like the API routes); platform staff see and change everything. A business
 * user can only move an `awaiting_payment` request to `cancelled` or `paid`;
 * provisioning, rejection and completion are platform-only.
 */
export const serviceRequests = pgTable(
  'service_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    businessId: uuid('business_id')
      .notNull()
      .references(() => business.id),
    requestedBy: uuid('requested_by').references(() => users.id),
    // 'branch_create' | 'terminal_create' | 'terminal_revoke' | 'branch_revoke'
    kind: text('kind').notNull(),
    // 'awaiting_payment' | 'paid' | 'provisioned' | 'rejected' | 'cancelled' | 'completed'
    status: text('status').notNull().default('awaiting_payment'),
    /** Request details by kind; shapes are in src/service-requests/types. */
    payload: jsonb('payload').notNull(),
    /** Uppercased branch code of a `branch_create` request (uniqueness among open requests). */
    branchCode: text('branch_code'),
    /** Terminal or branch id a revoke request targets (one open request per target). */
    targetId: uuid('target_id'),
    /** The branch the request concerns: the target branch, or the branch it created. */
    branchId: uuid('branch_id').references(() => branches.id),
    amountPaisa: integer('amount_paisa').notNull(),
    currency: text('currency').notNull().default('NPR'),
    /** Unit prices used to compute the amount, kept for audit. */
    priceSnapshot: jsonb('price_snapshot'),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    reviewedBy: uuid('reviewed_by').references(() => platformUsers.id),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    reviewNotes: text('review_notes'),
    /** When platform staff provisioned or completed the request. */
    fulfilledAt: timestamp('fulfilled_at', { withTimezone: true }),
    /** What provisioning created (branch and terminal ids), replayed on a repeated call. */
    result: jsonb('result'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('service_requests_business_created_idx').on(
      table.businessId,
      table.createdAt.desc(),
      table.id.desc(),
    ),
    index('service_requests_status_created_idx').on(
      table.status,
      table.createdAt.desc(),
      table.id.desc(),
    ),
    // A branch code may be requested once at a time per business.
    uniqueIndex('service_requests_open_branch_code_uq')
      .on(table.businessId, table.branchCode)
      .where(
        sql`kind = 'branch_create' AND status IN ('awaiting_payment', 'paid')`,
      ),
    // One open revocation request per target.
    uniqueIndex('service_requests_open_revoke_target_uq')
      .on(table.businessId, table.kind, table.targetId)
      .where(
        sql`kind IN ('terminal_revoke', 'branch_revoke') AND status IN ('awaiting_payment', 'paid')`,
      ),
    check(
      'service_requests_kind_chk',
      sql`kind IN ('branch_create', 'terminal_create', 'terminal_revoke', 'branch_revoke')`,
    ),
    check(
      'service_requests_status_chk',
      sql`status IN ('awaiting_payment', 'paid', 'provisioned', 'rejected', 'cancelled', 'completed')`,
    ),
    check('service_requests_amount_chk', sql`amount_paisa >= 0`),
    check('service_requests_currency_chk', sql`currency = 'NPR'`),
    check(
      'service_requests_revoke_free_chk',
      sql`kind NOT IN ('terminal_revoke', 'branch_revoke') OR amount_paisa = 0`,
    ),
    pgPolicy('service_requests_select', {
      for: 'select',
      to: 'fortis_app',
      using: sql`
        app.has_permission(business_id, NULL, 'request:read')
        OR app.is_platform_user()
      `,
    }),
    pgPolicy('service_requests_insert', {
      for: 'insert',
      to: 'fortis_app',
      withCheck: sql`
        app.has_permission(business_id, NULL, 'request:create')
        AND requested_by = app.current_user_id()
        AND (
          (kind IN ('branch_create', 'terminal_create') AND status = 'awaiting_payment')
          OR (kind IN ('terminal_revoke', 'branch_revoke') AND status = 'paid' AND amount_paisa = 0)
        )
      `,
    }),
    pgPolicy('service_requests_update_platform', {
      for: 'update',
      to: 'fortis_app',
      using: sql`app.is_platform_user()`,
      withCheck: sql`app.is_platform_user()`,
    }),
    pgPolicy('service_requests_update_business', {
      for: 'update',
      to: 'fortis_app',
      using: sql`
        app.has_permission(business_id, NULL, 'request:create')
        AND status = 'awaiting_payment'
      `,
      withCheck: sql`
        app.has_permission(business_id, NULL, 'request:create')
        AND status IN ('cancelled', 'paid')
      `,
    }),
  ],
).enableRLS();
