import { jest as jestGlobal } from '@jest/globals';
const jest = jestGlobal as unknown as typeof globalThis.jest;
import { KhaltiProvider } from '../providers/khalti.provider';
import { jsonResponse, makePaymentConfig } from './payment-config.helper';

const PAYMENT_ID = '5f1c2d3e-0000-4000-8000-000000000001';
const PIDX = 'bZQLD9wRVWo4CdESSfuSsB';

describe('KhaltiProvider', () => {
  let fetchMock: jest.SpiedFunction<typeof fetch>;
  const provider = new KhaltiProvider(makePaymentConfig());

  beforeEach(() => {
    fetchMock = jest.spyOn(globalThis, 'fetch');
  });
  afterEach(() => jest.restoreAllMocks());

  describe('initiate', () => {
    it('posts the order with the secret key and returns the hosted payment page', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({
          pidx: PIDX,
          payment_url: `https://test-pay.khalti.com/?pidx=${PIDX}`,
          expires_in: 1800,
        }),
      );
      const result = await provider.initiate({
        paymentId: PAYMENT_ID,
        amountPaisa: 150000,
        referenceId: 'ref',
        description: 'Fortis POS: Additional terminals',
        returnUrl: 'https://app.fortis.test/payments/khalti/return?requestId=r',
      });
      expect(result).toEqual({
        providerRef: PIDX,
        redirect: {
          method: 'GET',
          url: `https://test-pay.khalti.com/?pidx=${PIDX}`,
          fields: null,
        },
      });
      const [url, init] = fetchMock.mock.calls[0] ?? [];
      expect(url).toBe('https://khalti.test/api/v2/epayment/initiate/');
      expect((init?.headers as Record<string, string>).Authorization).toBe(
        'Key khalti-test-secret',
      );
      expect(JSON.parse(String(init?.body))).toEqual({
        return_url:
          'https://app.fortis.test/payments/khalti/return?requestId=r',
        website_url: 'https://app.fortis.test',
        amount: 150000,
        purchase_order_id: PAYMENT_ID,
        purchase_order_name: 'Fortis POS: Additional terminals',
      });
    });

    it('fails when Khalti refuses the request or answers without a payment url', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ amount: ['Amount should be greater than Rs. 10'] }, 400),
      );
      await expect(
        provider.initiate({
          paymentId: PAYMENT_ID,
          amountPaisa: 500,
          referenceId: 'ref',
          description: 'x',
          returnUrl: 'https://app.fortis.test/r',
        }),
      ).rejects.toMatchObject({ kind: 'unavailable' });
    });
  });

  describe('verify', () => {
    const base = { providerRef: PIDX, amountPaisa: 150000 };
    const lookup = (body: Record<string, unknown>, status = 200) =>
      fetchMock.mockResolvedValue(
        jsonResponse(
          {
            pidx: PIDX,
            total_amount: 150000,
            transaction_id: 'GFq9',
            fee: 0,
            refunded: false,
            ...body,
          },
          status,
        ),
      );

    it('verifies a Completed lookup for the stored amount, using the stored pidx', async () => {
      lookup({ status: 'Completed' });
      const result = await provider.verify({
        ...base,
        // A forged pidx in the return URL must not be used for the lookup.
        params: { pidx: 'attacker-pidx', status: 'Completed' },
      });
      expect(result).toMatchObject({
        outcome: 'verified',
        providerTransactionId: 'GFq9',
      });
      const [url, init] = fetchMock.mock.calls[0] ?? [];
      expect(url).toBe('https://khalti.test/api/v2/epayment/lookup/');
      expect(JSON.parse(String(init?.body))).toEqual({ pidx: PIDX });
    });

    it('does not trust the return parameters: a Completed callback with a Pending lookup is not paid', async () => {
      lookup({ status: 'Pending', transaction_id: null });
      const result = await provider.verify({
        ...base,
        params: { status: 'Completed', total_amount: '150000' },
      });
      expect(result.outcome).toBe('pending');
    });

    it('is not paid when the looked-up amount differs from the stored amount', async () => {
      lookup({ status: 'Completed', total_amount: 1000 });
      const result = await provider.verify({ ...base, params: {} });
      expect(result).toMatchObject({
        outcome: 'failed',
        raw: { reason: 'amount_mismatch' },
      });
    });

    it('does not accept a lookup for another pidx', async () => {
      lookup({ status: 'Completed', pidx: 'other' });
      const result = await provider.verify({ ...base, params: {} });
      expect(result.outcome).toBe('pending');
    });

    it.each([
      ['Pending', 200, 'pending'],
      ['Initiated', 200, 'pending'],
      ['Something new', 200, 'pending'],
      ['User canceled', 400, 'failed'],
      ['Expired', 400, 'failed'],
      ['Refunded', 200, 'failed'],
      ['Partially Refunded', 200, 'failed'],
    ])('maps %s (HTTP %i) to %s', async (status, http, outcome) => {
      lookup({ status }, http);
      const result = await provider.verify({ ...base, params: {} });
      expect(result.outcome).toBe(outcome);
    });

    it('reports a rejected key as a provider error', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse({ detail: 'Invalid token.', status_code: 401 }, 401),
      );
      await expect(
        provider.verify({ ...base, params: {} }),
      ).rejects.toMatchObject({
        kind: 'unavailable',
      });
    });
  });
});
