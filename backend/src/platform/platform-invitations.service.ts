import { Injectable, NotFoundException } from '@nestjs/common';
import { AuditLogsService, type AuditRequestContext } from '../audit-logs';
import { decodeKeysetCursor, pageOf } from '../common/utils/keyset-cursor.util';
import type {
  ListPlatformInvitationsQueryDto,
  PlatformInvitationStatus,
} from './dto/list-platform-invitations-query.dto';
import { PlatformInvitationsRepository } from './platform-invitations.repository';
import type { PlatformInvitationItem } from './types';

/** Staff invitations: list them (with a derived status) and revoke open ones. */
@Injectable()
export class PlatformInvitationsService {
  constructor(
    private readonly repository: PlatformInvitationsRepository,
    private readonly auditLogs: AuditLogsService,
  ) {}

  list(query: ListPlatformInvitationsQueryDto, platformUserId: string) {
    const scope = {
      list: 'platform-invitations',
      status: query.status ?? null,
    };
    const cursor = query.cursor
      ? decodeKeysetCursor(query.cursor, scope)
      : null;
    const now = new Date();
    return this.repository.inPlatformTransaction(platformUserId, async (tx) => {
      const rows = await this.repository.listPage(tx, {
        status: query.status,
        now,
        cursor,
        limit: query.limit,
      });
      const page = pageOf(rows, query.limit, scope);
      return {
        items: page.items.map(
          ({
            consumedAt,
            revokedAt,
            ...invitation
          }): PlatformInvitationItem => ({
            ...invitation,
            status: invitationStatus(
              { consumedAt, revokedAt },
              invitation.expiresAt,
              now,
            ),
          }),
        ),
        nextCursor: page.nextCursor,
      };
    });
  }

  async revoke(
    invitationId: string,
    platformUserId: string,
    auditContext: AuditRequestContext = {},
  ): Promise<{ message: string }> {
    return this.repository.inPlatformTransaction(platformUserId, async (tx) => {
      const revoked = await this.repository.revoke(
        tx,
        invitationId,
        new Date(),
      );
      if (!revoked) {
        throw new NotFoundException('Open invitation was not found');
      }
      await this.auditLogs.insertPlatformEvent(tx, {
        ...auditContext,
        platformUserId,
        action: 'PLATFORM_INVITATION_REVOKED',
        responseStatus: 200,
        metadata: { invitationId },
      });
      return { message: 'Invitation revoked' };
    });
  }
}

function invitationStatus(
  state: { consumedAt: Date | null; revokedAt: Date | null },
  expiresAt: Date,
  now: Date,
): PlatformInvitationStatus {
  if (state.consumedAt) return 'accepted';
  if (state.revokedAt) return 'revoked';
  return expiresAt > now ? 'open' : 'expired';
}
