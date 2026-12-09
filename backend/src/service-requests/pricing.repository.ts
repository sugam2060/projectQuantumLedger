import { Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { DatabaseService } from '../database/database.service';
import type { RequestSession } from '../database/database.types';
import { pricingItems } from '../database/schemas';
import type { PricingItem, ServiceRequestTransaction } from './types';

/** SQL for the price list. */
@Injectable()
export class PricingRepository {
  constructor(private readonly database: DatabaseService) {}

  inSession<T>(
    session: RequestSession,
    work: (tx: ServiceRequestTransaction) => Promise<T>,
  ): Promise<T> {
    return this.database.transactionWithSession(session, work);
  }

  list(tx: ServiceRequestTransaction) {
    return tx
      .select({
        item: pricingItems.item,
        amountPaisa: pricingItems.amountPaisa,
        currency: pricingItems.currency,
        updatedAt: pricingItems.updatedAt,
      })
      .from(pricingItems)
      .orderBy(asc(pricingItems.item));
  }

  async update(
    tx: ServiceRequestTransaction,
    input: {
      item: PricingItem;
      amountPaisa: number;
      platformUserId: string;
      at: Date;
    },
  ) {
    const [row] = await tx
      .update(pricingItems)
      .set({
        amountPaisa: input.amountPaisa,
        updatedBy: input.platformUserId,
        updatedAt: input.at,
      })
      .where(eq(pricingItems.item, input.item))
      .returning({ item: pricingItems.item });
    return row;
  }
}
