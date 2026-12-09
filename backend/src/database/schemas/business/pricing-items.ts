import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { platformUsers } from '../auth/platform-users';

/**
 * What a new branch and a new terminal cost. One row per item, seeded by the
 * migration that created the table (branch 5,000 NPR, terminal 1,500 NPR, in
 * paisa). `updated_by`/`updated_at` stay NULL until platform staff edit a price.
 */
export const pricingItems = pgTable(
  'pricing_items',
  {
    // 'branch' | 'terminal'
    item: text('item').primaryKey(),
    amountPaisa: integer('amount_paisa').notNull(),
    currency: text('currency').notNull().default('NPR'),
    updatedBy: uuid('updated_by').references(() => platformUsers.id),
    updatedAt: timestamp('updated_at', { withTimezone: true }),
  },
  () => [
    check('pricing_items_item_chk', sql`item IN ('branch', 'terminal')`),
    check('pricing_items_amount_chk', sql`amount_paisa >= 0`),
    check('pricing_items_currency_chk', sql`currency = 'NPR'`),
    // Prices are not secret: any signed-in user (business or staff) may read them.
    pgPolicy('pricing_items_select', {
      for: 'select',
      to: 'fortis_app',
      using: sql`app.current_user_id() IS NOT NULL OR app.is_platform_user()`,
    }),
    pgPolicy('pricing_items_update', {
      for: 'update',
      to: 'fortis_app',
      using: sql`app.is_platform_user()`,
      withCheck: sql`app.is_platform_user()`,
    }),
  ],
).enableRLS();
