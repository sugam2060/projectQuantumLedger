import { jest as jestGlobal } from '@jest/globals';
const jest = jestGlobal as unknown as typeof globalThis.jest;
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { AuditLogsService } from '../../audit-logs';
import type { PaymentsService } from '../../payments';
import type { PricingRepository } from '../pricing.repository';
import type { ServiceRequestIdempotencyService } from '../service-request-idempotency.service';
import type { ServiceRequestsRepository } from '../service-requests.repository';
import { ServiceRequestsService } from '../service-requests.service';
import type { ServiceRequestRow } from '../utils/service-request-view.util';

const BUSINESS = '00000000-0000-4000-8000-0000000000b1';
const USER = '00000000-0000-4000-8000-0000000000a1';
const REQUEST = '00000000-0000-4000-8000-0000000000c1';
const PAYMENT = '00000000-0000-4000-8000-0000000000d1';
const BRANCH = '00000000-0000-4000-8000-0000000000e1';
const TX = { tx: true };
const user = { userId: USER, businessId: BUSINESS };

const row = (
  overrides: Partial<ServiceRequestRow> = {},
): ServiceRequestRow => ({
  id: REQUEST,
  businessId: BUSINESS,
  businessName: 'Acme',
  kind: 'terminal_create',
  status: 'awaiting_payment',
  payload: { branchId: BRANCH, terminalNames: ['T1', 'T2'] },
  amountPaisa: 300000,
  currency: 'NPR',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  reviewedAt: null,
  reviewNotes: null,
  paidAt: null,
  requestedById: USER,
  requestedByName: 'Una',
  ...overrides,
});

function setup(returnBaseUrl: string | null = 'https://app.fortis.test') {
  const repository = {
    inSession: jest.fn(async (_s: unknown, work: (tx: unknown) => unknown) =>
      work(TX),
    ),
    insert: jest.fn(),
    findView: jest.fn(),
    listPage: jest.fn(),
    markCancelled: jest.fn(),
    markPaid: jest.fn(),
    findBranch: jest.fn(),
    branchCodeExists: jest.fn(),
    findTerminal: jest.fn(),
  };
  const pricing = {
    inSession: jest.fn(async (_s: unknown, work: (tx: unknown) => unknown) =>
      work(TX),
    ),
    list: jest.fn(async () => [
      { item: 'branch', amountPaisa: 500000, currency: 'NPR', updatedAt: null },
      {
        item: 'terminal',
        amountPaisa: 150000,
        currency: 'NPR',
        updatedAt: null,
      },
    ]),
  };
  const payments = {
    initiate: jest.fn(),
    verify: jest.fn(),
    statusByReference: jest.fn(async () => new Map<string, string>()),
  };
  const idempotency = {
    begin: jest.fn(async () => ({
      kind: 'reserved' as const,
      redisKey: 'k',
      requestHash: 'h',
      reservation: 'r',
    })),
    complete: jest.fn(async () => undefined),
    release: jest.fn(async () => undefined),
  };
  const audit = {
    insertUserEvent: jest.fn(async () => undefined),
    logUserEvent: jest.fn(async () => undefined),
  };
  const service = new ServiceRequestsService(
    repository as unknown as ServiceRequestsRepository,
    pricing as unknown as PricingRepository,
    payments as unknown as PaymentsService,
    idempotency as unknown as ServiceRequestIdempotencyService,
    audit as unknown as AuditLogsService,
    {
      returnBaseUrl: returnBaseUrl ?? undefined,
      requestTimeoutMs: 1000,
      esewa: {
        merchantCode: undefined,
        secretKey: undefined,
        baseUrl: undefined,
        statusBaseUrl: undefined,
      },
      khalti: { secretKey: undefined, baseUrl: undefined },
      fonepay: {
        merchantCode: undefined,
        secretKey: undefined,
        baseUrl: undefined,
      },
    },
  );
  return { service, repository, pricing, payments, idempotency, audit };
}

describe('ServiceRequestsService.create', () => {
  it('snapshots the prices, computes the amount on the server and audits', async () => {
    const { service, repository, audit, idempotency } = setup();
    repository.branchCodeExists.mockResolvedValue(false);
    repository.insert.mockResolvedValue({ id: REQUEST });
    repository.findView.mockResolvedValue(
      row({ kind: 'branch_create', amountPaisa: 800000 }),
    );

    const view = await service.create(
      BUSINESS,
      {
        kind: 'branch_create',
        payload: {
          branch: { name: 'KTM', code: 'ktm-1', terminalNames: ['A', 'B'] },
        },
      },
      user,
      'key-1',
    );

    expect(repository.insert).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        businessId: BUSINESS,
        requestedBy: USER,
        kind: 'branch_create',
        status: 'awaiting_payment',
        branchCode: 'KTM-1',
        amountPaisa: 500000 + 2 * 150000,
        currency: 'NPR',
        priceSnapshot: { branch: 500000, terminal: 150000 },
        payload: {
          branch: { name: 'KTM', code: 'KTM-1', terminalNames: ['A', 'B'] },
        },
      }),
    );
    expect(audit.insertUserEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        eventType: 'SERVICE_REQUEST_CREATED',
        businessId: BUSINESS,
      }),
    );
    expect(view.amountPaisa).toBe(800000);
    expect(idempotency.complete).toHaveBeenCalledTimes(1);
    expect(idempotency.release).toHaveBeenCalledTimes(1);
  });

  it('replays the stored response for a repeated Idempotency-Key', async () => {
    const { service, repository, idempotency } = setup();
    const stored = { id: REQUEST };
    idempotency.begin.mockResolvedValue({
      kind: 'replay',
      response: stored,
    } as never);
    await expect(
      service.create(
        BUSINESS,
        {
          kind: 'branch_revoke',
          payload: { branchId: BRANCH, reason: 'branch is closing' },
        },
        user,
        'key-1',
      ),
    ).resolves.toBe(stored);
    expect(repository.insert).not.toHaveBeenCalled();
  });

  it('creates revocations free and ready for review (status paid)', async () => {
    const { service, repository } = setup();
    repository.findTerminal.mockResolvedValue({
      id: 'term',
      name: 'Till 1',
      branchId: BRANCH,
      status: 'active',
    });
    repository.insert.mockResolvedValue({ id: REQUEST });
    repository.findView.mockResolvedValue(
      row({ kind: 'terminal_revoke', status: 'paid', amountPaisa: 0 }),
    );
    const view = await service.create(
      BUSINESS,
      {
        kind: 'terminal_revoke',
        payload: { terminalId: 'term', reason: 'Terminal was stolen' },
      },
      user,
      'key-1',
    );
    expect(repository.insert).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        kind: 'terminal_revoke',
        status: 'paid',
        amountPaisa: 0,
        targetId: 'term',
        branchId: BRANCH,
        payload: expect.objectContaining({ terminalName: 'Till 1' }),
      }),
    );
    expect(view.paymentStatus).toBe('paid');
  });

  it.each([
    [
      'a branch code that already exists',
      'branch_create',
      () => ({ code: true }),
    ],
  ])('409s %s', async () => {
    const { service, repository } = setup();
    repository.branchCodeExists.mockResolvedValue(true);
    await expect(
      service.create(
        BUSINESS,
        {
          kind: 'branch_create',
          payload: { branch: { name: 'x', code: 'dup', terminalNames: ['t'] } },
        },
        user,
        'k',
      ),
    ).rejects.toThrow(ConflictException);
    expect(repository.insert).not.toHaveBeenCalled();
  });

  it('refuses terminals for a branch of another business or an inactive branch', async () => {
    const { service, repository } = setup();
    const input = {
      kind: 'terminal_create' as const,
      payload: { branchId: BRANCH, terminalNames: ['T'] },
    };
    repository.findBranch.mockResolvedValue(undefined);
    await expect(service.create(BUSINESS, input, user, 'k')).rejects.toThrow(
      NotFoundException,
    );
    repository.findBranch.mockResolvedValue({
      id: BRANCH,
      name: 'B',
      isActive: false,
    });
    await expect(service.create(BUSINESS, input, user, 'k')).rejects.toThrow(
      ConflictException,
    );
  });

  it('refuses to revoke an unknown or already revoked terminal, and an inactive branch', async () => {
    const { service, repository } = setup();
    const terminal = {
      kind: 'terminal_revoke' as const,
      payload: { terminalId: 'term', reason: 'Terminal was stolen' },
    };
    repository.findTerminal.mockResolvedValue(undefined);
    await expect(service.create(BUSINESS, terminal, user, 'k')).rejects.toThrow(
      NotFoundException,
    );
    repository.findTerminal.mockResolvedValue({
      id: 'term',
      name: 'T',
      branchId: BRANCH,
      status: 'revoked',
    });
    await expect(service.create(BUSINESS, terminal, user, 'k')).rejects.toThrow(
      ConflictException,
    );
    repository.findBranch.mockResolvedValue({
      id: BRANCH,
      name: 'B',
      isActive: false,
    });
    await expect(
      service.create(
        BUSINESS,
        {
          kind: 'branch_revoke',
          payload: { branchId: BRANCH, reason: 'branch is closing' },
        },
        user,
        'k',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('turns a duplicate open request (unique index) into a 409', async () => {
    const { service, repository } = setup();
    repository.findTerminal.mockResolvedValue({
      id: 'term',
      name: 'T',
      branchId: BRANCH,
      status: 'active',
    });
    repository.insert.mockRejectedValue(
      Object.assign(new Error('dup'), { code: '23505' }),
    );
    await expect(
      service.create(
        BUSINESS,
        {
          kind: 'terminal_revoke',
          payload: { terminalId: 'term', reason: 'Terminal was stolen' },
        },
        user,
        'k',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('never accepts a platform token', async () => {
    const { service } = setup();
    await expect(
      service.create(
        BUSINESS,
        {
          kind: 'branch_revoke',
          payload: { branchId: BRANCH, reason: 'branch is closing' },
        },
        { userId: USER, isPlatform: true },
        'k',
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe('ServiceRequestsService.cancel', () => {
  it('cancels a request that awaits payment and audits', async () => {
    const { service, repository, audit } = setup();
    repository.findView
      .mockResolvedValueOnce(row())
      .mockResolvedValueOnce(row({ status: 'cancelled' }));
    repository.markCancelled.mockResolvedValue({ id: REQUEST });
    const view = await service.cancel(BUSINESS, REQUEST, user);
    expect(view.status).toBe('cancelled');
    expect(audit.insertUserEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ eventType: 'SERVICE_REQUEST_CANCELLED' }),
    );
  });

  it('is idempotent for a cancelled request and 409s a paid one', async () => {
    const { service, repository, audit } = setup();
    repository.findView.mockResolvedValue(row({ status: 'cancelled' }));
    await expect(
      service.cancel(BUSINESS, REQUEST, user),
    ).resolves.toMatchObject({
      status: 'cancelled',
    });
    expect(repository.markCancelled).not.toHaveBeenCalled();
    expect(audit.insertUserEvent).not.toHaveBeenCalled();

    repository.findView.mockResolvedValue(
      row({ status: 'paid', paidAt: new Date() }),
    );
    await expect(service.cancel(BUSINESS, REQUEST, user)).rejects.toThrow(
      ConflictException,
    );
  });

  it('404s an unknown request and 409s a lost race', async () => {
    const { service, repository } = setup();
    repository.findView.mockResolvedValue(undefined);
    await expect(service.cancel(BUSINESS, REQUEST, user)).rejects.toThrow(
      NotFoundException,
    );
    repository.findView.mockResolvedValue(row());
    repository.markCancelled.mockResolvedValue(undefined);
    await expect(service.cancel(BUSINESS, REQUEST, user)).rejects.toThrow(
      ConflictException,
    );
  });
});

describe('ServiceRequestsService.initiatePayment', () => {
  it('starts a payment for the amount stored on the request and builds the return URL', async () => {
    const { service, repository, payments, audit } = setup();
    repository.findView.mockResolvedValue(row());
    payments.initiate.mockImplementation((async (
      _s: unknown,
      input: { returnUrl: (id: string) => string },
    ) => ({
      paymentId: PAYMENT,
      provider: 'khalti',
      method: 'GET',
      url: input.returnUrl(PAYMENT),
      fields: null,
    })) as never);

    const result = await service.initiatePayment(
      BUSINESS,
      REQUEST,
      'khalti',
      user,
      'key',
    );

    expect(payments.initiate).toHaveBeenCalledWith(
      user,
      expect.objectContaining({
        referenceId: REQUEST,
        amountPaisa: 300000,
        currency: 'NPR',
        provider: 'khalti',
      }),
    );
    expect(result.url).toBe(
      `https://app.fortis.test/payments/khalti/return?requestId=${REQUEST}&paymentId=${PAYMENT}`,
    );
    expect(audit.logUserEvent).toHaveBeenCalledWith(
      user,
      expect.objectContaining({ eventType: 'PAYMENT_INITIATED' }),
    );
  });

  it('refuses requests that are not awaiting payment, free ones and finished payments', async () => {
    const { service, repository, payments } = setup();
    repository.findView.mockResolvedValue(
      row({ status: 'paid', paidAt: new Date() }),
    );
    await expect(
      service.initiatePayment(BUSINESS, REQUEST, 'esewa', user, 'k'),
    ).rejects.toThrow(ConflictException);
    repository.findView.mockResolvedValue(
      row({ kind: 'terminal_revoke', status: 'paid', amountPaisa: 0 }),
    );
    await expect(
      service.initiatePayment(BUSINESS, REQUEST, 'esewa', user, 'k'),
    ).rejects.toThrow(ConflictException);
    repository.findView.mockResolvedValue(row());
    payments.statusByReference.mockResolvedValue(
      new Map([[REQUEST, 'verified']]),
    );
    await expect(
      service.initiatePayment(BUSINESS, REQUEST, 'esewa', user, 'k'),
    ).rejects.toThrow(ConflictException);
    expect(payments.initiate).not.toHaveBeenCalled();
  });

  it('answers 503 when no return URL is configured and 404 for an unknown request', async () => {
    const unconfigured = setup(null);
    await expect(
      unconfigured.service.initiatePayment(
        BUSINESS,
        REQUEST,
        'esewa',
        user,
        'k',
      ),
    ).rejects.toThrow(ServiceUnavailableException);
    const { service, repository } = setup();
    repository.findView.mockResolvedValue(undefined);
    await expect(
      service.initiatePayment(BUSINESS, REQUEST, 'esewa', user, 'k'),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('ServiceRequestsService.verifyPayment', () => {
  const verification = (overrides: Record<string, unknown> = {}) => ({
    paymentId: PAYMENT,
    referenceId: REQUEST,
    provider: 'khalti',
    amountPaisa: 300000,
    currency: 'NPR',
    status: 'verified',
    verifiedAt: new Date('2026-01-01T09:00:00Z'),
    ...overrides,
  });

  it('marks the request paid only from a verified payment with the stored amount', async () => {
    const { service, repository, payments, audit } = setup();
    repository.findView
      .mockResolvedValueOnce(row()) // before verifying
      .mockResolvedValueOnce(row()) // inside the transaction
      .mockResolvedValueOnce(
        row({ status: 'paid', paidAt: new Date('2026-01-01T09:00:00Z') }),
      );
    payments.verify.mockResolvedValue(verification());
    repository.markPaid.mockResolvedValue({ id: REQUEST });

    const result = await service.verifyPayment(
      BUSINESS,
      REQUEST,
      PAYMENT,
      { pidx: 'x' },
      user,
    );

    expect(payments.verify).toHaveBeenCalledWith(
      user,
      PAYMENT,
      { pidx: 'x' },
      REQUEST,
    );
    expect(repository.markPaid).toHaveBeenCalledWith(
      TX,
      REQUEST,
      new Date('2026-01-01T09:00:00Z'),
    );
    expect(audit.insertUserEvent).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({ eventType: 'PAYMENT_VERIFIED' }),
    );
    expect(result.payment).toEqual({ id: PAYMENT, status: 'verified' });
    expect(result.request).toMatchObject({
      status: 'paid',
      paymentStatus: 'paid',
    });
  });

  it('does not mark the request paid when the verified amount differs from the request', async () => {
    const { service, repository, payments } = setup();
    repository.findView.mockResolvedValue(row());
    payments.verify.mockResolvedValue(verification({ amountPaisa: 1000 }));
    await expect(
      service.verifyPayment(BUSINESS, REQUEST, PAYMENT, {}, user),
    ).rejects.toThrow(ConflictException);
    expect(repository.markPaid).not.toHaveBeenCalled();
  });

  it.each(['initiated', 'failed'])(
    'leaves the request unpaid while the payment is %s',
    async (status) => {
      const { service, repository, payments } = setup();
      repository.findView.mockResolvedValue(row());
      payments.verify.mockResolvedValue(
        verification({ status, verifiedAt: null }),
      );
      const result = await service.verifyPayment(
        BUSINESS,
        REQUEST,
        PAYMENT,
        {},
        user,
      );
      expect(repository.markPaid).not.toHaveBeenCalled();
      expect(result.request.status).toBe('awaiting_payment');
      expect(result.request.paymentStatus).toBe(status);
    },
  );

  it('repeats safely: a request that is already paid is not touched again', async () => {
    const { service, repository, payments, audit } = setup();
    const paid = row({ status: 'paid', paidAt: new Date() });
    repository.findView.mockResolvedValue(paid);
    payments.verify.mockResolvedValue(verification());
    const result = await service.verifyPayment(
      BUSINESS,
      REQUEST,
      PAYMENT,
      {},
      user,
    );
    expect(repository.markPaid).not.toHaveBeenCalled();
    expect(audit.insertUserEvent).not.toHaveBeenCalled();
    expect(result.request.status).toBe('paid');
  });

  it('404s an unknown request before asking the provider', async () => {
    const { service, repository, payments } = setup();
    repository.findView.mockResolvedValue(undefined);
    await expect(
      service.verifyPayment(BUSINESS, REQUEST, PAYMENT, {}, user),
    ).rejects.toThrow(NotFoundException);
    expect(payments.verify).not.toHaveBeenCalled();
  });
});

describe('ServiceRequestsService reads', () => {
  it('lists with one batched payment lookup and a keyset cursor', async () => {
    const { service, repository, payments } = setup();
    const rows = [
      row({ id: 'a', createdAt: new Date('2026-01-03') }),
      row({ id: 'b', createdAt: new Date('2026-01-02') }),
      row({
        id: 'c',
        createdAt: new Date('2026-01-01'),
        amountPaisa: 0,
        status: 'paid',
        kind: 'branch_revoke',
      }),
    ];
    repository.listPage.mockResolvedValue(rows);
    payments.statusByReference.mockResolvedValue(new Map([['a', 'initiated']]));
    const page = await service.list(BUSINESS, user, { limit: 2 } as never);
    expect(page.items.map((item) => item.id)).toEqual(['a', 'b']);
    expect(page.items[0]?.paymentStatus).toBe('initiated');
    expect(page.nextCursor).toEqual(expect.any(String));
    expect(payments.statusByReference).toHaveBeenCalledTimes(1);
    expect(payments.statusByReference).toHaveBeenCalledWith(user, ['a', 'b']);
  });

  it('returns the price list of the business', async () => {
    const { service } = setup();
    await expect(service.getPricing(BUSINESS, user)).resolves.toEqual({
      items: [
        { item: 'branch', amountPaisa: 500000, currency: 'NPR' },
        { item: 'terminal', amountPaisa: 150000, currency: 'NPR' },
      ],
    });
  });

  it('404s an unknown request', async () => {
    const { service, repository } = setup();
    repository.findView.mockResolvedValue(undefined);
    await expect(service.get(BUSINESS, REQUEST, user)).rejects.toThrow(
      NotFoundException,
    );
  });
});
