import { jest as jestGlobal } from '@jest/globals';
const jest = jestGlobal as unknown as typeof globalThis.jest;
import { createHmac } from 'node:crypto';
import { EsewaProvider } from '../providers/esewa.provider';
import { PaymentProviderError } from '../types';
import { jsonResponse, makePaymentConfig } from './payment-config.helper';

const PAYMENT_ID = '5f1c2d3e-0000-4000-8000-000000000001';
const SECRET = '8gBm/:&EnhH.1/q';

const hmac = (message: string): string =>
  createHmac('sha256', SECRET).update(message).digest('base64');

/** What eSewa puts into `?data=` after a successful payment. */
function returnData(overrides: Record<string, string> = {}): string {
  const names =
    'transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names';
  const values: Record<string, string> = {
    transaction_code: '0LD5CEH',
    status: 'COMPLETE',
    total_amount: '5,000.0',
    transaction_uuid: PAYMENT_ID,
    product_code: 'EPAYTEST',
    signed_field_names: names,
    ...overrides,
  };
  const message = names
    .split(',')
    .map((field) => `${field}=${values[field]}`)
    .join(',');
  return Buffer.from(
    JSON.stringify({ ...values, signature: hmac(message) }),
  ).toString('base64');
}

describe('EsewaProvider', () => {
  let fetchMock: jest.SpiedFunction<typeof fetch>;
  const provider = new EsewaProvider(makePaymentConfig());

  beforeEach(() => {
    fetchMock = jest.spyOn(globalThis, 'fetch');
  });
  afterEach(() => jest.restoreAllMocks());

  const statusResponse = (body: Record<string, unknown>) =>
    fetchMock.mockResolvedValue(
      jsonResponse({
        product_code: 'EPAYTEST',
        transaction_uuid: PAYMENT_ID,
        total_amount: 5000,
        ref_id: '0007G36',
        ...body,
      }),
    );

  describe('initiate', () => {
    it('builds a signed form for the ePay v2 endpoint', async () => {
      const result = await provider.initiate({
        paymentId: PAYMENT_ID,
        amountPaisa: 500000,
        referenceId: 'ref',
        description: 'x',
        returnUrl: 'https://app.fortis.test/payments/esewa/return?requestId=r',
      });
      expect(result.providerRef).toBe(PAYMENT_ID);
      expect(result.redirect.method).toBe('POST');
      expect(result.redirect.url).toBe(
        'https://rc-epay.esewa.test/api/epay/main/v2/form',
      );
      expect(result.redirect.fields).toMatchObject({
        amount: '5000',
        tax_amount: '0',
        total_amount: '5000',
        transaction_uuid: PAYMENT_ID,
        product_code: 'EPAYTEST',
        product_service_charge: '0',
        product_delivery_charge: '0',
        signed_field_names: 'total_amount,transaction_uuid,product_code',
        success_url:
          'https://app.fortis.test/payments/esewa/return?requestId=r',
        failure_url:
          'https://app.fortis.test/payments/esewa/return?requestId=r',
      });
      expect(result.redirect.fields?.signature).toBe(
        hmac(
          `total_amount=5000,transaction_uuid=${PAYMENT_ID},product_code=EPAYTEST`,
        ),
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('sends fractional rupees with two decimals', async () => {
      const result = await provider.initiate({
        paymentId: PAYMENT_ID,
        amountPaisa: 150050,
        referenceId: 'ref',
        description: 'x',
        returnUrl: 'https://app.fortis.test/r',
      });
      expect(result.redirect.fields?.total_amount).toBe('1500.50');
    });

    it('is not available without credentials', async () => {
      const unconfigured = new EsewaProvider(
        makePaymentConfig({
          esewa: {
            merchantCode: undefined,
            secretKey: undefined,
            baseUrl: undefined,
            statusBaseUrl: undefined,
          },
        }),
      );
      await expect(
        unconfigured.initiate({
          paymentId: PAYMENT_ID,
          amountPaisa: 100,
          referenceId: 'ref',
          description: 'x',
          returnUrl: 'https://app.fortis.test/r',
        }),
      ).rejects.toMatchObject({ kind: 'not_configured' });
    });
  });

  describe('verify', () => {
    const base = { providerRef: PAYMENT_ID, amountPaisa: 500000 };

    it('verifies a signed return when the status API says COMPLETE for our amount', async () => {
      statusResponse({ status: 'COMPLETE' });
      const result = await provider.verify({
        ...base,
        params: { data: returnData() },
      });
      expect(result).toMatchObject({
        outcome: 'verified',
        providerTransactionId: '0007G36',
      });
      const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
      expect(url.origin).toBe('https://rc.esewa.test');
      expect(url.pathname).toBe('/api/epay/transaction/status/');
      // The query carries OUR stored amount and uuid, not the ones from the return.
      expect(Object.fromEntries(url.searchParams)).toEqual({
        product_code: 'EPAYTEST',
        total_amount: '5000',
        transaction_uuid: PAYMENT_ID,
      });
    });

    it('does not trust a tampered signature: nothing is paid and eSewa is not asked', async () => {
      const data = returnData();
      const tampered = JSON.parse(Buffer.from(data, 'base64').toString('utf8'));
      tampered.total_amount = '1.0';
      const result = await provider.verify({
        ...base,
        params: {
          data: Buffer.from(JSON.stringify(tampered)).toString('base64'),
        },
      });
      expect(result.outcome).toBe('pending');
      expect(result.raw).toEqual({ reason: 'invalid_signature' });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('rejects a validly signed return that belongs to another transaction', async () => {
      const result = await provider.verify({
        ...base,
        params: { data: returnData({ transaction_uuid: 'someone-else' }) },
      });
      expect(result).toMatchObject({
        outcome: 'pending',
        raw: { reason: 'reference_mismatch' },
      });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('is not paid when the status API reports another amount', async () => {
      statusResponse({ status: 'COMPLETE', total_amount: 50 });
      const result = await provider.verify({ ...base, params: {} });
      expect(result).toMatchObject({
        outcome: 'failed',
        raw: { reason: 'amount_mismatch' },
      });
    });

    it('is not paid when the status API answers for a different transaction', async () => {
      statusResponse({ status: 'COMPLETE', transaction_uuid: 'other' });
      const result = await provider.verify({ ...base, params: {} });
      expect(result.outcome).toBe('pending');
    });

    it.each([
      ['PENDING', 'pending'],
      ['AMBIGUOUS', 'pending'],
      ['NOT_FOUND', 'pending'],
      ['CANCELED', 'failed'],
      ['FULL_REFUND', 'failed'],
      ['PARTIAL_REFUND', 'failed'],
    ])('maps the %s status to %s', async (status, outcome) => {
      statusResponse({ status });
      const result = await provider.verify({ ...base, params: {} });
      expect(result.outcome).toBe(outcome);
    });

    it('still reads eSewa data glued to another query value (?data= appended twice)', async () => {
      statusResponse({ status: 'COMPLETE' });
      const result = await provider.verify({
        ...base,
        params: {
          requestId: 'r',
          paymentId: `${PAYMENT_ID}?data=${returnData()}`,
        },
      });
      expect(result.outcome).toBe('verified');
    });

    it('reports an unreachable or broken status API as a provider error', async () => {
      fetchMock.mockRejectedValue(new Error('network down'));
      await expect(
        provider.verify({ ...base, params: {} }),
      ).rejects.toBeInstanceOf(PaymentProviderError);
      fetchMock.mockResolvedValue(
        jsonResponse({
          code: 0,
          error_message: 'Service is currently unavailable',
        }),
      );
      await expect(
        provider.verify({ ...base, params: {} }),
      ).rejects.toMatchObject({
        kind: 'unavailable',
      });
    });
  });
});
