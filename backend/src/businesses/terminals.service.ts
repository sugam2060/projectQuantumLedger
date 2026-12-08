import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AuditLogsService, type AuditRequestContext } from '../audit-logs';
import { PERMISSION_DENIED } from '../authorization';
import {
  generateOpaqueToken,
  hashOpaqueToken,
} from '../common/utils/opaque-token.util';
import { decodeKeysetCursor, pageOf } from '../common/utils/keyset-cursor.util';
import type { RequestSession } from '../database/database.types';
import type { ListTerminalsQueryDto } from './dto/list-terminals-query.dto';
import type { UpdateTerminalDto } from './dto/update-terminal.dto';
import { TerminalsRepository } from './terminals.repository';

type TerminalRow = NonNullable<
  Awaited<ReturnType<TerminalsRepository['findById']>>
>;

const ALREADY_ACTIVATED = 'Terminal is already activated on another device';

/**
 * The activation code is only needed while a terminal waits to be activated;
 * afterwards the list must not hand it to every member who can read terminals.
 */
function toTerminalView(row: TerminalRow) {
  return {
    ...row,
    terminalCode: row.status === 'inactive' ? row.terminalCode : null,
  };
}

/** The request context for a business user acting inside one business. */
function businessSession(
  user: RequestSession,
  businessId: string,
): RequestSession {
  if (!user.userId || user.isPlatform === true) {
    throw new ForbiddenException(PERMISSION_DENIED);
  }
  return { userId: user.userId, businessId };
}

/** Terminal lifecycle inside a business: list, activate, update, revoke. */
@Injectable()
export class TerminalsService {
  private readonly logger = new Logger(TerminalsService.name);

  constructor(
    private readonly repository: TerminalsRepository,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async activateTerminal(
    businessId: string,
    branchId: string,
    terminalCode: string,
    session: RequestSession,
    auditContext: AuditRequestContext = {},
  ) {
    // terminal:activate was checked by PermissionGuard; RLS checks it again.
    try {
      return await this.repository.inSession(session, async (tx) => {
        const target = { businessId, branchId, terminalCode };
        await this.repository.setActivationContext(tx, target);
        const terminal = await this.repository.findByCode(tx, target);
        if (!terminal) throw new NotFoundException('Terminal was not found');
        if (terminal.status === 'active' || terminal.status === 'maintenance') {
          throw new ConflictException(ALREADY_ACTIVATED);
        }
        if (terminal.status !== 'inactive') {
          throw new ConflictException('Terminal cannot be activated');
        }
        // The key is shown once, here; only its hash is stored.
        const deviceKey = generateOpaqueToken();
        const activated = await this.repository.activate(
          tx,
          terminal.id,
          hashOpaqueToken(deviceKey),
        );
        // Lost a race with another activation of the same code.
        if (!activated) throw new ConflictException(ALREADY_ACTIVATED);
        await this.auditLogs.insertUserEvent(tx, {
          ...auditContext,
          userId: session.userId,
          businessId,
          eventType: 'TERMINAL_ACTIVATED',
          responseStatus: 200,
          metadata: { terminalId: terminal.id, branchId },
        });
        return { ...activated, deviceKey };
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(
        `Failed to activate terminal in branch ${branchId}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new ServiceUnavailableException(
        'Terminal activation is temporarily unavailable',
      );
    }
  }

  async listTerminals(
    businessId: string,
    user: RequestSession,
    query: ListTerminalsQueryDto,
  ) {
    const session = businessSession(user, businessId);
    const scope = {
      list: 'terminals',
      businessId,
      branchId: query.branchId ?? null,
      status: query.status ?? null,
    };
    const cursor = query.cursor
      ? decodeKeysetCursor(query.cursor, scope)
      : null;
    return this.guarded('Terminal list', () =>
      this.repository.inSession(session, async (tx) => {
        const rows = await this.repository.listPage(tx, {
          businessId,
          branchId: query.branchId,
          status: query.status,
          cursor,
          limit: query.limit,
        });
        const page = pageOf(rows, query.limit, scope);
        return {
          items: page.items.map(toTerminalView),
          nextCursor: page.nextCursor,
        };
      }),
    );
  }

  async updateTerminal(
    businessId: string,
    terminalId: string,
    dto: UpdateTerminalDto,
    user: RequestSession,
    auditContext: AuditRequestContext = {},
  ) {
    if (dto.name === undefined && dto.status === undefined) {
      throw new BadRequestException('Provide a name or a status to change');
    }
    const session = businessSession(user, businessId);
    return this.guarded('Terminal update', () =>
      this.repository.inSession(session, async (tx) => {
        const current = await this.repository.findById(
          tx,
          businessId,
          terminalId,
        );
        if (!current) throw new NotFoundException('Terminal was not found');
        if (current.status !== 'active' && current.status !== 'maintenance') {
          throw new ConflictException(
            current.status === 'revoked'
              ? 'A revoked terminal cannot be changed'
              : 'Activate the terminal before changing it',
          );
        }
        const updated = await this.repository.update(tx, {
          businessId,
          terminalId,
          name: dto.name,
          status: dto.status,
        });
        // Zero rows after a successful read: RLS refused terminal:update here.
        if (!updated) throw new ForbiddenException(PERMISSION_DENIED);
        await this.auditLogs.insertUserEvent(tx, {
          ...auditContext,
          userId: session.userId,
          businessId,
          eventType: 'TERMINAL_UPDATED',
          responseStatus: 200,
          metadata: {
            terminalId,
            ...(dto.name !== undefined && { name: dto.name }),
            ...(dto.status !== undefined && { status: dto.status }),
          },
        });
        return toTerminalView(updated);
      }),
    );
  }

  /** Revokes a terminal for good and ends its sessions. Revoking twice is a no-op. */
  async revokeTerminal(
    businessId: string,
    terminalId: string,
    user: RequestSession,
    auditContext: AuditRequestContext = {},
  ) {
    const session = businessSession(user, businessId);
    return this.guarded('Terminal revocation', () =>
      this.repository.inSession(session, async (tx) => {
        const before = await this.repository.findById(
          tx,
          businessId,
          terminalId,
        );
        if (!before) throw new NotFoundException('Terminal was not found');
        const outcome = await this.repository.revoke(
          tx,
          businessId,
          terminalId,
        );
        if (outcome === 'not_found') {
          throw new NotFoundException('Terminal was not found');
        }
        if (outcome !== 'ok') throw new ForbiddenException(PERMISSION_DENIED);
        if (before.status !== 'revoked') {
          await this.auditLogs.insertUserEvent(tx, {
            ...auditContext,
            userId: session.userId,
            businessId,
            eventType: 'TERMINAL_REVOKED',
            responseStatus: 200,
            metadata: { terminalId, branchId: before.branchId },
          });
        }
        const after = await this.repository.findById(
          tx,
          businessId,
          terminalId,
        );
        if (!after) throw new NotFoundException('Terminal was not found');
        return toTerminalView(after);
      }),
    );
  }

  /**
   * Hands a terminal back to `inactive` so another machine can activate it: the
   * device key stops working and the terminal's sessions end. Resetting an
   * inactive terminal changes nothing.
   */
  async resetActivation(
    businessId: string,
    terminalId: string,
    user: RequestSession,
    auditContext: AuditRequestContext = {},
  ) {
    const session = businessSession(user, businessId);
    return this.guarded('Terminal reset', () =>
      this.repository.inSession(session, async (tx) => {
        const before = await this.repository.findById(
          tx,
          businessId,
          terminalId,
        );
        if (!before) throw new NotFoundException('Terminal was not found');
        const outcome = await this.repository.resetActivation(
          tx,
          businessId,
          terminalId,
        );
        if (outcome === 'not_found') {
          throw new NotFoundException('Terminal was not found');
        }
        if (outcome === 'conflict') {
          throw new ConflictException('A revoked terminal cannot be reset');
        }
        if (outcome !== 'ok') throw new ForbiddenException(PERMISSION_DENIED);
        if (before.status !== 'inactive') {
          await this.auditLogs.insertUserEvent(tx, {
            ...auditContext,
            userId: session.userId,
            businessId,
            eventType: 'TERMINAL_ACTIVATION_RESET',
            responseStatus: 200,
            metadata: { terminalId, branchId: before.branchId },
          });
        }
        const after = await this.repository.findById(
          tx,
          businessId,
          terminalId,
        );
        if (!after) throw new NotFoundException('Terminal was not found');
        return toTerminalView(after);
      }),
    );
  }

  /** Lets HttpExceptions through; any other failure becomes one logged 503. */
  private async guarded<T>(what: string, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(
        `${what} failed`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new ServiceUnavailableException(
        `${what} is temporarily unavailable`,
      );
    }
  }
}
