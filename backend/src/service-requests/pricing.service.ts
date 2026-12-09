import {
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AuditLogsService, type AuditRequestContext } from '../audit-logs';
import type { AuthenticatedUser } from '../common/types';
import { requirePlatformUserId } from '../platform/utils/platform-user-id.util';
import type { UpdatePricingDto } from './dto/pricing.dto';
import { PricingRepository } from './pricing.repository';

/** The price list as platform staff see and edit it. */
@Injectable()
export class PricingService {
  private readonly logger = new Logger(PricingService.name);

  constructor(
    private readonly repository: PricingRepository,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async list(user: AuthenticatedUser | undefined) {
    const platformUserId = requirePlatformUserId(user);
    return this.guarded(async () => ({
      items: await this.readItems(platformUserId),
    }));
  }

  /** Sets the given prices (all in one transaction) and audits old and new values. */
  async update(
    user: AuthenticatedUser | undefined,
    dto: UpdatePricingDto,
    auditContext: AuditRequestContext = {},
  ) {
    const platformUserId = requirePlatformUserId(user);
    return this.guarded(async () => {
      const items = await this.repository.inSession(
        { isPlatform: true, platformUserId },
        async (tx) => {
          const before = await this.repository.list(tx);
          const at = new Date();
          for (const entry of dto.items) {
            const updated = await this.repository.update(tx, {
              item: entry.item,
              amountPaisa: entry.amountPaisa,
              platformUserId,
              at,
            });
            if (!updated)
              throw new Error(`Price item ${entry.item} is missing`);
          }
          const after = await this.repository.list(tx);
          await this.auditLogs.insertPlatformEvent(tx, {
            ...auditContext,
            platformUserId,
            action: 'pricing.updated',
            responseStatus: 200,
            metadata: {
              before: before.map(({ item, amountPaisa }) => ({
                item,
                amountPaisa,
              })),
              after: after.map(({ item, amountPaisa }) => ({
                item,
                amountPaisa,
              })),
            },
          });
          return after;
        },
      );
      return { items: items.map(toItem) };
    });
  }

  private async readItems(platformUserId: string) {
    const rows = await this.repository.inSession(
      { isPlatform: true, platformUserId },
      (tx) => this.repository.list(tx),
    );
    return rows.map(toItem);
  }

  private async guarded<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(
        'Pricing operation failed',
        error instanceof Error ? error.stack : undefined,
      );
      throw new ServiceUnavailableException(
        'Pricing is temporarily unavailable',
      );
    }
  }
}

function toItem(row: {
  item: string;
  amountPaisa: number;
  currency: string;
  updatedAt: Date | null;
}) {
  return {
    item: row.item,
    amountPaisa: row.amountPaisa,
    currency: 'NPR' as const,
    updatedAt: row.updatedAt?.toISOString() ?? null,
  };
}
