import { Injectable } from '@nestjs/common';
import { and, desc, eq, lt, or, type SQL } from 'drizzle-orm';
import type { KeysetCursor } from '../common/utils/keyset-cursor.util';
import { DatabaseService } from '../database/database.service';
import { businessProvisioningRequests } from '../database/schemas';
import type { PlatformTransaction } from './types';

type NewBusinessRequest = typeof businessProvisioningRequests.$inferInsert;

const LIST_COLUMNS = {
  id: businessProvisioningRequests.id,
  legalName: businessProvisioningRequests.legalName,
  displayName: businessProvisioningRequests.displayName,
  primaryContactName: businessProvisioningRequests.primaryContactName,
  primaryContactEmail: businessProvisioningRequests.primaryContactEmail,
  primaryContactPhone: businessProvisioningRequests.primaryContactPhone,
  address: businessProvisioningRequests.address,
  status: businessProvisioningRequests.status,
  reviewedAt: businessProvisioningRequests.reviewedAt,
  reviewNotes: businessProvisioningRequests.reviewNotes,
  provisionedBusinessId: businessProvisioningRequests.provisionedBusinessId,
  createdAt: businessProvisioningRequests.createdAt,
};

const DETAIL_COLUMNS = {
  ...LIST_COLUMNS,
  reviewedBy: businessProvisioningRequests.reviewedBy,
  documents: businessProvisioningRequests.documents,
};

/** SQL for public business enquiries and their review by platform staff. */
@Injectable()
export class BusinessRequestsRepository {
  constructor(private readonly database: DatabaseService) {}

  /** Inserts a request with no tenant context (the caller is anonymous). */
  async insert(values: NewBusinessRequest): Promise<void> {
    await this.database.transactionWithSession({}, async (tx) => {
      await tx.insert(businessProvisioningRequests).values(values);
    });
  }

  /** Runs `work` in one transaction under a platform RLS session. */
  inPlatformTransaction<T>(
    platformUserId: string,
    work: (tx: PlatformTransaction) => Promise<T>,
  ): Promise<T> {
    return this.database.transactionWithSession(
      { isPlatform: true, platformUserId },
      work,
    );
  }

  /** One keyset page (newest first); fetches `limit + 1` rows. */
  listPage(
    tx: PlatformTransaction,
    input: { status?: string; cursor: KeysetCursor | null; limit: number },
  ) {
    const conditions: SQL[] = [];
    if (input.status) {
      conditions.push(eq(businessProvisioningRequests.status, input.status));
    }
    if (input.cursor) {
      conditions.push(
        or(
          lt(businessProvisioningRequests.createdAt, input.cursor.createdAt),
          and(
            eq(businessProvisioningRequests.createdAt, input.cursor.createdAt),
            lt(businessProvisioningRequests.id, input.cursor.id),
          ),
        )!,
      );
    }
    return tx
      .select(LIST_COLUMNS)
      .from(businessProvisioningRequests)
      .where(and(...conditions))
      .orderBy(
        desc(businessProvisioningRequests.createdAt),
        desc(businessProvisioningRequests.id),
      )
      .limit(input.limit + 1);
  }

  async findById(tx: PlatformTransaction, requestId: string) {
    const [row] = await tx
      .select(DETAIL_COLUMNS)
      .from(businessProvisioningRequests)
      .where(eq(businessProvisioningRequests.id, requestId))
      .limit(1);
    return row;
  }

  /** Locks the request row for the rest of the transaction. */
  async lockById(tx: PlatformTransaction, requestId: string) {
    const [row] = await tx
      .select({
        id: businessProvisioningRequests.id,
        status: businessProvisioningRequests.status,
      })
      .from(businessProvisioningRequests)
      .where(eq(businessProvisioningRequests.id, requestId))
      .limit(1)
      .for('update');
    return row;
  }

  async markRejected(
    tx: PlatformTransaction,
    input: {
      requestId: string;
      platformUserId: string;
      notes: string;
      at: Date;
    },
  ): Promise<void> {
    await tx
      .update(businessProvisioningRequests)
      .set({
        status: 'rejected',
        reviewedBy: input.platformUserId,
        reviewedAt: input.at,
        reviewNotes: input.notes,
        updatedAt: input.at,
      })
      .where(eq(businessProvisioningRequests.id, input.requestId));
  }
}
