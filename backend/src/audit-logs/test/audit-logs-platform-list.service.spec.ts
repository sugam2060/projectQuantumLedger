import { jest as jestGlobal } from '@jest/globals';
const jest = jestGlobal as unknown as typeof globalThis.jest;
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { AuditLogsRepository } from '../audit-logs.repository';
import { AuditLogsService } from '../audit-logs.service';

describe('AuditLogsService.listForPlatformBusiness', () => {
  const repository = { listForPlatformBusiness: jest.fn() };
  const service = new AuditLogsService(
    repository as unknown as AuditLogsRepository,
  );
  const businessId = '00000000-0000-4000-8000-000000000001';
  const row = (n: number) => ({
    id: `00000000-0000-4000-8000-00000000010${n}`,
    source: 'platform' as const,
    action: 'branch.created',
    actor: 'Staff',
    endpointPath: null,
    httpMethod: null,
    responseStatus: 201,
    terminalId: null,
    branchId: null,
    createdAt: new Date(`2026-01-0${n}T00:00:00.000Z`),
    metadata: {},
  });

  beforeEach(() => jest.clearAllMocks());

  it('serialises dates and returns a cursor bound to the filters', async () => {
    repository.listForPlatformBusiness.mockResolvedValue([row(3), row(2)]);
    const page = await service.listForPlatformBusiness('u', businessId, {
      limit: 1,
      action: 'branch.created',
    });
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.createdAt).toBe('2026-01-03T00:00:00.000Z');
    expect(page.nextCursor).toEqual(expect.any(String));

    repository.listForPlatformBusiness.mockResolvedValue([]);
    await expect(
      service.listForPlatformBusiness('u', businessId, {
        limit: 1,
        action: 'other',
        cursor: page.nextCursor!,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns a null cursor on the last page', async () => {
    repository.listForPlatformBusiness.mockResolvedValue([row(1)]);
    const page = await service.listForPlatformBusiness('u', businessId, {
      limit: 5,
    });
    expect(page.nextCursor).toBeNull();
  });

  it('404s for an unknown business and 400s for an inverted range', async () => {
    repository.listForPlatformBusiness.mockResolvedValue(null);
    await expect(
      service.listForPlatformBusiness('u', businessId, { limit: 5 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.listForPlatformBusiness('u', businessId, {
        limit: 5,
        from: '2026-02-01T00:00:00Z',
        to: '2026-01-01T00:00:00Z',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
