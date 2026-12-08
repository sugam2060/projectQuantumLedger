import { Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DatabaseService } from '../database/database.service';

/** SQL for the readiness probe. */
@Injectable()
export class HealthRepository {
  constructor(private readonly database: DatabaseService) {}

  /** Round-trips to Postgres as the runtime role; rejects when it is unreachable. */
  async ping(): Promise<void> {
    await this.database.transactionWithSession({}, async (tx) => {
      await tx.execute(sql`SELECT 1`);
    });
  }
}
