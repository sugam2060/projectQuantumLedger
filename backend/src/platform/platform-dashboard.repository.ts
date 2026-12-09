import { Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../database/database.service';
import type { PlatformSummary } from './types';

type SummaryRow = {
  businesses_total: number;
  businesses_active: number;
  requests_pending: number;
  branches_total: number;
  terminals_total: number;
  terminals_active: number;
  terminals_inactive: number;
  terminals_maintenance: number;
  terminals_revoked: number;
  staff_total: number;
  staff_active: number;
};

/** SQL for the platform dashboard: one read-only statement, one round trip. */
@Injectable()
export class PlatformDashboardRepository {
  constructor(private readonly database: DatabaseService) {}

  /** Counts across tenants, read as the platform user (RLS lets staff see all rows). */
  summary(platformUserId: string): Promise<PlatformSummary> {
    return this.database.transactionWithSession(
      { isPlatform: true, platformUserId },
      async (tx) => {
        const result = await tx.execute<SummaryRow>(sql`
          SELECT
            (SELECT count(*) FROM business)::int AS businesses_total,
            (SELECT count(*) FROM business WHERE is_active)::int AS businesses_active,
            (SELECT count(*) FROM business_provisioning_requests WHERE status = 'pending')::int AS requests_pending,
            (SELECT count(*) FROM branches)::int AS branches_total,
            (SELECT count(*) FROM terminals)::int AS terminals_total,
            (SELECT count(*) FROM terminals WHERE status = 'active')::int AS terminals_active,
            (SELECT count(*) FROM terminals WHERE status = 'inactive')::int AS terminals_inactive,
            (SELECT count(*) FROM terminals WHERE status = 'maintenance')::int AS terminals_maintenance,
            (SELECT count(*) FROM terminals WHERE status = 'revoked')::int AS terminals_revoked,
            (SELECT count(*) FROM platform_users)::int AS staff_total,
            (SELECT count(*) FROM platform_users WHERE status = 'active')::int AS staff_active
        `);
        const row = result.rows[0];
        if (!row) throw new Error('Dashboard summary returned no row');
        return {
          businesses: {
            total: row.businesses_total,
            active: row.businesses_active,
            inactive: row.businesses_total - row.businesses_active,
          },
          businessRequests: { pending: row.requests_pending },
          branches: { total: row.branches_total },
          terminals: {
            total: row.terminals_total,
            active: row.terminals_active,
            inactive: row.terminals_inactive,
            maintenance: row.terminals_maintenance,
            revoked: row.terminals_revoked,
          },
          platformUsers: { total: row.staff_total, active: row.staff_active },
        };
      },
    );
  }
}
