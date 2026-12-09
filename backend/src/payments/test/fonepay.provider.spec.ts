import { createHmac } from 'node:crypto';
import { FonepayProvider } from '../providers/fonepay.provider';
import { makePaymentConfig } from './payment-config.helper';

const SECRET = 'fonepay-test-secret';
const dv = (values: string[]): string =>
  createHmac('sha512', SECRET).update(values.join(',')).digest('hex');

describe('FonepayProvider', () => {
  const provider = new FonepayProvider(makePaymentConfig());

  describe('initiate', () => {
    it('redirects to the merchant endpoint with a request DV over PID,MD,PRN,AMT,CRN,DT,R1,R2,RU', async () => {
      const returnUrl =
        'https://app.fortis.test/payments/fonepay/return?requestId=r&paymentId=p';
      const result = await provider.initiate({
        paymentId: 'p',
        amountPaisa: 500000,
        referenceId: 'ref',
        description: 'Fortis POS: New branch',
        returnUrl,
      });
      expect(result.providerRef).toMatch(/^[0-9a-f]{24}$/);
      expect(result.redirect.method).toBe('GET');
      expect(result.redirect.fields).toBeNull();
      const url = new URL(result.redirect.url);
      expect(`${url.origin}${url.pathname}`).toBe(
        'https://fonepay.test/api/merchantRequest',
      );
      const q = Object.fromEntries(url.searchParams);
      expect(q).toMatchObject({
        PID: 'FPMERCHANT',
        MD: 'P',
        PRN: result.providerRef,
        AMT: '5000',
        CRN: 'NPR',
        R1: 'Fortis POS: New branch',
        R2: 'N/A',
        RU: returnUrl,
      });
      expect(q.DT).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
      expect(q.DV).toBe(
        dv([q.PID!, q.MD!, q.PRN!, q.AMT!, q.CRN!, q.DT!, q.R1!, q.R2!, q.RU!]),
      );
    });

    it('is not available without credentials', async () => {
      const unconfigured = new FonepayProvider(
        makePaymentConfig({
          fonepay: {
            merchantCode: undefined,
            secretKey: undefined,
            baseUrl: undefined,
          },
        }),
      );
      await expect(
        unconfigured.initiate({
          paymentId: 'p',
          amountPaisa: 100,
          referenceId: 'ref',
          description: 'x',
          returnUrl: 'https://app.fortis.test/r',
        }),
      ).rejects.toMatchObject({ kind: 'not_configured' });
    });
  });

  describe('verify', () => {
    const PRN = 'a1b2c3d4e5f6a1b2c3d4e5f6';
    const base = { providerRef: PRN, amountPaisa: 500000 };

    function returned(
      overrides: Record<string, string> = {},
    ): Record<string, string> {
      const values: Record<string, string> = {
        PRN,
        PID: 'FPMERCHANT',
        PS: 'true',
        RC: 'successful',
        UID: '1234567',
        BC: 'NMB',
        INI: '9800000000',
        P_AMT: '5000',
        R_AMT: '0',
        ...overrides,
      };
      return {
        ...values,
        DV: dv(
          ['PRN', 'PID', 'PS', 'RC', 'UID', 'BC', 'INI', 'P_AMT', 'R_AMT'].map(
            (key) => values[key]!,
          ),
        ),
      };
    }

    it('verifies an authentic successful return for the stored amount', async () => {
      const result = await provider.verify({ ...base, params: returned() });
      expect(result).toMatchObject({
        outcome: 'verified',
        providerTransactionId: '1234567',
      });
    });

    it('does not trust a tampered amount: the DV no longer matches', async () => {
      const params = { ...returned(), P_AMT: '1' };
      const result = await provider.verify({ ...base, params });
      expect(result).toMatchObject({
        outcome: 'pending',
        raw: { reason: 'invalid_signature' },
      });
    });

    it('does not trust a tampered DV', async () => {
      const params = { ...returned(), DV: 'ab'.repeat(64) };
      expect((await provider.verify({ ...base, params })).outcome).toBe(
        'pending',
      );
    });

    it('is not paid when an authentic return carries a different amount', async () => {
      const result = await provider.verify({
        ...base,
        params: returned({ P_AMT: '10' }),
      });
      expect(result).toMatchObject({
        outcome: 'failed',
        raw: { reason: 'amount_mismatch' },
      });
    });

    it('is not paid when part of the amount was refunded', async () => {
      const result = await provider.verify({
        ...base,
        params: returned({ R_AMT: '100' }),
      });
      expect(result.outcome).toBe('failed');
    });

    it('rejects an authentic return for another PRN or merchant', async () => {
      expect(
        (await provider.verify({ ...base, params: returned({ PRN: 'other' }) }))
          .outcome,
      ).toBe('pending');
      expect(
        (await provider.verify({ ...base, params: returned({ PID: 'OTHER' }) }))
          .outcome,
      ).toBe('pending');
    });

    it('treats an authentic failure as failed', async () => {
      const result = await provider.verify({
        ...base,
        params: returned({ PS: 'false', RC: 'cancelled' }),
      });
      expect(result.outcome).toBe('failed');
    });

    it('waits when the return is incomplete', async () => {
      expect(
        (await provider.verify({ ...base, params: { PRN } })).outcome,
      ).toBe('pending');
    });
  });
});
