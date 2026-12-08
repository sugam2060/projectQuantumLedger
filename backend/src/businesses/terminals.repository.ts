import { Injectable } from '@nestjs/common';
import { and, desc, eq, lt, or, sql, type SQL } from 'drizzle-orm';
import type { KeysetCursor } from '../common/utils/keyset-cursor.util';
import { DatabaseService } from '../database/database.service';
import type { RequestSession } from '../database/database.types';
import { terminals } from '../database/schemas';
import type { BusinessTransaction } from './types';

const TERMINAL_SUMMARY = {
  id: terminals.id,
  name: terminals.name,
  terminalCode: terminals.terminalCode,
  status: terminals.status,
};

const TERMINAL_DETAIL = {
  id: terminals.id,
  branchId: terminals.branchId,
  name: terminals.name,
  terminalCode: terminals.terminalCode,
  status: terminals.status,
  lastActiveAt: terminals.lastActiveAt,
  revokedAt: terminals.revokedAt,
  createdAt: terminals.createdAt,
  updatedAt: terminals.updatedAt,
};

/** SQL for terminal registration state inside a business. */
@Injectable()
export class TerminalsRepository {
  constructor(private readonly database: DatabaseService) {}

  inSession<T>(
    session: RequestSession,
    work: (tx: BusinessTransaction) => Promise<T>,
  ): Promise<T> {
    return this.database.transactionWithSession(session, work);
  }

  /**
   * Exposes the activation target to the terminals RLS update policy for this
   * transaction only (`set_config(..., true)`).
   */
  async setActivationContext(
    tx: BusinessTransaction,
    input: { businessId: string; branchId: string; terminalCode: string },
  ): Promise<void> {
    await tx.execute(sql`
          SELECT
            set_config('app.terminal_activation_business_id', ${input.businessId}, true),
            set_config('app.terminal_activation_branch_id', ${input.branchId}, true),
            set_config('app.terminal_activation_code', ${input.terminalCode}, true)
        `);
  }

  async findByCode(
    tx: BusinessTransaction,
    input: { businessId: string; branchId: string; terminalCode: string },
  ) {
    const [row] = await tx
      .select(TERMINAL_SUMMARY)
      .from(terminals)
      .where(
        and(
          eq(terminals.businessId, input.businessId),
          eq(terminals.branchId, input.branchId),
          eq(terminals.terminalCode, input.terminalCode),
        ),
      )
      .limit(1);
    return row;
  }

  /**
   * Moves an inactive terminal to active and binds it to the device whose key
   * hashes to `deviceKeyHash`; returns undefined if it was not inactive.
   */
  async activate(
    tx: BusinessTransaction,
    terminalId: string,
    deviceKeyHash: string,
  ) {
    const now = new Date();
    const [row] = await tx
      .update(terminals)
      .set({
        status: 'active',
        deviceKeyHash,
        activatedAt: now,
        updatedAt: now,
      })
      .where(
        and(eq(terminals.id, terminalId), eq(terminals.status, 'inactive')),
      )
      .returning(TERMINAL_SUMMARY);
    return row;
  }

  /** One keyset page (newest first); fetches `limit + 1` rows. */
  listPage(
    tx: BusinessTransaction,
    input: {
      businessId: string;
      branchId?: string;
      status?: string;
      cursor: KeysetCursor | null;
      limit: number;
    },
  ) {
    const conditions: SQL[] = [eq(terminals.businessId, input.businessId)];
    if (input.branchId) conditions.push(eq(terminals.branchId, input.branchId));
    if (input.status) conditions.push(eq(terminals.status, input.status));
    if (input.cursor) {
      conditions.push(
        or(
          lt(terminals.createdAt, input.cursor.createdAt),
          and(
            eq(terminals.createdAt, input.cursor.createdAt),
            lt(terminals.id, input.cursor.id),
          ),
        )!,
      );
    }
    return tx
      .select(TERMINAL_DETAIL)
      .from(terminals)
      .where(and(...conditions))
      .orderBy(desc(terminals.createdAt), desc(terminals.id))
      .limit(input.limit + 1);
  }

  async findById(
    tx: BusinessTransaction,
    businessId: string,
    terminalId: string,
  ) {
    const [row] = await tx
      .select(TERMINAL_DETAIL)
      .from(terminals)
      .where(
        and(eq(terminals.businessId, businessId), eq(terminals.id, terminalId)),
      )
      .limit(1);
    return row;
  }

  /**
   * Renames and/or moves an active or maintenance terminal. Returns undefined when
   * no row changed: RLS (terminal:update at the terminal's branch) or the state
   * policy filtered it out.
   */
  async update(
    tx: BusinessTransaction,
    input: {
      businessId: string;
      terminalId: string;
      name?: string;
      status?: string;
    },
  ) {
    const [row] = await tx
      .update(terminals)
      .set({
        ...(input.name !== undefined && { name: input.name }),
        ...(input.status !== undefined && { status: input.status }),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(terminals.businessId, input.businessId),
          eq(terminals.id, input.terminalId),
        ),
      )
      .returning(TERMINAL_DETAIL);
    return row;
  }

  /**
   * Revokes the terminal and ends its sessions (app.revoke_terminal).
   * Outcomes: ok | not_found | forbidden.
   */
  async revoke(
    tx: BusinessTransaction,
    businessId: string,
    terminalId: string,
  ): Promise<string> {
    const result = await tx.execute<{ outcome: string }>(
      sql`SELECT app.revoke_terminal(${businessId}::uuid, ${terminalId}::uuid) AS outcome`,
    );
    return result.rows[0]?.outcome ?? 'not_found';
  }

  /**
   * Back to inactive with the device binding cleared and the terminal's sessions
   * ended (app.reset_terminal_activation).
   * Outcomes: ok | not_found | forbidden | conflict.
   */
  async resetActivation(
    tx: BusinessTransaction,
    businessId: string,
    terminalId: string,
  ): Promise<string> {
    const result = await tx.execute<{ outcome: string }>(
      sql`SELECT app.reset_terminal_activation(${businessId}::uuid, ${terminalId}::uuid) AS outcome`,
    );
    return result.rows[0]?.outcome ?? 'not_found';
  }
}
