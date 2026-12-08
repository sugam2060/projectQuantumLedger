import { Injectable } from '@nestjs/common';
import {
  and,
  desc,
  eq,
  gt,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
  type SQL,
} from 'drizzle-orm';
import type { KeysetCursor } from '../common/utils/keyset-cursor.util';
import { DatabaseService } from '../database/database.service';
import { invitations } from '../database/schemas';
import type { PlatformInvitationStatus } from './dto/list-platform-invitations-query.dto';
import type { PlatformTransaction } from './types';

/** SQL for staff invitations (list and revoke; creating is in PlatformUsersRepository). */
@Injectable()
export class PlatformInvitationsRepository {
  constructor(private readonly database: DatabaseService) {}

  inPlatformTransaction<T>(
    platformUserId: string,
    work: (tx: PlatformTransaction) => Promise<T>,
  ): Promise<T> {
    return this.database.transactionWithSession(
      { isPlatform: true, platformUserId },
      work,
    );
  }

  /** One keyset page (newest first); `limit + 1` rows. Never selects the token hash. */
  listPage(
    tx: PlatformTransaction,
    input: {
      status?: PlatformInvitationStatus;
      now: Date;
      cursor: KeysetCursor | null;
      limit: number;
    },
  ) {
    const conditions: SQL[] = [eq(invitations.invitationType, 'platform_user')];
    switch (input.status) {
      case 'accepted':
        conditions.push(isNotNull(invitations.consumedAt));
        break;
      case 'revoked':
        conditions.push(isNotNull(invitations.revokedAt));
        break;
      case 'open':
        conditions.push(
          isNull(invitations.consumedAt),
          isNull(invitations.revokedAt),
          gt(invitations.expiresAt, input.now),
        );
        break;
      case 'expired':
        conditions.push(
          isNull(invitations.consumedAt),
          isNull(invitations.revokedAt),
          lte(invitations.expiresAt, input.now),
        );
        break;
      default:
        break;
    }
    if (input.cursor) {
      conditions.push(
        or(
          lt(invitations.createdAt, input.cursor.createdAt),
          and(
            eq(invitations.createdAt, input.cursor.createdAt),
            lt(invitations.id, input.cursor.id),
          ),
        )!,
      );
    }
    return tx
      .select({
        id: invitations.id,
        email: invitations.emailNormalized,
        inviteeName: invitations.inviteeName,
        role: invitations.platformRole,
        expiresAt: invitations.expiresAt,
        consumedAt: invitations.consumedAt,
        revokedAt: invitations.revokedAt,
        createdAt: invitations.createdAt,
        invitedByPlatformUserId: invitations.invitedByPlatformUserId,
      })
      .from(invitations)
      .where(and(...conditions))
      .orderBy(desc(invitations.createdAt), desc(invitations.id))
      .limit(input.limit + 1);
  }

  /** Revokes an open, unexpired staff invitation; false when there is none. */
  async revoke(
    tx: PlatformTransaction,
    invitationId: string,
    now: Date,
  ): Promise<boolean> {
    const rows = await tx
      .update(invitations)
      .set({ revokedAt: now, updatedAt: now })
      .where(
        and(
          eq(invitations.id, invitationId),
          eq(invitations.invitationType, 'platform_user'),
          isNull(invitations.consumedAt),
          isNull(invitations.revokedAt),
          gt(invitations.expiresAt, now),
        ),
      )
      .returning({ id: invitations.id });
    return rows.length > 0;
  }
}
