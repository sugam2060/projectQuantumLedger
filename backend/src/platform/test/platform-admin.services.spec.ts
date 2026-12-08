import { jest } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { BusinessRequestReviewService } from '../business-request-review.service';
import { PlatformInvitationsService } from '../platform-invitations.service';
import { PlatformStaffService } from '../platform-staff.service';

const ACTOR = '00000000-0000-4000-8000-000000000001';
const TARGET = '00000000-0000-4000-8000-000000000002';
const TX = { tx: true };

/** Repository stub whose inPlatformTransaction runs the callback with TX. */
function transactional<T extends Record<string, unknown>>(methods: T) {
  return {
    inPlatformTransaction: jest.fn(
      async (_id: string, work: (tx: unknown) => Promise<unknown>) => work(TX),
    ),
    ...methods,
  };
}

const requestRow = {
  id: TARGET,
  legalName: 'Legal',
  displayName: 'Display',
  primaryContactName: 'N',
  primaryContactEmail: 'n@example.com',
  primaryContactPhone: '+977',
  address: { country: 'NP', city: 'KTM', postalCode: '1', addressLine1: 'a' },
  status: 'pending',
  reviewedAt: null,
  reviewNotes: null,
  provisionedBusinessId: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  reviewedBy: null,
  documents: {
    panCard: {
      frontImage: { fileId: 'f1', url: 'https://files/front' },
      backImage: { fileId: 'f2', url: 'https://files/back' },
    },
    businessRegistrationCertificate: {
      fileId: 'f3',
      url: 'https://files/cert',
    },
  },
};

describe('BusinessRequestReviewService', () => {
  const repository = transactional({
    listPage: jest.fn<(...a: unknown[]) => Promise<unknown[]>>(),
    findById: jest.fn<(...a: unknown[]) => Promise<unknown>>(),
    lockById: jest.fn<(...a: unknown[]) => Promise<unknown>>(),
    markRejected: jest.fn<(...a: unknown[]) => Promise<void>>(),
  });
  const audit = { insertPlatformEvent: jest.fn() };
  const service = new BusinessRequestReviewService(
    repository as never,
    audit as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('lists a page and returns a cursor when more rows exist', async () => {
    repository.listPage.mockResolvedValue([
      requestRow,
      { ...requestRow, id: ACTOR },
    ]);
    const page = await service.list({ limit: 1, status: 'pending' }, ACTOR);
    expect(repository.listPage).toHaveBeenCalledWith(TX, {
      status: 'pending',
      cursor: null,
      limit: 1,
    });
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toEqual(expect.any(String));
  });

  it('rejects a cursor made for another status filter', async () => {
    repository.listPage.mockResolvedValue([
      requestRow,
      { ...requestRow, id: ACTOR },
    ]);
    const { nextCursor } = await service.list(
      { limit: 1, status: 'pending' },
      ACTOR,
    );
    expect(() =>
      service.list(
        { limit: 1, status: 'approved', cursor: nextCursor ?? '' },
        ACTOR,
      ),
    ).toThrow(BadRequestException);
  });

  it('maps documents to plain URLs in the detail', async () => {
    repository.findById.mockResolvedValue(requestRow);
    const detail = await service.get(TARGET, ACTOR);
    expect(detail.documents).toEqual({
      panCardFront: 'https://files/front',
      panCardBack: 'https://files/back',
      businessRegistrationCertificate: 'https://files/cert',
    });
    expect(detail.address.addressLine2).toBeNull();
    expect(JSON.stringify(detail)).not.toContain('fileId');
  });

  it('404s an unknown request', async () => {
    repository.findById.mockResolvedValue(undefined);
    await expect(service.get(TARGET, ACTOR)).rejects.toThrow(NotFoundException);
  });

  it('rejects a pending request and audits it', async () => {
    repository.lockById.mockResolvedValue({ id: TARGET, status: 'pending' });
    repository.findById.mockResolvedValue({
      ...requestRow,
      status: 'rejected',
    });
    const result = await service.reject(TARGET, 'Documents unreadable', ACTOR, {
      method: 'POST',
    });
    expect(repository.markRejected).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        requestId: TARGET,
        platformUserId: ACTOR,
        notes: 'Documents unreadable',
      }),
    );
    expect(audit.insertPlatformEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        action: 'BUSINESS_REQUEST_REJECTED',
        provisioningRequestId: TARGET,
        platformUserId: ACTOR,
      }),
    );
    expect(result.status).toBe('rejected');
  });

  it.each(['approved', 'rejected'])(
    '409s a request that is already %s',
    async (status) => {
      repository.lockById.mockResolvedValue({ id: TARGET, status });
      await expect(service.reject(TARGET, 'x', ACTOR)).rejects.toThrow(
        ConflictException,
      );
      expect(repository.markRejected).not.toHaveBeenCalled();
      expect(audit.insertPlatformEvent).not.toHaveBeenCalled();
    },
  );

  it('404s rejecting an unknown request', async () => {
    repository.lockById.mockResolvedValue(undefined);
    await expect(service.reject(TARGET, 'x', ACTOR)).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe('PlatformStaffService', () => {
  const repository = transactional({
    listPage: jest.fn<(...a: unknown[]) => Promise<unknown[]>>(),
    update: jest.fn<(...a: unknown[]) => Promise<string>>(),
    findById: jest.fn<(...a: unknown[]) => Promise<unknown>>(),
  });
  const audit = { insertPlatformEvent: jest.fn() };
  const service = new PlatformStaffService(repository as never, audit as never);
  const staff = {
    id: TARGET,
    email: 's@fortis.test',
    name: 'S',
    role: 'support',
    status: 'active',
    isBootstrap: false,
    createdAt: new Date(),
  };

  beforeEach(() => jest.clearAllMocks());

  it('passes the filters to the repository', async () => {
    repository.listPage.mockResolvedValue([staff]);
    const page = await service.list(
      { limit: 20, role: 'support', status: 'active' },
      ACTOR,
    );
    expect(repository.listPage).toHaveBeenCalledWith(TX, {
      role: 'support',
      status: 'active',
      cursor: null,
      limit: 20,
    });
    expect(page).toEqual({ items: [staff], nextCursor: null });
  });

  it('refuses an empty change before touching the database', async () => {
    await expect(service.update(TARGET, {}, ACTOR)).rejects.toThrow(
      BadRequestException,
    );
    expect(repository.inPlatformTransaction).not.toHaveBeenCalled();
  });

  it('updates, audits what changed and returns the fresh row', async () => {
    repository.update.mockResolvedValue('ok');
    repository.findById.mockResolvedValue({ ...staff, status: 'disabled' });
    await expect(
      service.update(TARGET, { status: 'disabled' }, ACTOR),
    ).resolves.toMatchObject({ status: 'disabled' });
    expect(repository.update).toHaveBeenCalledWith(TX, {
      platformUserId: TARGET,
      role: undefined,
      status: 'disabled',
    });
    expect(audit.insertPlatformEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        action: 'PLATFORM_USER_UPDATED',
        metadata: { targetPlatformUserId: TARGET, status: 'disabled' },
      }),
    );
  });

  it.each([
    ['not_found', NotFoundException],
    ['forbidden', ForbiddenException],
    ['invalid', BadRequestException],
  ])('maps the %s outcome and writes no audit row', async (outcome, error) => {
    repository.update.mockResolvedValue(outcome);
    await expect(
      service.update(TARGET, { role: 'manager' }, ACTOR),
    ).rejects.toThrow(error);
    expect(audit.insertPlatformEvent).not.toHaveBeenCalled();
  });

  it('uses the same generic body for every forbidden change', async () => {
    repository.update.mockResolvedValue('forbidden');
    await expect(
      service.update(TARGET, { role: 'admin' }, ACTOR),
    ).rejects.toThrow('You do not have permission for this action');
  });
});

describe('PlatformInvitationsService', () => {
  const repository = transactional({
    listPage: jest.fn<(...a: unknown[]) => Promise<unknown[]>>(),
    revoke: jest.fn<(...a: unknown[]) => Promise<boolean>>(),
  });
  const audit = { insertPlatformEvent: jest.fn() };
  const service = new PlatformInvitationsService(
    repository as never,
    audit as never,
  );
  const future = new Date(Date.now() + 86_400_000);
  const past = new Date(Date.now() - 86_400_000);
  const row = (over: Record<string, unknown>) => ({
    id: TARGET,
    email: 'i@fortis.test',
    inviteeName: 'I',
    role: 'support',
    expiresAt: future,
    consumedAt: null,
    revokedAt: null,
    createdAt: new Date(),
    invitedByPlatformUserId: ACTOR,
    ...over,
  });

  beforeEach(() => jest.clearAllMocks());

  it('derives the status of each invitation and hides internal timestamps', async () => {
    repository.listPage.mockResolvedValue([
      row({}),
      row({ expiresAt: past }),
      row({ consumedAt: new Date() }),
      row({ revokedAt: new Date() }),
    ]);
    const { items } = await service.list({ limit: 20 }, ACTOR);
    expect(items.map((item) => item.status)).toEqual([
      'open',
      'expired',
      'accepted',
      'revoked',
    ]);
    expect(items[0]).not.toHaveProperty('consumedAt');
    expect(items[0]).not.toHaveProperty('tokenHash');
  });

  it('revokes an open invitation and audits it', async () => {
    repository.revoke.mockResolvedValue(true);
    await expect(service.revoke(TARGET, ACTOR)).resolves.toEqual({
      message: 'Invitation revoked',
    });
    expect(audit.insertPlatformEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        action: 'PLATFORM_INVITATION_REVOKED',
        metadata: { invitationId: TARGET },
      }),
    );
  });

  it('404s an invitation that is not open, without auditing', async () => {
    repository.revoke.mockResolvedValue(false);
    await expect(service.revoke(TARGET, ACTOR)).rejects.toThrow(
      NotFoundException,
    );
    expect(audit.insertPlatformEvent).not.toHaveBeenCalled();
  });
});
