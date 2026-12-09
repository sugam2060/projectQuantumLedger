import { registerAs } from '@nestjs/config';
import { readInt, readString } from './env.util';
import type { PaymentConfig } from './types';

const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;

const SANDBOX = {
  esewa: 'https://rc-epay.esewa.com.np',
  khalti: 'https://dev.khalti.com/api/v2',
  fonepay: 'https://dev-clientapi.fonepay.com/api/merchantRequest',
} as const;

/** eSewa serves the payment form and the status API from different hosts. */
const ESEWA_STATUS_HOSTS: Readonly<Record<string, string>> = {
  'https://rc-epay.esewa.com.np': 'https://rc.esewa.com.np',
  'https://epay.esewa.com.np': 'https://esewa.com.np',
};

const trimTrailingSlash = (value: string | undefined): string | undefined =>
  value?.replace(/\/+$/, '');

/**
 * Online payment providers. Every value is optional at startup: a provider whose
 * credentials are missing answers 503 when someone tries to pay with it. Outside
 * production an unset base URL falls back to the provider's sandbox; in
 * production the base URL must be set explicitly, so a live merchant account is
 * never pointed at a sandbox (or the reverse) by accident.
 */
export const paymentConfig = registerAs('payment', (): PaymentConfig => {
  const sandboxFallback = process.env.NODE_ENV !== 'production';
  const esewaBase = trimTrailingSlash(
    readString('ESEWA_BASE_URL') ??
      (sandboxFallback ? SANDBOX.esewa : undefined),
  );
  return {
    returnBaseUrl: trimTrailingSlash(readString('PAYMENT_RETURN_BASE_URL')),
    requestTimeoutMs: readInt(
      'PAYMENT_REQUEST_TIMEOUT_MS',
      DEFAULT_REQUEST_TIMEOUT_MS,
    ),
    esewa: {
      merchantCode: readString('ESEWA_MERCHANT_CODE'),
      secretKey: readString('ESEWA_SECRET_KEY'),
      baseUrl: esewaBase,
      statusBaseUrl: trimTrailingSlash(
        readString('ESEWA_STATUS_BASE_URL') ??
          (esewaBase ? ESEWA_STATUS_HOSTS[esewaBase] : undefined),
      ),
    },
    khalti: {
      secretKey: readString('KHALTI_SECRET_KEY'),
      baseUrl: trimTrailingSlash(
        readString('KHALTI_BASE_URL') ??
          (sandboxFallback ? SANDBOX.khalti : undefined),
      ),
    },
    fonepay: {
      merchantCode: readString('FONEPAY_MERCHANT_CODE'),
      secretKey: readString('FONEPAY_SECRET_KEY'),
      baseUrl: trimTrailingSlash(
        readString('FONEPAY_BASE_URL') ??
          (sandboxFallback ? SANDBOX.fonepay : undefined),
      ),
    },
  };
});
