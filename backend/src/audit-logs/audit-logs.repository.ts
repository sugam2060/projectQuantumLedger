import { Injectable } from '@nestjs/common';
import { and, desc, eq, gte, lt, lte, or, sql, type SQL } from 'drizzle-orm';
import type { KeysetCursor } from '../common/utils/keyset-cursor.util';
import { DatabaseService } from '../database/database.service';
import type { RequestSession } from '../database/database.types';
import { business } from '../database/schemas/business/businesses';
import { accessLogs } from '../database/schemas/audit/access-logs';
import { platformAuditLogs } from '../database/schemas/audit/platform-audit-logs';
import type {
  AuditTransaction,
  PlatformAuditEvent,
  UserAuditEvent,
} from './types';

/** All SQL for the audit tables. */
@Injectable()
export class AuditLogsRepository {
  constructor(private readonly database: DatabaseService) {}

  insertUserEvent(tx: AuditTransaction, event: UserAuditEvent) {
    return tx.insert(accessLogs).values({
      userId: event.userId ?? null,
      businessId: event.businessId ?? null,
      eventType: event.eventType,
      httpMethod: event.method ?? null,
      endpointPath: event.endpointPath ?? null,
      responseStatus: event.responseStatus ?? null,
      requestId: event.requestId ?? null,
      clientType: event.clientType ?? null,
      terminalId: event.terminalId ?? null,
      ipAddress: event.ipAddress ?? null,
      userAgent: event.userAgent ?? null,
      metadata: event.metadata ?? {},
    });
  }

  insertPlatformEvent(tx: AuditTransaction, event: PlatformAuditEvent) {
    return tx.insert(platformAuditLogs).values({
      platformUserId: event.platformUserId,
      businessId: event.businessId ?? null,
      requestId: event.provisioningRequestId ?? null,
      action: event.action,
      httpMethod: event.method ?? null,
      endpointPath: event.endpointPath ?? null,
      responseStatus: event.responseStatus ?? null,
      correlationId: event.requestId ?? null,
      clientType: event.clientType ?? null,
      ipAddress: event.ipAddress ?? null,
      userAgent: event.userAgent ?? null,
      metadata: event.metadata ?? {},
    });
  }

  /** Writes a user event in its own transaction under the caller's RLS session. */
  async writeUserEvent(
    session: RequestSession,
    event: UserAuditEvent,
  ): Promise<void> {
    await this.database.transactionWithSession(session, (tx) =>
      this.insertUserEvent(tx, event),
    );
  }

  /** Writes a platform event in its own transaction under a platform RLS session. */
  async writePlatformEvent(event: PlatformAuditEvent): Promise<void> {
    await this.database.transactionWithSession(
      { isPlatform: true, platformUserId: event.platformUserId },
      (tx) => this.insertPlatformEvent(tx, event),
    );
  }

  /**
   * One keyset page of a business's access logs, newest first (`limit + 1` rows).
   * RLS (audit:read, business-wide) still applies under the caller's session.
   */
  listForBusiness(
    session: RequestSession,
    input: {
      businessId: string;
      eventType?: string;
      userId?: string;
      terminalId?: string;
      from: Date | null;
      to: Date | null;
      cursor: KeysetCursor | null;
      limit: number;
    },
  ) {
    const conditions: SQL[] = [eq(accessLogs.businessId, input.businessId)];
    if (input.eventType) {
      conditions.push(eq(accessLogs.eventType, input.eventType));
    }
    if (input.userId) conditions.push(eq(accessLogs.userId, input.userId));
    if (input.terminalId) {
      conditions.push(eq(accessLogs.terminalId, input.terminalId));
    }
    if (input.from) conditions.push(gte(accessLogs.createdAt, input.from));
    if (input.to) conditions.push(lte(accessLogs.createdAt, input.to));
    if (input.cursor) {
      conditions.push(
        or(
          lt(accessLogs.createdAt, input.cursor.createdAt),
          and(
            eq(accessLogs.createdAt, input.cursor.createdAt),
            lt(accessLogs.id, input.cursor.id),
          ),
        )!,
      );
    }
    return this.database.transactionWithSession(session, (tx) =>
      tx
        .select({
          id: accessLogs.id,
          eventType: accessLogs.eventType,
          userId: accessLogs.userId,
          terminalId: accessLogs.terminalId,
          httpMethod: accessLogs.httpMethod,
          endpointPath: accessLogs.endpointPath,
          responseStatus: accessLogs.responseStatus,
          requestId: accessLogs.requestId,
          clientType: accessLogs.clientType,
          ipAddress: accessLogs.ipAddress,
          userAgent: accessLogs.userAgent,
          metadata: accessLogs.metadata,
          createdAt: accessLogs.createdAt,
        })
        .from(accessLogs)
        .where(and(...conditions))
        .orderBy(desc(accessLogs.createdAt), desc(accessLogs.id))
        .limit(input.limit + 1),
    );
  }

  /**
   * One keyset page (`limit + 1` rows, newest first) of everything recorded about a
   * business: platform staff actions (`platform_audit_logs`) and user/terminal access
   * events (`access_logs`), normalised to one shape. Returns `null` when the business
   * does not exist. Runs under a platform RLS session.
   */
  listForPlatformBusiness(
    platformUserId: string,
    input: PlatformBusinessLogsFilter,
  ): Promise<PlatformBusinessLogRow[] | null> {
    return this.database.transactionWithSession(
      { isPlatform: true, platformUserId },
      async (tx) => {
        const [exists] = await tx
          .select({ id: business.id })
          .from(business)
          .where(eq(business.id, input.businessId))
          .limit(1);
        if (!exists) return null;

        const platformBranch = sql`coalesce(p.metadata->>'branchId', p.metadata->>'initialBranchId')`;
        const platformWhere: SQL[] = [sql`p.business_id = ${input.businessId}`];
        const accessWhere: SQL[] = [sql`a.business_id = ${input.businessId}`];
        if (input.action) {
          platformWhere.push(sql`p.action = ${input.action}`);
          accessWhere.push(sql`a.event_type = ${input.action}`);
        }
        if (input.branchId) {
          platformWhere.push(sql`${platformBranch} = ${input.branchId}`);
          accessWhere.push(sql`t.branch_id = ${input.branchId}`);
        }
        if (input.terminalId) {
          platformWhere.push(
            sql`(p.metadata->'terminalIds' @> to_jsonb(${input.terminalId}::text) OR p.metadata->>'terminalId' = ${input.terminalId} OR p.metadata->>'initialTerminalId' = ${input.terminalId})`,
          );
          accessWhere.push(sql`a.terminal_id = ${input.terminalId}`);
        }
        if (input.from) {
          platformWhere.push(
            sql`p.created_at >= ${input.from.toISOString()}::timestamptz`,
          );
          accessWhere.push(
            sql`a.created_at >= ${input.from.toISOString()}::timestamptz`,
          );
        }
        if (input.to) {
          platformWhere.push(
            sql`p.created_at <= ${input.to.toISOString()}::timestamptz`,
          );
          accessWhere.push(
            sql`a.created_at <= ${input.to.toISOString()}::timestamptz`,
          );
        }
        if (input.cursor) {
          const at = input.cursor.createdAt.toISOString();
          const id = input.cursor.id;
          platformWhere.push(
            sql`(p.created_at, p.id) < (${at}::timestamptz, ${id}::uuid)`,
          );
          accessWhere.push(
            sql`(a.created_at, a.id) < (${at}::timestamptz, ${id}::uuid)`,
          );
        }

        const result = await tx.execute<PlatformBusinessLogDbRow>(sql`
          SELECT * FROM (
            (SELECT p.id, 'platform'::text AS source, p.action,
                    pu.name AS actor, p.endpoint_path, p.http_method,
                    p.response_status, p.metadata->>'terminalId' AS terminal_id,
                    ${platformBranch} AS branch_id, p.created_at, p.metadata
               FROM platform_audit_logs p
               LEFT JOIN platform_users pu ON pu.id = p.platform_user_id
              WHERE ${sql.join(platformWhere, sql` AND `)}
              ORDER BY p.created_at DESC, p.id DESC
              LIMIT ${input.limit + 1})
            UNION ALL
            (SELECT a.id, 'access'::text AS source, a.event_type AS action,
                    u.name AS actor, a.endpoint_path, a.http_method,
                    a.response_status, a.terminal_id::text AS terminal_id,
                    t.branch_id::text AS branch_id, a.created_at, a.metadata
               FROM access_logs a
               LEFT JOIN users u ON u.id = a.user_id
               LEFT JOIN terminals t ON t.id = a.terminal_id
              WHERE ${sql.join(accessWhere, sql` AND `)}
              ORDER BY a.created_at DESC, a.id DESC
              LIMIT ${input.limit + 1})
          ) merged
          ORDER BY created_at DESC, id DESC
          LIMIT ${input.limit + 1}
        `);
        return result.rows.map((row) => ({
          id: row.id,
          source: row.source,
          action: row.action,
          actor: row.actor,
          endpointPath: row.endpoint_path,
          httpMethod: row.http_method,
          responseStatus: row.response_status,
          terminalId: row.terminal_id,
          branchId: row.branch_id,
          createdAt: new Date(row.created_at),
          metadata: row.metadata,
        }));
      },
    );
  }
}

export type PlatformBusinessLogsFilter = {
  businessId: string;
  branchId?: string;
  terminalId?: string;
  action?: string;
  from: Date | null;
  to: Date | null;
  cursor: KeysetCursor | null;
  limit: number;
};

type PlatformBusinessLogDbRow = {
  id: string;
  source: 'platform' | 'access';
  action: string;
  actor: string | null;
  endpoint_path: string | null;
  http_method: string | null;
  response_status: number | null;
  terminal_id: string | null;
  branch_id: string | null;
  created_at: string | Date;
  metadata: Record<string, unknown> | null;
};

export type PlatformBusinessLogRow = {
  id: string;
  source: 'platform' | 'access';
  action: string;
  actor: string | null;
  endpointPath: string | null;
  httpMethod: string | null;
  responseStatus: number | null;
  terminalId: string | null;
  branchId: string | null;
  createdAt: Date;
  metadata: Record<string, unknown> | null;
};
