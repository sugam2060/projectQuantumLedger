import type { ConfigType } from '@nestjs/config';
import type { paymentConfig } from '../../config';

export type TestPaymentConfig = ConfigType<typeof paymentConfig>;

/** A fully configured payment config (sandbox-like values, fake secrets). */
export function makePaymentConfig(
  overrides: Partial<TestPaymentConfig> = {},
): TestPaymentConfig {
  return {
    returnBaseUrl: 'https://app.fortis.test',
    requestTimeoutMs: 2000,
    esewa: {
      merchantCode: 'EPAYTEST',
      secretKey: '8gBm/:&EnhH.1/q',
      baseUrl: 'https://rc-epay.esewa.test',
      statusBaseUrl: 'https://rc.esewa.test',
    },
    khalti: {
      secretKey: 'khalti-test-secret',
      baseUrl: 'https://khalti.test/api/v2',
    },
    fonepay: {
      merchantCode: 'FPMERCHANT',
      secretKey: 'fonepay-test-secret',
      baseUrl: 'https://fonepay.test/api/merchantRequest',
    },
    ...overrides,
  };
}

/** Replaces the global fetch with a mock that answers with `body` as JSON. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
