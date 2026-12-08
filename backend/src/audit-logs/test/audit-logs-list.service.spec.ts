import { jest } from '@jest/globals';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AuditLogsService } from '../audit-logs.service';

const BUSINESS = '00000000-0000-4000-8000-000000000001';
const USER = '00000000-0000-4000-8000-000000000002';
const user = { userId: USER, businessId: BUSINESS, isPlatform: false };

const log = (n: number) => ({
  id: `00000000-0000-4000-8000-00000000010${n}`,
  eventType: 'TERMINAL_ACTIVATED',
  createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, 10 - n)),
});

describe('AuditLogsService.listForBusiness', () => {
  const repository = {
    listForBusiness: jest.fn<(...a: unknown[]) => Promise<unknown[]>>(),
  };
  const service = new AuditLogsService(repository as never);

  beforeEach(() => jest.clearAllMocks());

  it('reads as the caller, scoped to the business, with parsed time bounds', async () => {
    repository.listForBusiness.mockResolvedValue([log(1)]);
    const page = await service.listForBusiness(BUSINESS, user, {
      limit: 20,
      eventType: 'TERMINAL_ACTIVATED',
      from: '2026-01-01T00:00:00Z',
      to: '2026-02-01T00:00:00Z',
    });
    expect(repository.listForBusiness).toHaveBeenCalledWith(
      { userId: USER, businessId: BUSINESS },
      expect.objectContaining({
        businessId: BUSINESS,
        eventType: 'TERMINAL_ACTIVATED',
        from: new Date('2026-01-01T00:00:00Z'),
        to: new Date('2026-02-01T00:00:00Z'),
        cursor: null,
        limit: 20,
      }),
    );
    expect(page).toEqual({ items: [log(1)], nextCursor: null });
  });

  it('pages with a cursor that only fits the same filters', async () => {
    repository.listForBusiness.mockResolvedValue([log(1), log(2)]);
    const first = await service.listForBusiness(BUSINESS, user, { limit: 1 });
    expect(first.nextCursor).toEqual(expect.any(String));

    repository.listForBusiness.mockResolvedValue([log(2)]);
    await service.listForBusiness(BUSINESS, user, {
      limit: 1,
      cursor: first.nextCursor ?? '',
    });
    expect(repository.listForBusiness).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({
        cursor: { createdAt: log(1).createdAt, id: log(1).id },
      }),
    );

    await expect(
      service.listForBusiness(BUSINESS, user, {
        limit: 1,
        eventType: 'OTHER',
        cursor: first.nextCursor ?? '',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects an inverted time range', async () => {
    await expect(
      service.listForBusiness(BUSINESS, user, {
        limit: 20,
        from: '2026-03-01T00:00:00Z',
        to: '2026-02-01T00:00:00Z',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(repository.listForBusiness).not.toHaveBeenCalled();
  });

  it('refuses platform tokens and tokens without a user', async () => {
    await expect(
      service.listForBusiness(
        BUSINESS,
        { ...user, isPlatform: true },
        { limit: 20 },
      ),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.listForBusiness(BUSINESS, {}, { limit: 20 }),
    ).rejects.toThrow(ForbiddenException);
  });
});
