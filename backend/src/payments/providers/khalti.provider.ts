import { Inject, Injectable } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { paymentConfig } from '../../config';
import {
  PaymentProviderError,
  type PaymentProvider,
  type ProviderInitiateInput,
  type ProviderInitiateResult,
  type ProviderVerifyInput,
  type ProviderVerifyResult,
} from '../types';
import { asRecord, asString, providerRequest } from './provider-http.util';

/**
 * Khalti ePayment (https://docs.khalti.com/khalti-epayment/).
 *
 * Initiate: server-side `POST {base}/epayment/initiate/` with
 * `Authorization: Key <secret>`; Khalti answers with `pidx` (stored as our
 * provider reference) and the hosted `payment_url` the browser is sent to.
 * Verify: `POST {base}/epayment/lookup/ {pidx}` using the pidx WE stored (never
 * one from the return URL). Only `Completed` with the stored amount (in paisa)
 * counts as paid; `Pending`/`Initiated` keep waiting; `User canceled`, `Expired`
 * and refunds are failures. The lookup does not echo our purchase_order_id, so the
 * binding to our payment is the stored pidx itself.
 */
@Injectable()
export class KhaltiProvider implements PaymentProvider {
  readonly name = 'khalti' as const;

  constructor(
    @Inject(paymentConfig.KEY)
    private readonly config: ConfigType<typeof paymentConfig>,
  ) {}

  async initiate(
    input: ProviderInitiateInput,
  ): Promise<ProviderInitiateResult> {
    const { secretKey, baseUrl } = this.credentials();
    const { status, body } = await providerRequest(
      'Khalti',
      `${baseUrl}/epayment/initiate/`,
      {
        method: 'POST',
        headers: authHeaders(secretKey),
        body: JSON.stringify({
          return_url: input.returnUrl,
          website_url: new URL(input.returnUrl).origin,
          amount: input.amountPaisa,
          purchase_order_id: input.paymentId,
          purchase_order_name: input.description,
        }),
      },
      this.config.requestTimeoutMs,
    );
    const response = asRecord(body);
    const pidx = asString(response?.pidx);
    const paymentUrl = asString(response?.payment_url);
    if (status < 200 || status >= 300 || !pidx || !paymentUrl) {
      throw new PaymentProviderError(
        'Khalti did not accept the payment request',
        'unavailable',
      );
    }
    return {
      providerRef: pidx,
      redirect: { method: 'GET', url: paymentUrl, fields: null },
    };
  }

  async verify(input: ProviderVerifyInput): Promise<ProviderVerifyResult> {
    const { secretKey, baseUrl } = this.credentials();
    const { body } = await providerRequest(
      'Khalti',
      `${baseUrl}/epayment/lookup/`,
      {
        method: 'POST',
        headers: authHeaders(secretKey),
        body: JSON.stringify({ pidx: input.providerRef }),
      },
      this.config.requestTimeoutMs,
    );
    const lookup = asRecord(body);
    const state = asString(lookup?.status);
    if (!lookup || !state) {
      throw new PaymentProviderError('Khalti lookup failed', 'unavailable');
    }
    const raw = { status: state, totalAmount: lookup.total_amount ?? null };

    if (asString(lookup.pidx) !== input.providerRef) {
      return {
        outcome: 'pending',
        providerTransactionId: null,
        raw: { ...raw, reason: 'reference_mismatch' },
      };
    }
    if (state === 'Completed') {
      if (lookup.total_amount !== input.amountPaisa) {
        return {
          outcome: 'failed',
          providerTransactionId: null,
          raw: { ...raw, reason: 'amount_mismatch' },
        };
      }
      return {
        outcome: 'verified',
        providerTransactionId: asString(lookup.transaction_id) ?? null,
        raw,
      };
    }
    if (
      state === 'User canceled' ||
      state === 'Expired' ||
      state === 'Refunded' ||
      state === 'Partially Refunded'
    ) {
      return { outcome: 'failed', providerTransactionId: null, raw };
    }
    // Pending, Initiated and anything unknown: hold, do not provide the service.
    return { outcome: 'pending', providerTransactionId: null, raw };
  }

  private credentials(): { secretKey: string; baseUrl: string } {
    const { secretKey, baseUrl } = this.config.khalti;
    if (!secretKey || !baseUrl) {
      throw new PaymentProviderError(
        'Khalti is not configured',
        'not_configured',
      );
    }
    return { secretKey, baseUrl };
  }
}

function authHeaders(secretKey: string): Record<string, string> {
  return {
    Authorization: `Key ${secretKey}`,
    'Content-Type': 'application/json',
  };
}
