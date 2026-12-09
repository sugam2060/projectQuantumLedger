import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditLogsService, type AuditRequestContext } from '../audit-logs';
import { PERMISSION_DENIED } from '../authorization';
import { decodeKeysetCursor, pageOf } from '../common/utils/keyset-cursor.util';
import type { ListPlatformUsersQueryDto } from './dto/list-platform-users-query.dto';
import type { UpdatePlatformUserDto } from './dto/update-platform-user.dto';
import { PlatformUsersRepository } from './platform-users.repository';

/** Staff directory: list accounts, change their role or status. */
@Injectable()
export class PlatformStaffService {
  constructor(
    private readonly repository: PlatformUsersRepository,
    private readonly auditLogs: AuditLogsService,
  ) {}

  list(query: ListPlatformUsersQueryDto, platformUserId: string) {
    const scope = {
      list: 'platform-users',
      status: query.status ?? null,
      role: query.role ?? null,
    };
    const cursor = query.cursor
      ? decodeKeysetCursor(query.cursor, scope)
      : null;
    return this.repository.inPlatformTransaction(platformUserId, async (tx) => {
      const rows = await this.repository.listPage(tx, {
        status: query.status,
        role: query.role,
        cursor,
        limit: query.limit,
      });
      return pageOf(rows, query.limit, scope);
    });
  }

  /** Who may change whom is decided in SQL (app.update_platform_user). */
  async update(
    targetId: string,
    dto: UpdatePlatformUserDto,
    platformUserId: string,
    auditContext: AuditRequestContext = {},
  ) {
    if (dto.role === undefined && dto.status === undefined) {
      throw new BadRequestException('Provide a role or a status to change');
    }
    return this.repository.inPlatformTransaction(platformUserId, async (tx) => {
      const outcome = await this.repository.update(tx, {
        platformUserId: targetId,
        role: dto.role,
        status: dto.status,
      });
      if (outcome === 'not_found') {
        throw new NotFoundException('Platform user was not found');
      }
      if (outcome === 'forbidden') {
        throw new ForbiddenException(PERMISSION_DENIED);
      }
      if (outcome !== 'ok') {
        throw new BadRequestException('Invalid platform user change');
      }
      await this.auditLogs.insertPlatformEvent(tx, {
        ...auditContext,
        platformUserId,
        action: 'PLATFORM_USER_UPDATED',
        responseStatus: 200,
        metadata: {
          targetPlatformUserId: targetId,
          ...(dto.role !== undefined && { role: dto.role }),
          ...(dto.status !== undefined && { status: dto.status }),
        },
      });
      const row = await this.repository.findById(tx, targetId);
      if (!row) throw new NotFoundException('Platform user was not found');
      return row;
    });
  }
}
