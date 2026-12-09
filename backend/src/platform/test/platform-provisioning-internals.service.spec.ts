import { jest as jestGlobal } from '@jest/globals';
const jest = jestGlobal as unknown as typeof globalThis.jest;
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { AuditLogsService } from '../../audit-logs';
import type { EmailProducer } from '../../jobs/email';
import type { RedisService } from '../../redis/redis.service';
import type { PlatformBusinessesRepository } from '../platform-businesses.repository';
import { PlatformBusinessesService } from '../platform-businesses.service';

const BUSINESS = '00000000-0000-4000-8000-000000000001';
const BRANCH = '00000000-0000-4000-8000-000000000002';
const STAFF = '00000000-0000-4000-8000-000000000003';
const TX = { tx: true };

function setup() {
  const repository = {
    findBusinessSummary: jest.fn(async () => ({
      id: BUSINESS,
      displayName: 'Acme',
    })),
    insertBranch: jest.fn(async () => ({ id: BRANCH, name: 'Kathmandu' })),
    insertTerminals: jest.fn(
      async (
        _tx: unknown,
        values: Array<{ name: string; terminalCode: string }>,
      ) =>
        values.map((value, index) => ({
          id: `terminal-${index}`,
          name: value.name,
          terminalCode: value.terminalCode,
          status: 'inactive',
          branchId: BRANCH,
        })),
    ),
    listActiveOwnerEmails: jest.fn(async () => [{ email: 'owner@acme.test' }]),
    findBranch: jest.fn(async () => ({ id: BRANCH, isActive: true })),
  };
  const audit = { insertPlatformEvent: jest.fn(async () => undefined) };
  const emailProducer = { send: jest.fn(async () => undefined) };
  const service = new PlatformBusinessesService(
    repository as unknown as PlatformBusinessesRepository,
    {} as RedisService,
    audit as unknown as AuditLogsService,
    emailProducer as unknown as EmailProducer,
  );
  return { service, repository, audit, emailProducer };
}

describe('PlatformBusinessesService.createBranchInTransaction', () => {
  const input = {
    businessId: BUSINESS,
    name: ' Kathmandu ',
    code: ' ktm ',
    address: 'Main St',
    contactNumber: null,
    terminalNames: [' Till 1 ', 'Till 2'],
    platformUserId: STAFF,
  };

  it('creates the branch and inactive terminals in the given transaction and returns the owner mails', async () => {
    const { service, repository, audit, emailProducer } = setup();
    const result = await service.createBranchInTransaction(TX as never, input);

    expect(repository.insertBranch).toHaveBeenCalledWith(TX, {
      businessId: BUSINESS,
      name: 'Kathmandu',
      code: 'KTM',
      address: 'Main St',
      contactNumber: null,
    });
    const terminals = repository.insertTerminals.mock.calls[0]?.[1] ?? [];
    expect(terminals.map((terminal) => terminal.name)).toEqual([
      'Till 1',
      'Till 2',
    ]);
    expect(
      terminals.every((terminal) =>
        /^POS-[0-9A-F]{16}$/.test(terminal.terminalCode),
      ),
    ).toBe(true);
    expect(result.branch).toEqual({ id: BRANCH, name: 'Kathmandu' });
    expect(result.terminals).toHaveLength(2);
    expect(result.mailJobs).toEqual([
      expect.objectContaining({
        to: 'owner@acme.test',
        template: 'branch-created',
        context: expect.objectContaining({
          branchCode: 'KTM',
          businessName: 'Acme',
        }),
      }),
    ]);
    expect(audit.insertPlatformEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        action: 'branch.created',
        businessId: BUSINESS,
      }),
    );
    // Mail goes out only when the caller dispatches it after commit.
    expect(emailProducer.send).not.toHaveBeenCalled();
  });

  it('fails when the business has no active owner to notify', async () => {
    const { service, repository } = setup();
    repository.listActiveOwnerEmails.mockResolvedValue([]);
    await expect(
      service.createBranchInTransaction(TX as never, input),
    ).rejects.toThrow(ConflictException);
  });

  it('404s an unknown business', async () => {
    const { service, repository } = setup();
    repository.findBusinessSummary.mockResolvedValue(undefined as never);
    await expect(
      service.createBranchInTransaction(TX as never, input),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('PlatformBusinessesService.addTerminalsInTransaction', () => {
  const input = {
    businessId: BUSINESS,
    branchId: BRANCH,
    terminalNames: ['Till 3'],
    platformUserId: STAFF,
  };

  it('adds inactive terminals to an active branch and audits', async () => {
    const { service, repository, audit } = setup();
    const result = await service.addTerminalsInTransaction(TX as never, input);
    expect(result.terminals).toHaveLength(1);
    expect(repository.insertTerminals).toHaveBeenCalledWith(TX, [
      expect.objectContaining({
        businessId: BUSINESS,
        branchId: BRANCH,
        name: 'Till 3',
        status: 'inactive',
      }),
    ]);
    expect(audit.insertPlatformEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ action: 'terminals.created' }),
    );
  });

  it('refuses an unknown or inactive branch', async () => {
    const { service, repository } = setup();
    repository.findBranch.mockResolvedValue(undefined as never);
    await expect(
      service.addTerminalsInTransaction(TX as never, input),
    ).rejects.toThrow(NotFoundException);
    repository.findBranch.mockResolvedValue({ id: BRANCH, isActive: false });
    await expect(
      service.addTerminalsInTransaction(TX as never, input),
    ).rejects.toThrow(ConflictException);
    expect(repository.insertTerminals).not.toHaveBeenCalled();
  });
});

describe('PlatformBusinessesService.dispatchMail', () => {
  it('sends every job and survives a queue failure', async () => {
    const { service, emailProducer } = setup();
    emailProducer.send.mockRejectedValueOnce(new Error('redis down'));
    await expect(
      service.dispatchMail([{ id: '1' }, { id: '2' }] as never, 'test'),
    ).resolves.toBeUndefined();
    expect(emailProducer.send).toHaveBeenCalledTimes(2);
  });
});
