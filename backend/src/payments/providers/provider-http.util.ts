import { PaymentProviderError } from '../types';

export type ProviderHttpResponse = { status: number; body: unknown };

/**
 * One call to a provider API with a hard timeout (native fetch, no extra HTTP
 * dependency). Network failures, timeouts and non-JSON answers become a
 * `PaymentProviderError`; the HTTP status is returned so each adapter can decide
 * what a 400 means for its provider.
 */
export async function providerRequest(
  provider: string,
  url: string,
  init: {
    method: 'GET' | 'POST';
    headers?: Record<string, string>;
    body?: string;
  },
  timeoutMs: number,
): Promise<ProviderHttpResponse> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new PaymentProviderError(
      `${provider} could not be reached`,
      'unavailable',
    );
  }
  const text = await response.text().catch(() => '');
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new PaymentProviderError(
      `${provider} returned an unreadable response (HTTP ${response.status})`,
      'unavailable',
    );
  }
  return { status: response.status, body };
}

export function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/** Paisa as the provider's rupee string: `500000` -> `5000`, `150050` -> `1500.50`. */
export function paisaToRupees(paisa: number): string {
  return paisa % 100 === 0 ? String(paisa / 100) : (paisa / 100).toFixed(2);
}

/**
 * Rupee amount ("1,000.0", 1000, "1500.50") to whole paisa; undefined when it is
 * not a plain non-negative amount with at most two decimals.
 */
export function rupeesToPaisa(value: unknown): number | undefined {
  const text =
    typeof value === 'number'
      ? String(value)
      : typeof value === 'string'
        ? value
        : '';
  const match = /^(\d+)(?:\.(\d{1,2})0*)?$/.exec(text.replace(/,/g, '').trim());
  if (!match) return undefined;
  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? '').padEnd(2, '0'));
  const paisa = whole * 100 + fraction;
  return Number.isSafeInteger(paisa) ? paisa : undefined;
}
