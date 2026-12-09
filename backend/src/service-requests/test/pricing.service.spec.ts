import { jest as jestGlobal } from '@jest/globals';
const jest = jestGlobal as unknown as typeof globalThis.jest;
import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { AuditLogsService } from '../../audit-logs';
import type { AuthenticatedUser } from '../../common/types';
import type { PricingRepository } from '../pricing.repository';
import { PricingService } from '../pricing.service';

const STAFF = '00000000-0000-4000-8000-0000000000f1';
const TX = { tx: true };
const admin: AuthenticatedUser = {
  subjectId: STAFF,
  isPlatform: true,
  platformUserId: STAFF,
  platformRole: 'admin',
  permissions: [],
};

function setup() {
  const repository = {
    inSession: jest.fn(async (_s: unknown, work: (tx: unknown) => unknown) =>
      work(TX),
    ),
    list: jest.fn(),
    update: jest.fn(async () => ({ item: 'branch' })),
  };
  const audit = { insertPlatformEvent: jest.fn(async () => undefined) };
  const service = new PricingService(
    repository as unknown as PricingRepository,
    audit as unknown as AuditLogsService,
  );
  return { service, repository, audit };
}

describe('PricingService', () => {
  it('lists prices with a null updatedAt until staff edit them', async () => {
    const { service, repository } = setup();
    repository.list.mockResolvedValue([
      { item: 'branch', amountPaisa: 500000, currency: 'NPR', updatedAt: null },
      {
        item: 'terminal',
        amountPaisa: 150000,
        currency: 'NPR',
        updatedAt: new Date('2026-02-01T00:00:00Z'),
      },
    ]);
    await expect(service.list(admin)).resolves.toEqual({
      items: [
        {
          item: 'branch',
          amountPaisa: 500000,
          currency: 'NPR',
          updatedAt: null,
        },
        {
          item: 'terminal',
          amountPaisa: 150000,
          currency: 'NPR',
          updatedAt: '2026-02-01T00:00:00.000Z',
        },
      ],
    });
  });

  it('updates the given items in one transaction and audits old and new prices', async () => {
    const { service, repository, audit } = setup();
    repository.list
      .mockResolvedValueOnce([
        {
          item: 'branch',
          amountPaisa: 500000,
          currency: 'NPR',
          updatedAt: null,
        },
      ])
      .mockResolvedValueOnce([
        {
          item: 'branch',
          amountPaisa: 600000,
          currency: 'NPR',
          updatedAt: new Date('2026-02-01T00:00:00Z'),
        },
      ]);
    const result = await service.update(admin, {
      items: [{ item: 'branch', amountPaisa: 600000 }],
    });
    expect(repository.update).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        item: 'branch',
        amountPaisa: 600000,
        platformUserId: STAFF,
      }),
    );
    expect(audit.insertPlatformEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        action: 'pricing.updated',
        metadata: {
          before: [{ item: 'branch', amountPaisa: 500000 }],
          after: [{ item: 'branch', amountPaisa: 600000 }],
        },
      }),
    );
    expect(result.items[0]).toMatchObject({
      amountPaisa: 600000,
      updatedAt: '2026-02-01T00:00:00.000Z',
    });
  });

  it('fails as a whole when a price row is missing', async () => {
    const { service, repository, audit } = setup();
    repository.list.mockResolvedValue([]);
    repository.update.mockResolvedValue(undefined as never);
    await expect(
      service.update(admin, { items: [{ item: 'branch', amountPaisa: 1 }] }),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(audit.insertPlatformEvent).not.toHaveBeenCalled();
  });

  it('refuses a business token', async () => {
    const { service } = setup();
    await expect(
      service.list({ subjectId: 'u', isPlatform: false, permissions: [] }),
    ).rejects.toThrow(ForbiddenException);
  });
});
