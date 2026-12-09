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

/**
 * One attempt to pay for something through an online provider. The payments
 * module is generic: `reference_id` is an opaque id of whatever is being paid
 * for (today a service request). A thing may have several attempts; only one is
 * ever `verified` for a given provider transaction (`provider_ref` is unique).
 *
 * Row visibility follows the owner of `reference_id`: a policy lets a session see
 * or change a payment only when it can see the referenced service request, so
 * the owner table's RLS (business isolation, request permissions) applies.
 */
export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    referenceId: uuid('reference_id').notNull(),
    // 'esewa' | 'khalti' | 'fonepay'
    provider: text('provider').notNull(),
    amountPaisa: integer('amount_paisa').notNull(),
    currency: text('currency').notNull().default('NPR'),
    // 'initiated' (waiting for the payer) | 'verified' (provider confirmed) | 'failed'
    status: text('status').notNull().default('initiated'),
    /** Our identifier at the provider: eSewa transaction_uuid, Khalti pidx, Fonepay PRN. */
    providerRef: text('provider_ref').notNull(),
    /** The provider's own transaction id, known once the payment completed. */
    providerTransactionId: text('provider_transaction_id'),
    /** Last provider response used to decide the status (never credentials). */
    raw: jsonb('raw'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('payments_provider_ref_uq').on(
      table.provider,
      table.providerRef,
    ),
    // A provider transaction can settle at most one payment.
    uniqueIndex('payments_provider_txn_uq')
      .on(table.provider, table.providerTransactionId)
      .where(sql`provider_transaction_id IS NOT NULL`),
    index('payments_reference_created_idx').on(
      table.referenceId,
      table.createdAt.desc(),
    ),
    check(
      'payments_provider_chk',
      sql`provider IN ('esewa', 'khalti', 'fonepay')`,
    ),
    check(
      'payments_status_chk',
      sql`status IN ('initiated', 'verified', 'failed')`,
    ),
    check('payments_amount_chk', sql`amount_paisa > 0`),
    check('payments_currency_chk', sql`currency = 'NPR'`),
    check(
      'payments_verified_at_chk',
      sql`(status = 'verified') = (verified_at IS NOT NULL)`,
    ),
    pgPolicy('payments_select', {
      for: 'select',
      to: 'fortis_app',
      using: sql`
        app.is_platform_user()
        OR EXISTS (SELECT 1 FROM service_requests sr WHERE sr.id = reference_id)
      `,
    }),
    pgPolicy('payments_insert', {
      for: 'insert',
      to: 'fortis_app',
      withCheck: sql`
        EXISTS (
          SELECT 1 FROM service_requests sr
           WHERE sr.id = reference_id
             AND app.has_permission(sr.business_id, NULL, 'request:create')
        )
      `,
    }),
    pgPolicy('payments_update', {
      for: 'update',
      to: 'fortis_app',
      using: sql`
        EXISTS (
          SELECT 1 FROM service_requests sr
           WHERE sr.id = reference_id
             AND app.has_permission(sr.business_id, NULL, 'request:create')
        )
      `,
      withCheck: sql`
        EXISTS (
          SELECT 1 FROM service_requests sr
           WHERE sr.id = reference_id
             AND app.has_permission(sr.business_id, NULL, 'request:create')
        )
      `,
    }),
  ],
).enableRLS();
