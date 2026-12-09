import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PERMISSION_DENIED } from '../authorization';
import { decodeKeysetCursor, pageOf } from '../common/utils/keyset-cursor.util';
import type { RequestSession } from '../database/database.types';
import { AuditLogsRepository } from './audit-logs.repository';
import type { ListAuditLogsQueryDto } from './dto/list-audit-logs-query.dto';
import type { ListPlatformBusinessAuditLogsQueryDto } from './dto/list-platform-business-audit-logs-query.dto';
import type {
  AuditTransaction,
  PlatformAuditEvent,
  UserAuditEvent,
} from './types';

/**
 * Security/access audit trail. `insert*` joins the caller's transaction so the audit
 * row commits with the change it records. `log*` writes on its own and never throws;
 * use it on failure paths where the main transaction already rolled back.
 */
@Injectable()
export class AuditLogsService {
  private readonly logger = new Logger(AuditLogsService.name);

  constructor(private readonly repository: AuditLogsRepository) {}

  insertUserEvent(tx: AuditTransaction, event: UserAuditEvent) {
    return this.repository.insertUserEvent(tx, event);
  }

  insertPlatformEvent(tx: AuditTransaction, event: PlatformAuditEvent) {
    return this.repository.insertPlatformEvent(tx, event);
  }

  async logUserEvent(
    session: RequestSession,
    event: UserAuditEvent,
  ): Promise<void> {
    try {
      await this.repository.writeUserEvent(session, event);
    } catch {
      this.logger.warn(`Could not persist user audit event ${event.eventType}`);
    }
  }

  async logPlatformEvent(event: PlatformAuditEvent): Promise<void> {
    try {
      await this.repository.writePlatformEvent(event);
    } catch {
      this.logger.warn(
        `Could not persist platform audit event ${event.action}`,
      );
    }
  }

  /** A page of the business's access logs (audit:read was checked by the guard). */
  async listForBusiness(
    businessId: string,
    user: RequestSession,
    query: ListAuditLogsQueryDto,
  ) {
    if (!user.userId || user.isPlatform === true) {
      throw new ForbiddenException(PERMISSION_DENIED);
    }
    const from = query.from ? new Date(query.from) : null;
    const to = query.to ? new Date(query.to) : null;
    if (from && to && from.getTime() > to.getTime()) {
      throw new BadRequestException('"from" must not be after "to"');
    }
    const scope = {
      list: 'audit-logs',
      businessId,
      eventType: query.eventType ?? null,
      userId: query.userId ?? null,
      terminalId: query.terminalId ?? null,
      from: from?.toISOString() ?? null,
      to: to?.toISOString() ?? null,
    };
    const cursor = query.cursor
      ? decodeKeysetCursor(query.cursor, scope)
      : null;
    const rows = await this.repository.listForBusiness(
      { userId: user.userId, businessId },
      {
        businessId,
        eventType: query.eventType,
        userId: query.userId,
        terminalId: query.terminalId,
        from,
        to,
        cursor,
        limit: query.limit,
      },
    );
    return pageOf(rows, query.limit, scope);
  }

  /** A page of everything recorded about a business, for platform staff (platform:audit:read was checked by the guard). */
  async listForPlatformBusiness(
    platformUserId: string,
    businessId: string,
    query: ListPlatformBusinessAuditLogsQueryDto,
  ) {
    const from = query.from ? new Date(query.from) : null;
    const to = query.to ? new Date(query.to) : null;
    if (from && to && from.getTime() > to.getTime()) {
      throw new BadRequestException('"from" must not be after "to"');
    }
    const scope = {
      list: 'platform-business-audit-logs',
      businessId,
      branchId: query.branchId ?? null,
      terminalId: query.terminalId ?? null,
      action: query.action ?? null,
      from: from?.toISOString() ?? null,
      to: to?.toISOString() ?? null,
    };
    const cursor = query.cursor
      ? decodeKeysetCursor(query.cursor, scope)
      : null;
    const rows = await this.repository.listForPlatformBusiness(platformUserId, {
      businessId,
      branchId: query.branchId,
      terminalId: query.terminalId,
      action: query.action,
      from,
      to,
      cursor,
      limit: query.limit,
    });
    if (!rows) throw new NotFoundException('Business was not found');
    const page = pageOf(rows, query.limit, scope);
    return {
      items: page.items.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
      })),
      nextCursor: page.nextCursor,
    };
  }
}
