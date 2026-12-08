import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditLogsService, type AuditRequestContext } from '../audit-logs';
import { decodeKeysetCursor, pageOf } from '../common/utils/keyset-cursor.util';
import { BusinessRequestsRepository } from './business-requests.repository';
import type { ListBusinessRequestsQueryDto } from './dto/list-business-requests-query.dto';
import type { BusinessRequestDetail } from './types';

type DetailRow = NonNullable<
  Awaited<ReturnType<BusinessRequestsRepository['findById']>>
>;

/** Staff review of public business requests: list, read, reject. */
@Injectable()
export class BusinessRequestReviewService {
  constructor(
    private readonly repository: BusinessRequestsRepository,
    private readonly auditLogs: AuditLogsService,
  ) {}

  list(query: ListBusinessRequestsQueryDto, platformUserId: string) {
    const scope = { list: 'business-requests', status: query.status ?? null };
    const cursor = query.cursor
      ? decodeKeysetCursor(query.cursor, scope)
      : null;
    return this.repository.inPlatformTransaction(platformUserId, async (tx) => {
      const rows = await this.repository.listPage(tx, {
        status: query.status,
        cursor,
        limit: query.limit,
      });
      const page = pageOf(rows, query.limit, scope);
      return {
        items: page.items.map(({ address, ...item }) => ({
          ...item,
          address: toAddress(address),
        })),
        nextCursor: page.nextCursor,
      };
    });
  }

  async get(requestId: string, platformUserId: string) {
    return this.repository.inPlatformTransaction(platformUserId, async (tx) => {
      const row = await this.repository.findById(tx, requestId);
      if (!row) throw new NotFoundException('Business request was not found');
      return toDetail(row);
    });
  }

  /** Rejects a pending request. Approval is provisioning (platform-businesses). */
  async reject(
    requestId: string,
    notes: string,
    platformUserId: string,
    auditContext: AuditRequestContext = {},
  ) {
    return this.repository.inPlatformTransaction(platformUserId, async (tx) => {
      const locked = await this.repository.lockById(tx, requestId);
      if (!locked)
        throw new NotFoundException('Business request was not found');
      if (locked.status !== 'pending') {
        throw new ConflictException(
          'Business request has already been reviewed',
        );
      }
      await this.repository.markRejected(tx, {
        requestId,
        platformUserId,
        notes,
        at: new Date(),
      });
      await this.auditLogs.insertPlatformEvent(tx, {
        ...auditContext,
        platformUserId,
        provisioningRequestId: requestId,
        action: 'BUSINESS_REQUEST_REJECTED',
        responseStatus: 200,
      });
      const row = await this.repository.findById(tx, requestId);
      if (!row) throw new NotFoundException('Business request was not found');
      return toDetail(row);
    });
  }
}

/** The stored address with `addressLine2` always present (null when absent). */
function toAddress(address: DetailRow['address']) {
  return {
    country: address.country,
    city: address.city,
    postalCode: address.postalCode,
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2 ?? null,
  };
}

function toDetail(row: DetailRow): BusinessRequestDetail {
  const { documents, address, ...rest } = row;
  return {
    ...rest,
    address: toAddress(address),
    documents: {
      panCardFront: documents.panCard.frontImage.url,
      panCardBack: documents.panCard.backImage.url,
      businessRegistrationCertificate:
        documents.businessRegistrationCertificate.url,
    },
  };
}
