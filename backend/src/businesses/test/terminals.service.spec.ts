import { jest } from '@jest/globals';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { hashOpaqueToken } from '../../common/utils/opaque-token.util';
import { AuditLogsService } from '../../audit-logs';
import { DatabaseService } from '../../database/database.service';
import { TerminalsRepository } from '../terminals.repository';
import { TerminalsService } from '../terminals.service';

const mockFn = () => jest.fn<(...args: any[]) => any>();

describe('TerminalsService.activateTerminal', () => {
  const database = { transactionWithSession: mockFn() };
  const auditLogs = { insertUserEvent: mockFn() };
  const service = new TerminalsService(
    new TerminalsRepository(database as unknown as DatabaseService),
    auditLogs as unknown as AuditLogsService,
  );
  const businessId = '00000000-0000-4000-8000-000000000001';
  const branchId = '00000000-0000-4000-8000-000000000002';
  const session = {
    businessId,
    branchId,
    userId: '00000000-0000-4000-8000-000000000003',
    isOwner: true,
    isPlatform: false,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('activates the matching terminal and audits without storing its code', async () => {
    const updated = {
      id: 'terminal-id',
      name: 'Front Counter',
      terminalCode: 'POS-A1B2C3D4E5F60718',
      status: 'active',
    };
    const set = mockFn();
    const tx = {
      execute: mockFn().mockResolvedValue(undefined),
      select: mockFn().mockImplementation(() => ({
        from: mockFn().mockImplementation(() => ({
          where: mockFn().mockImplementation(() => ({
            limit: jest
              .fn<(...args: any[]) => any>()
              .mockResolvedValue([{ ...updated, status: 'inactive' }]),
          })),
        })),
      })),
      update: mockFn().mockImplementation(() => ({
        set: set.mockImplementation(() => ({
          where: mockFn().mockImplementation(() => ({
            returning: mockFn().mockResolvedValue([updated]),
          })),
        })),
      })),
    };
    database.transactionWithSession.mockImplementation(
      async (_session: unknown, callback: (transaction: unknown) => unknown) =>
        callback(tx),
    );
    auditLogs.insertUserEvent.mockResolvedValue(undefined);

    await expect(
      service.activateTerminal(
        businessId,
        branchId,
        updated.terminalCode,
        session,
      ),
    ).resolves.toEqual({
      ...updated,
      deviceKey: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    });
    const stored = set.mock.calls[0]?.[0] as {
      deviceKeyHash: string;
      activatedAt: Date;
    };
    expect(stored.activatedAt).toBeInstanceOf(Date);
    expect(stored.deviceKeyHash).toMatch(/^[0-9a-f]{64}$/);
    expect(tx.execute).toHaveBeenCalledTimes(1);
    expect(auditLogs.insertUserEvent).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        eventType: 'TERMINAL_ACTIVATED',
        metadata: { terminalId: 'terminal-id', branchId },
      }),
    );
    expect(
      JSON.stringify(auditLogs.insertUserEvent.mock.calls[0]),
    ).not.toContain(updated.terminalCode);
  });

  it('never audits the device key and stores only its hash', async () => {
    const set = mockFn();
    const tx = activationTx('inactive', set);
    database.transactionWithSession.mockImplementation(
      async (_s: unknown, cb: (t: unknown) => unknown) => cb(tx),
    );
    auditLogs.insertUserEvent.mockResolvedValue(undefined);
    const out = (await service.activateTerminal(
      businessId,
      branchId,
      'POS-X',
      session,
    )) as { deviceKey: string };
    const stored = set.mock.calls[0]?.[0] as { deviceKeyHash: string };
    expect(stored.deviceKeyHash).toBe(hashOpaqueToken(out.deviceKey));
    expect(JSON.stringify(auditLogs.insertUserEvent.mock.calls)).not.toContain(
      out.deviceKey,
    );
  });

  it.each(['active', 'maintenance'])(
    'answers 409 for a terminal that is already %s, without binding anything',
    async (status) => {
      const set = mockFn();
      const tx = activationTx(status, set);
      database.transactionWithSession.mockImplementation(
        async (_s: unknown, cb: (t: unknown) => unknown) => cb(tx),
      );
      await expect(
        service.activateTerminal(businessId, branchId, 'POS-X', session),
      ).rejects.toThrow(
        new ConflictException(
          'Terminal is already activated on another device',
        ),
      );
      expect(set).not.toHaveBeenCalled();
      expect(auditLogs.insertUserEvent).not.toHaveBeenCalled();
    },
  );

  it('keeps a revoked terminal final (409)', async () => {
    const tx = activationTx('revoked', mockFn());
    database.transactionWithSession.mockImplementation(
      async (_s: unknown, cb: (t: unknown) => unknown) => cb(tx),
    );
    await expect(
      service.activateTerminal(businessId, branchId, 'POS-X', session),
    ).rejects.toThrow(ConflictException);
  });

  it('answers 409 when another request activated the code first', async () => {
    const tx = activationTx('inactive', mockFn(), []);
    database.transactionWithSession.mockImplementation(
      async (_s: unknown, cb: (t: unknown) => unknown) => cb(tx),
    );
    await expect(
      service.activateTerminal(businessId, branchId, 'POS-X', session),
    ).rejects.toThrow(
      new ConflictException('Terminal is already activated on another device'),
    );
  });

  function activationTx(
    status: string,
    set: ReturnType<typeof mockFn>,
    returned: unknown[] = [{ id: 'terminal-id', status: 'active' }],
  ) {
    return {
      execute: mockFn().mockResolvedValue(undefined),
      select: mockFn().mockImplementation(() => ({
        from: () => ({
          where: () => ({
            limit: () => Promise.resolve([{ id: 'terminal-id', status }]),
          }),
        }),
      })),
      update: mockFn().mockImplementation(() => ({
        set: set.mockImplementation(() => ({
          where: () => ({ returning: () => Promise.resolve(returned) }),
        })),
      })),
    };
  }
});

describe('TerminalsService.resetActivation', () => {
  const database = { transactionWithSession: mockFn() };
  const auditLogs = { insertUserEvent: mockFn() };
  const repository = new TerminalsRepository(
    database as unknown as DatabaseService,
  );
  const service = new TerminalsService(
    repository,
    auditLogs as unknown as AuditLogsService,
  );
  const businessId = '00000000-0000-4000-8000-000000000001';
  const terminalId = '00000000-0000-4000-8000-000000000009';
  const user = {
    businessId,
    userId: '00000000-0000-4000-8000-000000000003',
    isOwner: true,
    isPlatform: false,
  };
  const row = (status: string) => ({
    id: terminalId,
    branchId: '00000000-0000-4000-8000-000000000002',
    name: 'T',
    terminalCode: 'POS-1',
    status,
  });

  function wire(before: string | null, outcome: string, after = 'inactive') {
    const tx = {};
    database.transactionWithSession.mockImplementation(
      async (_s: unknown, cb: (t: unknown) => unknown) => cb(tx),
    );
    const findById = jest.spyOn(repository, 'findById');
    findById.mockResolvedValueOnce(
      before ? (row(before) as never) : (undefined as never),
    );
    findById.mockResolvedValueOnce(row(after) as never);
    jest.spyOn(repository, 'resetActivation').mockResolvedValue(outcome);
  }

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    auditLogs.insertUserEvent.mockResolvedValue(undefined);
  });

  it('resets an active terminal, audits it and shows the activation code again', async () => {
    wire('active', 'ok');
    const out = await service.resetActivation(businessId, terminalId, user);
    expect(out).toMatchObject({ status: 'inactive', terminalCode: 'POS-1' });
    expect(JSON.stringify(out)).not.toContain('deviceKey');
    expect(auditLogs.insertUserEvent).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ eventType: 'TERMINAL_ACTIVATION_RESET' }),
    );
  });

  it('is a quiet no-op for an inactive terminal', async () => {
    wire('inactive', 'ok');
    await service.resetActivation(businessId, terminalId, user);
    expect(auditLogs.insertUserEvent).not.toHaveBeenCalled();
  });

  it.each([
    [null, 'not_found', NotFoundException],
    ['active', 'not_found', NotFoundException],
    ['active', 'forbidden', ForbiddenException],
    ['revoked', 'conflict', ConflictException],
  ])('maps %s / %s to the right error', async (before, outcome, error) => {
    wire(before, outcome);
    await expect(
      service.resetActivation(businessId, terminalId, user),
    ).rejects.toThrow(error);
    expect(auditLogs.insertUserEvent).not.toHaveBeenCalled();
  });
});
