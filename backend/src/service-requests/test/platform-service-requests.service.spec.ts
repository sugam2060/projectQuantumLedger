import { jest as jestGlobal } from '@jest/globals';
const jest = jestGlobal as unknown as typeof globalThis.jest;
import {
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import type { AuditLogsService } from '../../audit-logs';
import { PermissionService } from '../../authorization';
import type { AuthenticatedUser } from '../../common/types';
import type { PaymentsService } from '../../payments';
import type { PlatformBusinessesService } from '../../platform/platform-businesses.service';
import { PlatformServiceRequestsService } from '../platform-service-requests.service';
import type { ServiceRequestsRepository } from '../service-requests.repository';
import type { ServiceRequestRow } from '../utils/service-request-view.util';

const STAFF = '00000000-0000-4000-8000-0000000000f1';
const REQUEST = '00000000-0000-4000-8000-0000000000c1';
const BUSINESS = '00000000-0000-4000-8000-0000000000b1';
const BRANCH = '00000000-0000-4000-8000-0000000000e1';
const TX = { tx: true };

const staff = (platformRole: string): AuthenticatedUser => ({
  subjectId: STAFF,
  isPlatform: true,
  platformUserId: STAFF,
  platformRole,
  permissions: [],
});

const row = (
  overrides: Partial<ServiceRequestRow> = {},
): ServiceRequestRow => ({
  id: REQUEST,
  businessId: BUSINESS,
  businessName: 'Acme',
  kind: 'branch_create',
  status: 'paid',
  payload: {
    branch: {
      name: 'KTM',
      code: 'KTM',
      address: 'Main',
      terminalNames: ['A', 'B'],
    },
  },
  amountPaisa: 800000,
  currency: 'NPR',
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  reviewedAt: null,
  reviewNotes: null,
  paidAt: new Date('2026-01-01T01:00:00Z'),
  requestedById: 'u',
  requestedByName: 'Una',
  ...overrides,
});

function setup() {
  const repository = {
    inPlatformTransaction: jest.fn(
      async (_id: string, work: (tx: unknown) => unknown) => work(TX),
    ),
    lockView: jest.fn(),
    findView: jest.fn(),
    listPage: jest.fn(),
    markFulfilled: jest.fn(async () => ({ id: REQUEST })),
    markRejected: jest.fn(async () => ({ id: REQUEST })),
    platformRevokeTerminal: jest.fn(async () => 'ok'),
    platformRevokeBranch: jest.fn(async () => 'ok'),
  };
  const payments = {
    statusByReference: jest.fn(async () => new Map<string, string>()),
  };
  const audit = { insertPlatformEvent: jest.fn(async () => undefined) };
  const platformBusinesses = {
    createBranchInTransaction: jest.fn(async () => ({
      branch: { id: BRANCH, name: 'KTM' },
      terminals: [{ id: 't1' }, { id: 't2' }],
      mailJobs: [{ id: 'mail-1' }],
    })),
    addTerminalsInTransaction: jest.fn(async () => ({
      terminals: [{ id: 't3' }],
    })),
    dispatchMail: jest.fn(async () => undefined),
  };
  const permissions = new PermissionService({} as never);
  const service = new PlatformServiceRequestsService(
    repository as unknown as ServiceRequestsRepository,
    payments as unknown as PaymentsService,
    audit as unknown as AuditLogsService,
    platformBusinesses as unknown as PlatformBusinessesService,
    permissions,
  );
  return { service, repository, payments, audit, platformBusinesses };
}

const codeOf = (error: unknown): number =>
  error instanceof HttpException ? error.getStatus() : -1;

describe('PlatformServiceRequestsService.provision', () => {
  it('creates the branch of a paid request once, marks it provisioned and mails the owners after commit', async () => {
    const { service, repository, platformBusinesses, audit } = setup();
    repository.lockView.mockResolvedValue(row());
    repository.findView.mockResolvedValue(row({ status: 'provisioned' }));

    const view = await service.provision(staff('manager'), REQUEST, {
      method: 'POST',
    });

    expect(platformBusinesses.createBranchInTransaction).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        businessId: BUSINESS,
        name: 'KTM',
        code: 'KTM',
        address: 'Main',
        contactNumber: null,
        terminalNames: ['A', 'B'],
        platformUserId: STAFF,
      }),
    );
    expect(repository.markFulfilled).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        requestId: REQUEST,
        status: 'provisioned',
        branchId: BRANCH,
        result: { branchId: BRANCH, terminalIds: ['t1', 't2'] },
      }),
    );
    expect(audit.insertPlatformEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        action: 'service_request.provisioned',
        businessId: BUSINESS,
      }),
    );
    expect(platformBusinesses.dispatchMail).toHaveBeenCalledWith(
      [{ id: 'mail-1' }],
      'service_request.provisioned',
    );
    expect(view.status).toBe('provisioned');
  });

  it('adds the terminals of a paid terminal request', async () => {
    const { service, repository, platformBusinesses } = setup();
    repository.lockView.mockResolvedValue(
      row({
        kind: 'terminal_create',
        payload: { branchId: BRANCH, terminalNames: ['C'] },
      }),
    );
    repository.findView.mockResolvedValue(
      row({ kind: 'terminal_create', status: 'provisioned' }),
    );
    await service.provision(staff('manager'), REQUEST);
    expect(platformBusinesses.addTerminalsInTransaction).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ branchId: BRANCH, terminalNames: ['C'] }),
    );
    expect(platformBusinesses.createBranchInTransaction).not.toHaveBeenCalled();
    expect(platformBusinesses.dispatchMail).toHaveBeenCalledWith(
      [],
      'service_request.provisioned',
    );
  });

  it('refuses an unpaid request with 402 and creates nothing', async () => {
    const { service, repository, platformBusinesses } = setup();
    repository.lockView.mockResolvedValue(
      row({ status: 'awaiting_payment', paidAt: null }),
    );
    const error = await service
      .provision(staff('manager'), REQUEST)
      .catch((e) => e);
    expect(codeOf(error)).toBe(402);
    expect(platformBusinesses.createBranchInTransaction).not.toHaveBeenCalled();
    expect(repository.markFulfilled).not.toHaveBeenCalled();
  });

  it.each(['rejected', 'cancelled', 'completed'])(
    '409s a %s request',
    async (status) => {
      const { service, repository } = setup();
      repository.lockView.mockResolvedValue(row({ status }));
      await expect(
        service.provision(staff('manager'), REQUEST),
      ).rejects.toThrow(ConflictException);
    },
  );

  it('replays a provisioned request without creating anything again', async () => {
    const { service, repository, platformBusinesses } = setup();
    repository.lockView.mockResolvedValue(row({ status: 'provisioned' }));
    const view = await service.provision(staff('manager'), REQUEST);
    expect(view.status).toBe('provisioned');
    expect(platformBusinesses.createBranchInTransaction).not.toHaveBeenCalled();
    expect(repository.markFulfilled).not.toHaveBeenCalled();
    expect(platformBusinesses.dispatchMail).toHaveBeenCalledWith(
      [],
      expect.any(String),
    );
  });

  it('needs the permission of the kind on top of the review permission', async () => {
    const { service, repository, platformBusinesses } = setup();
    repository.lockView.mockResolvedValue(row());
    // support has no branch:create (and could not reach the route anyway)
    await expect(service.provision(staff('support'), REQUEST)).rejects.toThrow(
      ForbiddenException,
    );
    expect(platformBusinesses.createBranchInTransaction).not.toHaveBeenCalled();
  });

  it('does not provision revocation requests and 404s an unknown request', async () => {
    const { service, repository } = setup();
    repository.lockView.mockResolvedValue(
      row({ kind: 'terminal_revoke', amountPaisa: 0 }),
    );
    await expect(service.provision(staff('admin'), REQUEST)).rejects.toThrow(
      ConflictException,
    );
    repository.lockView.mockResolvedValue(undefined);
    await expect(service.provision(staff('admin'), REQUEST)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('maps a duplicate branch code to 409 and sends no mail', async () => {
    const { service, repository, platformBusinesses } = setup();
    repository.lockView.mockResolvedValue(row());
    platformBusinesses.createBranchInTransaction.mockRejectedValue(
      Object.assign(new Error('duplicate'), { code: '23505' }),
    );
    await expect(service.provision(staff('manager'), REQUEST)).rejects.toThrow(
      ConflictException,
    );
    expect(platformBusinesses.dispatchMail).not.toHaveBeenCalled();
  });

  it('refuses a business token', async () => {
    const { service } = setup();
    await expect(
      service.provision(
        { subjectId: 'u', isPlatform: false, permissions: [] },
        REQUEST,
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe('PlatformServiceRequestsService.approveRevoke', () => {
  const revoke = (overrides: Partial<ServiceRequestRow> = {}) =>
    row({
      kind: 'terminal_revoke',
      amountPaisa: 0,
      paidAt: null,
      payload: { terminalId: 'term-1', reason: 'Stolen at the shop' },
      ...overrides,
    });

  it('revokes the terminal, completes the request and audits', async () => {
    const { service, repository, audit } = setup();
    repository.lockView.mockResolvedValue(revoke());
    repository.findView.mockResolvedValue(revoke({ status: 'completed' }));
    const view = await service.approveRevoke(staff('manager'), REQUEST);
    expect(repository.platformRevokeTerminal).toHaveBeenCalledWith(
      TX,
      BUSINESS,
      'term-1',
    );
    expect(repository.markFulfilled).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        status: 'completed',
        result: { terminalId: 'term-1' },
      }),
    );
    expect(audit.insertPlatformEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ action: 'terminal.revoked' }),
    );
    expect(audit.insertPlatformEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ action: 'service_request.revoke_approved' }),
    );
    expect(view.status).toBe('completed');
  });

  it('deactivates the branch for a branch revocation', async () => {
    const { service, repository } = setup();
    repository.lockView.mockResolvedValue(
      revoke({
        kind: 'branch_revoke',
        payload: { branchId: BRANCH, reason: 'Branch is closing' },
      }),
    );
    repository.findView.mockResolvedValue(
      revoke({ kind: 'branch_revoke', status: 'completed' }),
    );
    await service.approveRevoke(staff('manager'), REQUEST);
    expect(repository.platformRevokeBranch).toHaveBeenCalledWith(
      TX,
      BUSINESS,
      BRANCH,
    );
    expect(repository.platformRevokeTerminal).not.toHaveBeenCalled();
  });

  it('replays a completed request and refuses other states and kinds', async () => {
    const { service, repository } = setup();
    repository.lockView.mockResolvedValue(revoke({ status: 'completed' }));
    await expect(
      service.approveRevoke(staff('manager'), REQUEST),
    ).resolves.toMatchObject({
      status: 'completed',
    });
    expect(repository.platformRevokeTerminal).not.toHaveBeenCalled();

    repository.lockView.mockResolvedValue(revoke({ status: 'rejected' }));
    await expect(
      service.approveRevoke(staff('manager'), REQUEST),
    ).rejects.toThrow(ConflictException);
    repository.lockView.mockResolvedValue(row());
    await expect(
      service.approveRevoke(staff('manager'), REQUEST),
    ).rejects.toThrow(ConflictException);
  });

  it('409s when the target no longer exists', async () => {
    const { service, repository } = setup();
    repository.lockView.mockResolvedValue(revoke());
    repository.platformRevokeTerminal.mockResolvedValue('not_found');
    await expect(
      service.approveRevoke(staff('manager'), REQUEST),
    ).rejects.toThrow(ConflictException);
    expect(repository.markFulfilled).not.toHaveBeenCalled();
  });
});

describe('PlatformServiceRequestsService.reject', () => {
  it('rejects a paid request and records that a refund is needed', async () => {
    const { service, repository, audit } = setup();
    repository.lockView.mockResolvedValue(row());
    repository.findView.mockResolvedValue(
      row({ status: 'rejected', reviewNotes: 'Duplicate' }),
    );
    const view = await service.reject(staff('manager'), REQUEST, 'Duplicate');
    expect(repository.markRejected).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        requestId: REQUEST,
        platformUserId: STAFF,
        notes: 'Duplicate',
      }),
    );
    expect(audit.insertPlatformEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        action: 'service_request.rejected',
        metadata: expect.objectContaining({ refundRequired: true }),
      }),
    );
    expect(view.status).toBe('rejected');
  });

  it('does not require a refund for an unpaid request', async () => {
    const { service, repository, audit } = setup();
    repository.lockView.mockResolvedValue(
      row({ status: 'awaiting_payment', paidAt: null }),
    );
    repository.findView.mockResolvedValue(
      row({ status: 'rejected', paidAt: null }),
    );
    await service.reject(staff('manager'), REQUEST, 'Not needed');
    expect(audit.insertPlatformEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        metadata: expect.objectContaining({ refundRequired: false }),
      }),
    );
  });

  it('is idempotent and refuses finished requests', async () => {
    const { service, repository } = setup();
    repository.lockView.mockResolvedValue(row({ status: 'rejected' }));
    await expect(
      service.reject(staff('manager'), REQUEST, 'again'),
    ).resolves.toMatchObject({
      status: 'rejected',
    });
    expect(repository.markRejected).not.toHaveBeenCalled();
    for (const status of ['provisioned', 'completed', 'cancelled']) {
      repository.lockView.mockResolvedValue(row({ status }));
      await expect(
        service.reject(staff('manager'), REQUEST, 'nope'),
      ).rejects.toThrow(ConflictException);
    }
  });
});

describe('PlatformServiceRequestsService reads', () => {
  it('lists with the paid filter and payment statuses from the payments module', async () => {
    const { service, repository, payments } = setup();
    repository.listPage.mockResolvedValue([
      row({ id: 'u1', status: 'awaiting_payment', paidAt: null }),
    ]);
    payments.statusByReference.mockResolvedValue(new Map([['u1', 'failed']]));
    const page = await service.list(staff('support'), {
      limit: 20,
      paid: false,
    } as never);
    expect(repository.listPage).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ paid: false, limit: 20 }),
    );
    expect(page.items[0]?.paymentStatus).toBe('failed');
    expect(page.nextCursor).toBeNull();
    expect(payments.statusByReference).toHaveBeenCalledWith(
      { isPlatform: true, platformUserId: STAFF },
      ['u1'],
    );
  });

  it('404s an unknown request', async () => {
    const { service, repository } = setup();
    repository.findView.mockResolvedValue(undefined);
    await expect(service.get(staff('support'), REQUEST)).rejects.toThrow(
      NotFoundException,
    );
  });
});
