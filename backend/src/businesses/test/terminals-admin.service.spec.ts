import { jest } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { TerminalsService } from '../terminals.service';

const BUSINESS = '00000000-0000-4000-8000-000000000001';
const BRANCH = '00000000-0000-4000-8000-000000000002';
const TERMINAL = '00000000-0000-4000-8000-000000000003';
const USER = '00000000-0000-4000-8000-000000000004';
const TX = { tx: true };
const user = { userId: USER, businessId: BUSINESS, isPlatform: false };

const row = (over: Record<string, unknown> = {}) => ({
  id: TERMINAL,
  branchId: BRANCH,
  name: 'Checkout 1',
  terminalCode: 'POS-SECRET0123456789',
  status: 'active',
  lastActiveAt: null,
  revokedAt: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  ...over,
});

function setup() {
  const repository = {
    inSession: jest.fn(
      async (_session: unknown, work: (tx: unknown) => Promise<unknown>) =>
        work(TX),
    ),
    listPage: jest.fn<(...a: unknown[]) => Promise<unknown[]>>(),
    findById: jest.fn<(...a: unknown[]) => Promise<unknown>>(),
    update: jest.fn<(...a: unknown[]) => Promise<unknown>>(),
    revoke: jest.fn<(...a: unknown[]) => Promise<string>>(),
  };
  const audit = { insertUserEvent: jest.fn() };
  const service = new TerminalsService(repository as never, audit as never);
  return { service, repository, audit };
}

describe('TerminalsService.listTerminals', () => {
  it('scopes the query to the business and hides the code once activated', async () => {
    const { service, repository } = setup();
    repository.listPage.mockResolvedValue([
      row(),
      row({ id: 'x', status: 'inactive' }),
    ]);
    const page = await service.listTerminals(BUSINESS, user, {
      limit: 20,
      status: undefined,
    });
    expect(repository.inSession).toHaveBeenCalledWith(
      { userId: USER, businessId: BUSINESS },
      expect.any(Function),
    );
    expect(page.items.map((item) => item.terminalCode)).toEqual([
      null,
      'POS-SECRET0123456789',
    ]);
    expect(page.nextCursor).toBeNull();
  });

  it('returns a cursor bound to the filters', async () => {
    const { service, repository } = setup();
    repository.listPage.mockResolvedValue([row(), row({ id: 'b' })]);
    const first = await service.listTerminals(BUSINESS, user, {
      limit: 1,
      branchId: BRANCH,
    });
    expect(first.items).toHaveLength(1);
    expect(first.nextCursor).toEqual(expect.any(String));
    await expect(
      service.listTerminals(BUSINESS, user, {
        limit: 1,
        cursor: first.nextCursor ?? '',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('refuses platform tokens', async () => {
    const { service } = setup();
    await expect(
      service.listTerminals(
        BUSINESS,
        { ...user, isPlatform: true },
        { limit: 20 },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('turns an unexpected database error into one 503', async () => {
    const { service, repository } = setup();
    repository.inSession.mockRejectedValue(new Error('connection lost'));
    await expect(
      service.listTerminals(BUSINESS, user, { limit: 20 }),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});

describe('TerminalsService.updateTerminal', () => {
  it('requires something to change', async () => {
    const { service, repository } = setup();
    await expect(
      service.updateTerminal(BUSINESS, TERMINAL, {}, user),
    ).rejects.toThrow(BadRequestException);
    expect(repository.inSession).not.toHaveBeenCalled();
  });

  it('renames, audits and does not expose the code', async () => {
    const { service, repository, audit } = setup();
    repository.findById.mockResolvedValue(row());
    repository.update.mockResolvedValue(row({ name: 'Front desk' }));
    const result = await service.updateTerminal(
      BUSINESS,
      TERMINAL,
      { name: 'Front desk' },
      user,
    );
    expect(repository.update).toHaveBeenCalledWith(TX, {
      businessId: BUSINESS,
      terminalId: TERMINAL,
      name: 'Front desk',
      status: undefined,
    });
    expect(result).toMatchObject({ name: 'Front desk', terminalCode: null });
    expect(audit.insertUserEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        eventType: 'TERMINAL_UPDATED',
        userId: USER,
        businessId: BUSINESS,
        metadata: { terminalId: TERMINAL, name: 'Front desk' },
      }),
    );
  });

  it('404s an unknown terminal', async () => {
    const { service, repository } = setup();
    repository.findById.mockResolvedValue(undefined);
    await expect(
      service.updateTerminal(BUSINESS, TERMINAL, { name: 'x' }, user),
    ).rejects.toThrow(NotFoundException);
  });

  it.each(['inactive', 'revoked'])('409s a %s terminal', async (status) => {
    const { service, repository, audit } = setup();
    repository.findById.mockResolvedValue(row({ status }));
    await expect(
      service.updateTerminal(
        BUSINESS,
        TERMINAL,
        { status: 'maintenance' },
        user,
      ),
    ).rejects.toThrow(ConflictException);
    expect(repository.update).not.toHaveBeenCalled();
    expect(audit.insertUserEvent).not.toHaveBeenCalled();
  });

  it('answers 403 when RLS refuses the write', async () => {
    const { service, repository } = setup();
    repository.findById.mockResolvedValue(row());
    repository.update.mockResolvedValue(undefined);
    await expect(
      service.updateTerminal(BUSINESS, TERMINAL, { name: 'x' }, user),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe('TerminalsService.revokeTerminal', () => {
  it('revokes through the SQL function and audits once', async () => {
    const { service, repository, audit } = setup();
    repository.findById
      .mockResolvedValueOnce(row())
      .mockResolvedValueOnce(row({ status: 'revoked', revokedAt: new Date() }));
    repository.revoke.mockResolvedValue('ok');
    const result = await service.revokeTerminal(BUSINESS, TERMINAL, user);
    expect(repository.revoke).toHaveBeenCalledWith(TX, BUSINESS, TERMINAL);
    expect(result.status).toBe('revoked');
    expect(audit.insertUserEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        eventType: 'TERMINAL_REVOKED',
        metadata: { terminalId: TERMINAL, branchId: BRANCH },
      }),
    );
  });

  it('is idempotent and silent for an already revoked terminal', async () => {
    const { service, repository, audit } = setup();
    const revoked = row({ status: 'revoked', revokedAt: new Date() });
    repository.findById.mockResolvedValue(revoked);
    repository.revoke.mockResolvedValue('ok');
    await expect(
      service.revokeTerminal(BUSINESS, TERMINAL, user),
    ).resolves.toMatchObject({ status: 'revoked' });
    expect(audit.insertUserEvent).not.toHaveBeenCalled();
  });

  it.each([
    ['not_found', NotFoundException],
    ['forbidden', ForbiddenException],
  ])('maps the %s outcome', async (outcome, error) => {
    const { service, repository, audit } = setup();
    repository.findById.mockResolvedValue(row());
    repository.revoke.mockResolvedValue(outcome);
    await expect(
      service.revokeTerminal(BUSINESS, TERMINAL, user),
    ).rejects.toThrow(error);
    expect(audit.insertUserEvent).not.toHaveBeenCalled();
  });

  it('404s an unknown terminal before calling the function', async () => {
    const { service, repository } = setup();
    repository.findById.mockResolvedValue(undefined);
    await expect(
      service.revokeTerminal(BUSINESS, TERMINAL, user),
    ).rejects.toThrow(NotFoundException);
    expect(repository.revoke).not.toHaveBeenCalled();
  });
});
