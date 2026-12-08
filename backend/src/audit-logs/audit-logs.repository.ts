import { Injectable } from '@nestjs/common';
import { and, desc, eq, gte, lt, lte, or, type SQL } from 'drizzle-orm';
import type { KeysetCursor } from '../common/utils/keyset-cursor.util';
import { DatabaseService } from '../database/database.service';
import type { RequestSession } from '../database/database.types';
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
}
