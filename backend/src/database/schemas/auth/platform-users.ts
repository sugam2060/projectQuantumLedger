import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  pgPolicy,
  uniqueIndex,
  check,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const platformUsers = pgTable(
  'platform_users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    emailNormalized: text('email_normalized').notNull(),
    passwordHash: text('password_hash').notNull(),
    name: text('name').notNull(),
    status: text('status').notNull().default('active'),
    isBootstrap: boolean('is_bootstrap').notNull().default(false), // Identifies the initial bootstrap PM
    /** admin | manager | support; maps to PLATFORM_ROLE_PERMISSIONS. Bootstrap acts as admin. */
    role: text('role').notNull().default('support'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Unique normalized email index for platform administrators
    uniqueIndex('platform_users_email_uq').on(table.emailNormalized),

    // Check constraints to enforce data hygiene
    check(
      'platform_users_email_chk',
      sql`email_normalized = lower(btrim(email_normalized))`,
    ),
    check(
      'platform_users_role_chk',
      sql`role IN ('admin', 'manager', 'support')`,
    ),
    check(
      'platform_users_status_chk',
      sql`status IN ('active', 'disabled', 'suspended')`,
    ),

    // Sign-in goes through app.auth_find_platform_user_* (this table is not read
    // for it). An active staff member can read the staff directory (the dashboard
    // counts and the staff list); password_hash is not selectable by fortis_app
    // (column privileges in 03-app-grant-least-privilege.sql).
    pgPolicy('platform_users_select', {
      for: 'select',
      to: 'fortis_app',
      using: sql`
        id = app.current_platform_user_id() OR app.is_platform_user()
      `,
    }),

    // RLS Policy (INSERT): Only the bootstrap platform manager can create new platform managers
    pgPolicy('platform_users_insert', {
      for: 'insert',
      to: 'fortis_app',
      withCheck: sql`
        app.is_bootstrap_platform_user()
      `,
    }),

    // RLS Policy (UPDATE): Users can update their own profile, or bootstrap PM can manage accounts
    pgPolicy('platform_users_update', {
      for: 'update',
      to: 'fortis_app',
      using: sql`
        id = app.current_platform_user_id() OR app.is_bootstrap_platform_user()
      `,
      withCheck: sql`
        id = app.current_platform_user_id() OR app.is_bootstrap_platform_user()
      `,
    }),

    // RLS Policy (DELETE): Only bootstrap platform managers can delete accounts
    pgPolicy('platform_users_delete', {
      for: 'delete',
      to: 'fortis_app',
      using: sql`
        app.is_bootstrap_platform_user()
      `,
    }),
  ],
).enableRLS();
