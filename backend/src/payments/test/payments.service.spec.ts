import { jest as jestGlobal } from '@jest/globals';
const jest = jestGlobal as unknown as typeof globalThis.jest;
import {
  BadGatewayException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PaymentsService } from '../payments.service';
import type { PaymentsRepository } from '../payments.repository';
import {
  PaymentProviderError,
  type PaymentProvider,
  type ProviderVerifyResult,
} from '../types';

const SESSION = { userId: 'u', businessId: 'b' };
const PAYMENT_ID = '5f1c2d3e-0000-4000-8000-000000000001';
const REFERENCE = '5f1c2d3e-0000-4000-8000-0000000000aa';
const TX = { tx: true };

const stored = (overrides: Record<string, unknown> = {}) => ({
  id: PAYMENT_ID,
  referenceId: REFERENCE,
  provider: 'khalti',
  amountPaisa: 150000,
  currency: 'NPR',
  status: 'initiated',
  providerRef: 'pidx-1',
  verifiedAt: null,
  createdAt: new Date(),
  ...overrides,
});

function setup() {
  const repository = {
    inSession: jest.fn(async (_s: unknown, work: (tx: unknown) => unknown) =>
      work(TX),
    ),
    insert: jest.fn(async (_tx: unknown, values: unknown) => values),
    findById: jest.fn(),
    lockById: jest.fn(),
    settle: jest.fn(),
    listForReferences: jest.fn(),
  };
  const khalti = {
    name: 'khalti',
    initiate: jest.fn(),
    verify: jest.fn(),
  };
  const service = new PaymentsService(
    repository as unknown as PaymentsRepository,
    [khalti as unknown as PaymentProvider],
  );
  return { service, repository, khalti };
}

const verdict = (
  outcome: ProviderVerifyResult['outcome'],
): ProviderVerifyResult => ({
  outcome,
  providerTransactionId: outcome === 'verified' ? 'txn-1' : null,
  raw: { status: outcome },
});

describe('PaymentsService.initiate', () => {
  const input = {
    referenceId: REFERENCE,
    amountPaisa: 150000,
    currency: 'NPR' as const,
    provider: 'khalti' as const,
    description: 'Fortis POS',
    returnUrl: (id: string) => `https://app.test/return?paymentId=${id}`,
  };

  it('asks the provider first and stores the attempt with its reference', async () => {
    const { service, repository, khalti } = setup();
    khalti.initiate.mockResolvedValue({
      providerRef: 'pidx-1',
      redirect: {
        method: 'GET',
        url: 'https://pay.test/?pidx=pidx-1',
        fields: null,
      },
    });
    const result = await service.initiate(SESSION, input);

    const call = khalti.initiate.mock.calls[0]?.[0] as {
      paymentId: string;
      returnUrl: string;
    };
    expect(call.returnUrl).toBe(
      `https://app.test/return?paymentId=${call.paymentId}`,
    );
    expect(repository.insert).toHaveBeenCalledWith(
      TX,
      expect.objectContaining({
        id: call.paymentId,
        referenceId: REFERENCE,
        provider: 'khalti',
        amountPaisa: 150000,
        status: 'initiated',
        providerRef: 'pidx-1',
      }),
    );
    expect(result).toEqual({
      paymentId: call.paymentId,
      provider: 'khalti',
      method: 'GET',
      url: 'https://pay.test/?pidx=pidx-1',
      fields: null,
    });
  });

  it('stores nothing when the provider is not configured (503)', async () => {
    const { service, repository, khalti } = setup();
    khalti.initiate.mockRejectedValue(
      new PaymentProviderError('Khalti is not configured', 'not_configured'),
    );
    await expect(service.initiate(SESSION, input)).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(repository.insert).not.toHaveBeenCalled();
  });

  it('answers 502 when the provider cannot be reached', async () => {
    const { service, khalti } = setup();
    khalti.initiate.mockRejectedValue(
      new PaymentProviderError('unreachable', 'unavailable'),
    );
    await expect(service.initiate(SESSION, input)).rejects.toThrow(
      BadGatewayException,
    );
  });

  it('answers 404 for a provider that is not registered', async () => {
    const { service } = setup();
    await expect(
      service.initiate(SESSION, { ...input, provider: 'esewa' }),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('PaymentsService.verify', () => {
  it('404s a payment that belongs to another reference', async () => {
    const { service, repository, khalti } = setup();
    repository.findById.mockResolvedValue(stored());
    await expect(
      service.verify(SESSION, PAYMENT_ID, {}, 'another-reference'),
    ).rejects.toThrow(NotFoundException);
    expect(khalti.verify).not.toHaveBeenCalled();
  });

  it('404s a payment the session cannot see (row-level security)', async () => {
    const { service, repository } = setup();
    repository.findById.mockResolvedValue(undefined);
    await expect(
      service.verify(SESSION, PAYMENT_ID, {}, REFERENCE),
    ).rejects.toThrow(NotFoundException);
  });

  it('settles a verified payment once, with the stored amount, outside any provider call', async () => {
    const { service, repository, khalti } = setup();
    const verifiedAt = new Date();
    repository.findById.mockResolvedValue(stored());
    khalti.verify.mockResolvedValue(verdict('verified'));
    repository.lockById.mockResolvedValue(stored());
    repository.settle.mockResolvedValue(
      stored({ status: 'verified', verifiedAt }),
    );

    const result = await service.verify(
      SESSION,
      PAYMENT_ID,
      { pidx: 'x' },
      REFERENCE,
    );

    expect(khalti.verify).toHaveBeenCalledWith({
      providerRef: 'pidx-1',
      amountPaisa: 150000,
      params: { pidx: 'x' },
    });
    expect(repository.settle).toHaveBeenCalledWith(
      TX,
      PAYMENT_ID,
      expect.objectContaining({
        status: 'verified',
        providerTransactionId: 'txn-1',
      }),
    );
    expect(result).toMatchObject({
      paymentId: PAYMENT_ID,
      referenceId: REFERENCE,
      amountPaisa: 150000,
      status: 'verified',
      verifiedAt,
    });
  });

  it('returns a decided payment without asking the provider again (idempotent)', async () => {
    const { service, repository, khalti } = setup();
    repository.findById.mockResolvedValue(
      stored({ status: 'verified', verifiedAt: new Date() }),
    );
    const result = await service.verify(SESSION, PAYMENT_ID, {}, REFERENCE);
    expect(result.status).toBe('verified');
    expect(khalti.verify).not.toHaveBeenCalled();
    expect(repository.settle).not.toHaveBeenCalled();
  });

  it('leaves the payment waiting when the provider cannot confirm yet', async () => {
    const { service, repository, khalti } = setup();
    repository.findById.mockResolvedValue(stored());
    khalti.verify.mockResolvedValue(verdict('pending'));
    const result = await service.verify(SESSION, PAYMENT_ID, {}, REFERENCE);
    expect(result.status).toBe('initiated');
    expect(repository.lockById).not.toHaveBeenCalled();
    expect(repository.settle).not.toHaveBeenCalled();
  });

  it('records a failure the provider reports', async () => {
    const { service, repository, khalti } = setup();
    repository.findById.mockResolvedValue(stored());
    khalti.verify.mockResolvedValue(verdict('failed'));
    repository.lockById.mockResolvedValue(stored());
    repository.settle.mockResolvedValue(stored({ status: 'failed' }));
    const result = await service.verify(SESSION, PAYMENT_ID, {}, REFERENCE);
    expect(result.status).toBe('failed');
  });

  it('keeps the first verdict when two verifications race (the second finds it decided)', async () => {
    const { service, repository, khalti } = setup();
    repository.findById.mockResolvedValue(stored());
    khalti.verify.mockResolvedValue(verdict('verified'));
    repository.lockById.mockResolvedValue(
      stored({ status: 'verified', verifiedAt: new Date() }),
    );
    const result = await service.verify(SESSION, PAYMENT_ID, {}, REFERENCE);
    expect(result.status).toBe('verified');
    expect(repository.settle).not.toHaveBeenCalled();
  });

  it('409s when the provider transaction already settled another payment', async () => {
    const { service, repository, khalti } = setup();
    repository.findById.mockResolvedValue(stored());
    khalti.verify.mockResolvedValue(verdict('verified'));
    repository.lockById.mockResolvedValue(stored());
    repository.settle.mockRejectedValue(
      Object.assign(new Error('duplicate key'), { code: '23505' }),
    );
    await expect(
      service.verify(SESSION, PAYMENT_ID, {}, REFERENCE),
    ).rejects.toThrow(ConflictException);
  });

  it('turns provider outages into 502 and leaves the payment untouched', async () => {
    const { service, repository, khalti } = setup();
    repository.findById.mockResolvedValue(stored());
    khalti.verify.mockRejectedValue(
      new PaymentProviderError('timeout', 'unavailable'),
    );
    await expect(
      service.verify(SESSION, PAYMENT_ID, {}, REFERENCE),
    ).rejects.toThrow(BadGatewayException);
    expect(repository.settle).not.toHaveBeenCalled();
  });
});

describe('PaymentsService.statusByReference', () => {
  it('reports unpaid, the latest attempt, or verified when any attempt was verified', async () => {
    const { service, repository } = setup();
    repository.listForReferences.mockResolvedValue([
      // newest first
      { referenceId: 'a', status: 'initiated', createdAt: new Date(3) },
      { referenceId: 'a', status: 'failed', createdAt: new Date(2) },
      { referenceId: 'b', status: 'initiated', createdAt: new Date(5) },
      { referenceId: 'b', status: 'verified', createdAt: new Date(4) },
      { referenceId: 'c', status: 'failed', createdAt: new Date(1) },
    ]);
    const result = await service.statusByReference(SESSION, [
      'a',
      'b',
      'c',
      'd',
    ]);
    expect(Object.fromEntries(result)).toEqual({
      a: 'initiated',
      b: 'verified',
      c: 'failed',
      d: 'unpaid',
    });
  });

  it('does not query for an empty list', async () => {
    const { service, repository } = setup();
    repository.listForReferences.mockResolvedValue([]);
    expect((await service.statusByReference(SESSION, [])).size).toBe(0);
  });
});
