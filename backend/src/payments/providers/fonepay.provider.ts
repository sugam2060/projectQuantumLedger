import { Inject, Injectable } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { paymentConfig } from '../../config';
import {
  PaymentProviderError,
  type PaymentProvider,
  type ProviderInitiateInput,
  type ProviderInitiateResult,
  type ProviderVerifyInput,
  type ProviderVerifyResult,
} from '../types';
import { paisaToRupees, rupeesToPaisa } from './provider-http.util';

/** Order of the values the request DV is computed over. */
const REQUEST_DV_FIELDS = [
  'PID',
  'MD',
  'PRN',
  'AMT',
  'CRN',
  'DT',
  'R1',
  'R2',
  'RU',
] as const;
/** Order of the values the response DV is computed over. */
const RETURN_DV_FIELDS = [
  'PRN',
  'PID',
  'PS',
  'RC',
  'UID',
  'BC',
  'INI',
  'P_AMT',
  'R_AMT',
] as const;

/**
 * Fonepay merchant redirect (payment mode `P`).
 *
 * Initiate: the browser is redirected (GET) to the merchant request endpoint with
 * PID, MD, PRN, AMT, CRN, DT, R1, R2, RU and DV = hex(HMAC-SHA512(secret,
 * "PID,MD,PRN,AMT,CRN,DT,R1,R2,RU")). Our PRN (max 25 characters) is a random
 * 24-character hex string, stored as the provider reference.
 * Return: Fonepay redirects to RU with PRN, PID, PS, RC, UID, BC, INI, P_AMT,
 * R_AMT, DV where DV = hex(HMAC-SHA512(secret, "PRN,PID,PS,RC,UID,BC,INI,P_AMT,
 * R_AMT")). The DV is the only evidence we accept: Fonepay's merchant docs are
 * only given on onboarding, and no status API is used here (see the README).
 * Verified means a valid DV, our PRN and merchant code, `PS=true`,
 * `RC=successful`, nothing refunded and `P_AMT` equal to the amount we stored.
 */
@Injectable()
export class FonepayProvider implements PaymentProvider {
  readonly name = 'fonepay' as const;

  constructor(
    @Inject(paymentConfig.KEY)
    private readonly config: ConfigType<typeof paymentConfig>,
  ) {}

  async initiate(
    input: ProviderInitiateInput,
  ): Promise<ProviderInitiateResult> {
    const { merchantCode, secretKey, baseUrl } = this.credentials();
    const prn = randomBytes(12).toString('hex');
    const values: Record<(typeof REQUEST_DV_FIELDS)[number], string> = {
      PID: merchantCode,
      MD: 'P',
      PRN: prn,
      AMT: paisaToRupees(input.amountPaisa),
      CRN: 'NPR',
      DT: nepalDate(new Date()),
      R1: input.description.slice(0, 160),
      R2: 'N/A',
      RU: input.returnUrl,
    };
    const query = new URLSearchParams({
      ...values,
      DV: dv(
        secretKey,
        REQUEST_DV_FIELDS.map((field) => values[field]),
      ),
    });
    return {
      providerRef: prn,
      redirect: {
        method: 'GET',
        url: `${baseUrl}?${query.toString()}`,
        fields: null,
      },
    };
  }

  async verify(input: ProviderVerifyInput): Promise<ProviderVerifyResult> {
    const { merchantCode, secretKey } = this.credentials();
    const given = input.params.DV;
    const parts = RETURN_DV_FIELDS.map((field) => input.params[field]);
    if (!given || parts.some((part) => part === undefined)) {
      return pending('incomplete_return_data');
    }
    const expected = dv(secretKey, parts as string[]);
    if (!safeEqualHex(given, expected)) return pending('invalid_signature');
    if (
      input.params.PRN !== input.providerRef ||
      input.params.PID !== merchantCode
    ) {
      return pending('reference_mismatch');
    }

    const raw = {
      ps: input.params.PS,
      rc: input.params.RC,
      paidAmount: input.params.P_AMT,
      refundedAmount: input.params.R_AMT,
    };
    // The response is authentic from here on (signed with our secret).
    if (input.params.PS !== 'true' || input.params.RC !== 'successful') {
      return { outcome: 'failed', providerTransactionId: null, raw };
    }
    const paid = rupeesToPaisa(input.params.P_AMT);
    const refunded = rupeesToPaisa(input.params.R_AMT ?? '0');
    if (paid !== input.amountPaisa || (refunded ?? 1) !== 0) {
      return {
        outcome: 'failed',
        providerTransactionId: null,
        raw: { ...raw, reason: 'amount_mismatch' },
      };
    }
    return {
      outcome: 'verified',
      providerTransactionId: input.params.UID || null,
      raw,
    };
  }

  private credentials(): {
    merchantCode: string;
    secretKey: string;
    baseUrl: string;
  } {
    const { merchantCode, secretKey, baseUrl } = this.config.fonepay;
    if (!merchantCode || !secretKey || !baseUrl) {
      throw new PaymentProviderError(
        'Fonepay is not configured',
        'not_configured',
      );
    }
    return { merchantCode, secretKey, baseUrl };
  }
}

function pending(reason: string): ProviderVerifyResult {
  return { outcome: 'pending', providerTransactionId: null, raw: { reason } };
}

function dv(secret: string, values: readonly string[]): string {
  return createHmac('sha512', secret).update(values.join(',')).digest('hex');
}

function safeEqualHex(given: string, expected: string): boolean {
  const left = Buffer.from(given.toLowerCase());
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Fonepay wants DT as MM/DD/YYYY. Nepal time, so the date matches the merchant's day. */
function nepalDate(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: string): string =>
    parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('month')}/${part('day')}/${part('year')}`;
}
