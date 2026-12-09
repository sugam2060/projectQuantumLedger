import { Injectable } from '@nestjs/common';
import {
  and,
  desc,
  eq,
  gt,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { KeysetCursor } from '../common/utils/keyset-cursor.util';
import { DatabaseService } from '../database/database.service';
import type { RequestSession } from '../database/database.types';
import {
  branches,
  business,
  serviceRequests,
  terminals,
  users,
} from '../database/schemas';
import type {
  ServiceRequestKind,
  ServiceRequestStatus,
  ServiceRequestTransaction,
} from './types';
import type { ServiceRequestRow } from './utils/service-request-view.util';

type NewServiceRequest = typeof serviceRequests.$inferInsert;

const VIEW_COLUMNS = {
  id: serviceRequests.id,
  businessId: serviceRequests.businessId,
  businessName: business.displayName,
  kind: serviceRequests.kind,
  status: serviceRequests.status,
  payload: serviceRequests.payload,
  amountPaisa: serviceRequests.amountPaisa,
  currency: serviceRequests.currency,
  createdAt: serviceRequests.createdAt,
  updatedAt: serviceRequests.updatedAt,
  reviewedAt: serviceRequests.reviewedAt,
  reviewNotes: serviceRequests.reviewNotes,
  paidAt: serviceRequests.paidAt,
  requestedById: users.id,
  requestedByName: users.name,
};

export type ListFilter = {
  businessId?: string;
  kind?: ServiceRequestKind;
  status?: ServiceRequestStatus;
  /** true: payment status `paid`; false: not paid. */
  paid?: boolean;
  cursor: KeysetCursor | null;
  limit: number;
};

export type PlatformRevokeOutcome = 'ok' | 'not_found' | 'forbidden';

/**
 * All SQL of the service requests. It also reads branches and terminals of a
 * business (validation of requests, provisioning targets): a deliberate, read-only
 * dependency, since a request must refer to real rows.
 */
@Injectable()
export class ServiceRequestsRepository {
  constructor(private readonly database: DatabaseService) {}

  inSession<T>(
    session: RequestSession,
    work: (tx: ServiceRequestTransaction) => Promise<T>,
  ): Promise<T> {
    return this.database.transactionWithSession(session, work);
  }

  /** Runs `work` in one transaction under a platform RLS session. */
  inPlatformTransaction<T>(
    platformUserId: string,
    work: (tx: ServiceRequestTransaction) => Promise<T>,
  ): Promise<T> {
    return this.database.transactionWithSession(
      { isPlatform: true, platformUserId },
      work,
    );
  }

  private selectView(tx: ServiceRequestTransaction) {
    return tx
      .select(VIEW_COLUMNS)
      .from(serviceRequests)
      .innerJoin(business, eq(business.id, serviceRequests.businessId))
      .leftJoin(users, eq(users.id, serviceRequests.requestedBy));
  }

  async insert(tx: ServiceRequestTransaction, values: NewServiceRequest) {
    const [row] = await tx
      .insert(serviceRequests)
      .values(values)
      .returning({ id: serviceRequests.id });
    return row;
  }

  async findView(
    tx: ServiceRequestTransaction,
    requestId: string,
    businessId?: string,
  ): Promise<ServiceRequestRow | undefined> {
    const [row] = await this.selectView(tx)
      .where(
        and(
          eq(serviceRequests.id, requestId),
          businessId ? eq(serviceRequests.businessId, businessId) : undefined,
        ),
      )
      .limit(1);
    return row;
  }

  /** Same as `findView`, but locks the request row until the transaction ends. */
  async lockView(
    tx: ServiceRequestTransaction,
    requestId: string,
    businessId?: string,
  ): Promise<ServiceRequestRow | undefined> {
    const [row] = await this.selectView(tx)
      .where(
        and(
          eq(serviceRequests.id, requestId),
          businessId ? eq(serviceRequests.businessId, businessId) : undefined,
        ),
      )
      .limit(1)
      .for('update', { of: serviceRequests });
    return row;
  }

  /** Columns provisioning needs besides the view (targets, price snapshot). */
  async findTargets(tx: ServiceRequestTransaction, requestId: string) {
    const [row] = await tx
      .select({
        branchId: serviceRequests.branchId,
        targetId: serviceRequests.targetId,
        result: serviceRequests.result,
      })
      .from(serviceRequests)
      .where(eq(serviceRequests.id, requestId))
      .limit(1);
    return row;
  }

  /** One keyset page (newest first); fetches `limit + 1` rows. */
  listPage(tx: ServiceRequestTransaction, filter: ListFilter) {
    const conditions: SQL[] = [];
    if (filter.businessId) {
      conditions.push(eq(serviceRequests.businessId, filter.businessId));
    }
    if (filter.kind) conditions.push(eq(serviceRequests.kind, filter.kind));
    if (filter.status) {
      conditions.push(eq(serviceRequests.status, filter.status));
    }
    if (filter.paid === true) {
      conditions.push(
        or(
          isNotNull(serviceRequests.paidAt),
          eq(serviceRequests.amountPaisa, 0),
        )!,
      );
    } else if (filter.paid === false) {
      conditions.push(
        and(
          isNull(serviceRequests.paidAt),
          gt(serviceRequests.amountPaisa, 0),
        )!,
      );
    }
    if (filter.cursor) {
      conditions.push(
        or(
          lt(serviceRequests.createdAt, filter.cursor.createdAt),
          and(
            eq(serviceRequests.createdAt, filter.cursor.createdAt),
            lt(serviceRequests.id, filter.cursor.id),
          ),
        )!,
      );
    }
    return this.selectView(tx)
      .where(and(...conditions))
      .orderBy(desc(serviceRequests.createdAt), desc(serviceRequests.id))
      .limit(filter.limit + 1);
  }

  /** awaiting_payment -> cancelled. Undefined when the request was not awaiting payment. */
  async markCancelled(
    tx: ServiceRequestTransaction,
    requestId: string,
    at: Date,
  ) {
    const [row] = await tx
      .update(serviceRequests)
      .set({ status: 'cancelled', updatedAt: at })
      .where(
        and(
          eq(serviceRequests.id, requestId),
          eq(serviceRequests.status, 'awaiting_payment'),
        ),
      )
      .returning({ id: serviceRequests.id });
    return row;
  }

  /** awaiting_payment -> paid, once a verified payment was matched. */
  async markPaid(
    tx: ServiceRequestTransaction,
    requestId: string,
    paidAt: Date,
  ) {
    const [row] = await tx
      .update(serviceRequests)
      .set({ status: 'paid', paidAt, updatedAt: paidAt })
      .where(
        and(
          eq(serviceRequests.id, requestId),
          eq(serviceRequests.status, 'awaiting_payment'),
        ),
      )
      .returning({ id: serviceRequests.id });
    return row;
  }

  /** awaiting_payment | paid -> rejected. */
  async markRejected(
    tx: ServiceRequestTransaction,
    input: {
      requestId: string;
      platformUserId: string;
      notes: string;
      at: Date;
    },
  ) {
    const [row] = await tx
      .update(serviceRequests)
      .set({
        status: 'rejected',
        reviewedBy: input.platformUserId,
        reviewedAt: input.at,
        reviewNotes: input.notes,
        updatedAt: input.at,
      })
      .where(
        and(
          eq(serviceRequests.id, input.requestId),
          or(
            eq(serviceRequests.status, 'awaiting_payment'),
            eq(serviceRequests.status, 'paid'),
          ),
        ),
      )
      .returning({ id: serviceRequests.id });
    return row;
  }

  /** paid -> provisioned | completed, recording what happened. */
  async markFulfilled(
    tx: ServiceRequestTransaction,
    input: {
      requestId: string;
      status: 'provisioned' | 'completed';
      platformUserId: string;
      branchId: string | null;
      result: Record<string, unknown>;
      at: Date;
    },
  ) {
    const [row] = await tx
      .update(serviceRequests)
      .set({
        status: input.status,
        reviewedBy: input.platformUserId,
        reviewedAt: input.at,
        fulfilledAt: input.at,
        result: input.result,
        ...(input.branchId ? { branchId: input.branchId } : {}),
        updatedAt: input.at,
      })
      .where(
        and(
          eq(serviceRequests.id, input.requestId),
          eq(serviceRequests.status, 'paid'),
        ),
      )
      .returning({ id: serviceRequests.id });
    return row;
  }

  // Reads of the business's own rows, used to validate what a request refers to.

  async findBranch(
    tx: ServiceRequestTransaction,
    businessId: string,
    branchId: string,
  ) {
    const [row] = await tx
      .select({
        id: branches.id,
        name: branches.name,
        isActive: branches.isActive,
      })
      .from(branches)
      .where(
        and(eq(branches.id, branchId), eq(branches.businessId, businessId)),
      )
      .limit(1);
    return row;
  }

  async branchCodeExists(
    tx: ServiceRequestTransaction,
    businessId: string,
    code: string,
  ): Promise<boolean> {
    const [row] = await tx
      .select({ id: branches.id })
      .from(branches)
      .where(and(eq(branches.businessId, businessId), eq(branches.code, code)))
      .limit(1);
    return row !== undefined;
  }

  async findTerminal(
    tx: ServiceRequestTransaction,
    businessId: string,
    terminalId: string,
  ) {
    const [row] = await tx
      .select({
        id: terminals.id,
        name: terminals.name,
        branchId: terminals.branchId,
        status: terminals.status,
      })
      .from(terminals)
      .where(
        and(eq(terminals.id, terminalId), eq(terminals.businessId, businessId)),
      )
      .limit(1);
    return row;
  }

  /** app.platform_revoke_terminal: revokes the terminal and ends its sessions. */
  async platformRevokeTerminal(
    tx: ServiceRequestTransaction,
    businessId: string,
    terminalId: string,
  ): Promise<PlatformRevokeOutcome> {
    const result = await tx.execute<{ outcome: PlatformRevokeOutcome }>(
      sql`SELECT app.platform_revoke_terminal(${businessId}::uuid, ${terminalId}::uuid) AS outcome`,
    );
    return result.rows[0]?.outcome ?? 'not_found';
  }

  /** app.platform_revoke_branch: deactivates the branch and revokes all its terminals. */
  async platformRevokeBranch(
    tx: ServiceRequestTransaction,
    businessId: string,
    branchId: string,
  ): Promise<PlatformRevokeOutcome> {
    const result = await tx.execute<{ outcome: PlatformRevokeOutcome }>(
      sql`SELECT app.platform_revoke_branch(${businessId}::uuid, ${branchId}::uuid) AS outcome`,
    );
    return result.rows[0]?.outcome ?? 'not_found';
  }
}
