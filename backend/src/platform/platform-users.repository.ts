import { Injectable } from '@nestjs/common';
import { and, desc, eq, lt, or, sql, type SQL } from 'drizzle-orm';
import type { KeysetCursor } from '../common/utils/keyset-cursor.util';
import { DatabaseService } from '../database/database.service';
import { invitations, platformUsers } from '../database/schemas';
import type { PlatformTransaction } from './types';

type NewInvitation = typeof invitations.$inferInsert;

const STAFF_COLUMNS = {
  id: platformUsers.id,
  email: platformUsers.emailNormalized,
  name: platformUsers.name,
  role: platformUsers.role,
  status: platformUsers.status,
  isBootstrap: platformUsers.isBootstrap,
  createdAt: platformUsers.createdAt,
};

/** SQL for platform users and their invitations. */
@Injectable()
export class PlatformUsersRepository {
  constructor(private readonly database: DatabaseService) {}

  /** Runs `work` in one transaction as the inviting platform user. */
  inInvitationTransaction<T>(
    input: { platformUserId: string; inviteeEmail: string },
    work: (tx: PlatformTransaction) => Promise<T>,
  ): Promise<T> {
    return this.database.transactionWithSession(
      { platformUserId: input.platformUserId },
      work,
    );
  }

  /** True when a platform account already uses this email. */
  async isPlatformEmailInUse(
    tx: PlatformTransaction,
    email: string,
  ): Promise<boolean> {
    const result = await tx.execute<{ in_use: boolean }>(
      sql`SELECT app.platform_email_in_use(${email}) AS in_use`,
    );
    return result.rows[0]?.in_use === true;
  }

  /** Public: consumes a staff invitation and creates the account (in SQL). */
  acceptInvitation(
    tokenHash: string,
    passwordHash: string,
  ): Promise<{ outcome: string; platformUserId: string | null }> {
    return this.database.transactionWithSession({}, async (tx) => {
      const result = await tx.execute<{
        outcome: string;
        platform_user_id: string | null;
      }>(
        sql`SELECT outcome, platform_user_id
              FROM app.accept_platform_invitation(${tokenHash}, ${passwordHash})`,
      );
      const row = result.rows[0];
      return {
        outcome: row?.outcome ?? 'invalid',
        platformUserId: row?.platform_user_id ?? null,
      };
    });
  }

  async insertInvitation(
    tx: PlatformTransaction,
    values: NewInvitation,
  ): Promise<void> {
    await tx.insert(invitations).values(values);
  }

  /** Runs `work` in one transaction as a platform user. */
  inPlatformTransaction<T>(
    platformUserId: string,
    work: (tx: PlatformTransaction) => Promise<T>,
  ): Promise<T> {
    return this.database.transactionWithSession(
      { isPlatform: true, platformUserId },
      work,
    );
  }

  /** One keyset page of staff accounts (newest first); `limit + 1` rows. */
  listPage(
    tx: PlatformTransaction,
    input: {
      status?: string;
      role?: string;
      cursor: KeysetCursor | null;
      limit: number;
    },
  ) {
    const conditions: SQL[] = [];
    if (input.status) conditions.push(eq(platformUsers.status, input.status));
    if (input.role) conditions.push(eq(platformUsers.role, input.role));
    if (input.cursor) {
      conditions.push(
        or(
          lt(platformUsers.createdAt, input.cursor.createdAt),
          and(
            eq(platformUsers.createdAt, input.cursor.createdAt),
            lt(platformUsers.id, input.cursor.id),
          ),
        )!,
      );
    }
    return tx
      .select(STAFF_COLUMNS)
      .from(platformUsers)
      .where(and(...conditions))
      .orderBy(desc(platformUsers.createdAt), desc(platformUsers.id))
      .limit(input.limit + 1);
  }

  async findById(tx: PlatformTransaction, platformUserId: string) {
    const [row] = await tx
      .select(STAFF_COLUMNS)
      .from(platformUsers)
      .where(eq(platformUsers.id, platformUserId))
      .limit(1);
    return row;
  }

  /**
   * Changes a staff account through app.update_platform_user, which enforces who
   * may change whom and ends the target's sessions when needed.
   * Outcomes: ok | not_found | forbidden | invalid.
   */
  async update(
    tx: PlatformTransaction,
    input: { platformUserId: string; role?: string; status?: string },
  ): Promise<string> {
    const result = await tx.execute<{ outcome: string }>(
      sql`SELECT app.update_platform_user(
            ${input.platformUserId}::uuid,
            ${input.role ?? null}::text,
            ${input.status ?? null}::text
          ) AS outcome`,
    );
    return result.rows[0]?.outcome ?? 'invalid';
  }
}
