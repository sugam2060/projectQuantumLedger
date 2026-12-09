import { Injectable } from '@nestjs/common';
import { and, desc, eq, inArray } from 'drizzle-orm';
import {
  DatabaseService,
  type DrizzleTransaction,
} from '../database/database.service';
import type { RequestSession } from '../database/database.types';
import { payments } from '../database/schemas';

type NewPayment = typeof payments.$inferInsert;

const PAYMENT_COLUMNS = {
  id: payments.id,
  referenceId: payments.referenceId,
  provider: payments.provider,
  amountPaisa: payments.amountPaisa,
  currency: payments.currency,
  status: payments.status,
  providerRef: payments.providerRef,
  verifiedAt: payments.verifiedAt,
  createdAt: payments.createdAt,
};

/** All SQL of the payments module. */
@Injectable()
export class PaymentsRepository {
  constructor(private readonly database: DatabaseService) {}

  inSession<T>(
    session: RequestSession,
    work: (tx: DrizzleTransaction) => Promise<T>,
  ): Promise<T> {
    return this.database.transactionWithSession(session, work);
  }

  async insert(tx: DrizzleTransaction, values: NewPayment) {
    const [row] = await tx
      .insert(payments)
      .values(values)
      .returning(PAYMENT_COLUMNS);
    return row;
  }

  async findById(tx: DrizzleTransaction, paymentId: string) {
    const [row] = await tx
      .select(PAYMENT_COLUMNS)
      .from(payments)
      .where(eq(payments.id, paymentId))
      .limit(1);
    return row;
  }

  /** Locks the row until the transaction ends, so two verifications queue up. */
  async lockById(tx: DrizzleTransaction, paymentId: string) {
    const [row] = await tx
      .select(PAYMENT_COLUMNS)
      .from(payments)
      .where(eq(payments.id, paymentId))
      .limit(1)
      .for('update');
    return row;
  }

  /**
   * Compare-and-set: records the provider's verdict only while the payment is
   * still `initiated`. Returns undefined when it was already decided.
   */
  async settle(
    tx: DrizzleTransaction,
    paymentId: string,
    verdict: {
      status: 'verified' | 'failed';
      providerTransactionId: string | null;
      raw: Record<string, unknown>;
      at: Date;
    },
  ) {
    const [row] = await tx
      .update(payments)
      .set({
        status: verdict.status,
        providerTransactionId: verdict.providerTransactionId,
        raw: verdict.raw,
        verifiedAt: verdict.status === 'verified' ? verdict.at : null,
        updatedAt: verdict.at,
      })
      .where(and(eq(payments.id, paymentId), eq(payments.status, 'initiated')))
      .returning(PAYMENT_COLUMNS);
    return row;
  }

  /** Status and age of every attempt for the given references, newest first. */
  listForReferences(tx: DrizzleTransaction, referenceIds: readonly string[]) {
    if (referenceIds.length === 0) return Promise.resolve([]);
    return tx
      .select({
        referenceId: payments.referenceId,
        status: payments.status,
        createdAt: payments.createdAt,
      })
      .from(payments)
      .where(inArray(payments.referenceId, [...referenceIds]))
      .orderBy(desc(payments.createdAt), desc(payments.id));
  }
}
