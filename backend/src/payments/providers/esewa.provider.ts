import { Inject, Injectable } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { paymentConfig } from '../../config';
import {
  PaymentProviderError,
  type PaymentProvider,
  type ProviderInitiateInput,
  type ProviderInitiateResult,
  type ProviderVerifyInput,
  type ProviderVerifyResult,
} from '../types';
import {
  asRecord,
  asString,
  paisaToRupees,
  providerRequest,
  rupeesToPaisa,
} from './provider-http.util';

const SIGNED_FIELDS = 'total_amount,transaction_uuid,product_code';
/** The signed return payload must cover at least these fields. */
const REQUIRED_RETURN_FIELDS = ['status', 'total_amount', 'transaction_uuid'];

/**
 * eSewa ePay v2 (https://developer.esewa.com.np/pages/Epay).
 *
 * Initiate: the browser POSTs a form to `{base}/api/epay/main/v2/form`; the
 * `signature` is base64(HMAC-SHA256(secret, "total_amount=..,transaction_uuid=..,
 * product_code=..")). Our `transaction_uuid` is the payment id.
 * Return: eSewa redirects to `success_url` with `?data=<base64 json>` that carries
 * its own signature. We check that signature, but the decision is made by the
 * status-check API (`{statusBase}/api/epay/transaction/status/`), called with the
 * amount and uuid WE stored: `COMPLETE` with that amount is the only way to pay.
 */
@Injectable()
export class EsewaProvider implements PaymentProvider {
  readonly name = 'esewa' as const;

  constructor(
    @Inject(paymentConfig.KEY)
    private readonly config: ConfigType<typeof paymentConfig>,
  ) {}

  async initiate(
    input: ProviderInitiateInput,
  ): Promise<ProviderInitiateResult> {
    const { merchantCode, secretKey, baseUrl } = this.credentials();
    const total = paisaToRupees(input.amountPaisa);
    const signature = sign(
      secretKey,
      {
        total_amount: total,
        transaction_uuid: input.paymentId,
        product_code: merchantCode,
      },
      SIGNED_FIELDS.split(','),
    );
    return {
      providerRef: input.paymentId,
      redirect: {
        method: 'POST',
        url: `${baseUrl}/api/epay/main/v2/form`,
        fields: {
          amount: total,
          tax_amount: '0',
          total_amount: total,
          transaction_uuid: input.paymentId,
          product_code: merchantCode,
          product_service_charge: '0',
          product_delivery_charge: '0',
          success_url: input.returnUrl,
          failure_url: input.returnUrl,
          signed_field_names: SIGNED_FIELDS,
          signature,
        },
      },
    };
  }

  async verify(input: ProviderVerifyInput): Promise<ProviderVerifyResult> {
    const { merchantCode, secretKey } = this.credentials();
    const statusBase = this.config.esewa.statusBaseUrl;
    if (!statusBase) {
      throw new PaymentProviderError(
        'eSewa status API is not configured',
        'not_configured',
      );
    }

    const encoded = extractData(input.params);
    if (encoded !== undefined) {
      const rejection = checkReturnData(encoded, {
        secretKey,
        merchantCode,
        providerRef: input.providerRef,
      });
      if (rejection) {
        // Not proof of anything either way: leave the payment waiting.
        return {
          outcome: 'pending',
          providerTransactionId: null,
          raw: { reason: rejection },
        };
      }
    }

    const query = new URLSearchParams({
      product_code: merchantCode,
      total_amount: paisaToRupees(input.amountPaisa),
      transaction_uuid: input.providerRef,
    });
    const { body } = await providerRequest(
      'eSewa',
      `${statusBase}/api/epay/transaction/status/?${query.toString()}`,
      { method: 'GET' },
      this.config.requestTimeoutMs,
    );
    const status = asRecord(body);
    const state = asString(status?.status);
    if (!status || !state) {
      throw new PaymentProviderError(
        'eSewa status check failed',
        'unavailable',
      );
    }
    const raw = { status: state, refId: asString(status.ref_id) ?? null };

    if (asString(status.transaction_uuid) !== input.providerRef) {
      return {
        outcome: 'pending',
        providerTransactionId: null,
        raw: { ...raw, reason: 'reference_mismatch' },
      };
    }
    if (state === 'COMPLETE') {
      if (rupeesToPaisa(status.total_amount) !== input.amountPaisa) {
        return {
          outcome: 'failed',
          providerTransactionId: null,
          raw: { ...raw, reason: 'amount_mismatch' },
        };
      }
      return {
        outcome: 'verified',
        providerTransactionId: asString(status.ref_id) ?? null,
        raw,
      };
    }
    if (
      state === 'CANCELED' ||
      state === 'FULL_REFUND' ||
      state === 'PARTIAL_REFUND'
    ) {
      return { outcome: 'failed', providerTransactionId: null, raw };
    }
    // PENDING, AMBIGUOUS, NOT_FOUND and anything unknown: not paid, not final.
    return { outcome: 'pending', providerTransactionId: null, raw };
  }

  private credentials(): {
    merchantCode: string;
    secretKey: string;
    baseUrl: string;
  } {
    const { merchantCode, secretKey, baseUrl } = this.config.esewa;
    if (!merchantCode || !secretKey || !baseUrl) {
      throw new PaymentProviderError(
        'eSewa is not configured',
        'not_configured',
      );
    }
    return { merchantCode, secretKey, baseUrl };
  }
}

/** base64(HMAC-SHA256) over `name=value` pairs in `order`, joined by commas. */
function sign(
  secret: string,
  values: Readonly<Record<string, string>>,
  order: readonly string[],
): string {
  const message = order
    .map((field) => `${field}=${values[field] ?? ''}`)
    .join(',');
  return createHmac('sha256', secret).update(message).digest('base64');
}

/**
 * eSewa appends `?data=...` to the success URL even when it already has a query
 * string, so the payload can arrive glued to another value (`paymentId=abc?data=..`).
 */
function extractData(
  params: Readonly<Record<string, string>>,
): string | undefined {
  if (params.data) return params.data;
  for (const value of Object.values(params)) {
    const index = value.indexOf('?data=');
    if (index >= 0) return value.slice(index + '?data='.length);
  }
  return undefined;
}

/** A reason string when the signed return payload must not be accepted. */
function checkReturnData(
  encoded: string,
  expected: { secretKey: string; merchantCode: string; providerRef: string },
): string | undefined {
  let data: Record<string, unknown> | undefined;
  try {
    data = asRecord(
      JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')),
    );
  } catch {
    return 'unreadable_return_data';
  }
  const names = asString(data?.signed_field_names)?.split(',');
  const signature = asString(data?.signature);
  if (!data || !names || !signature) return 'unsigned_return_data';
  if (!REQUIRED_RETURN_FIELDS.every((field) => names.includes(field))) {
    return 'return_data_missing_signed_fields';
  }
  const values: Record<string, string> = {};
  for (const field of names) {
    const value = data[field];
    if (typeof value !== 'string' && typeof value !== 'number') {
      return 'return_data_missing_signed_fields';
    }
    values[field] = String(value);
  }
  const expectedSignature = sign(expected.secretKey, values, names);
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expectedSignature);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    return 'invalid_signature';
  }
  if (
    values.transaction_uuid !== expected.providerRef ||
    (values.product_code !== undefined &&
      values.product_code !== expected.merchantCode)
  ) {
    return 'reference_mismatch';
  }
  return undefined;
}
