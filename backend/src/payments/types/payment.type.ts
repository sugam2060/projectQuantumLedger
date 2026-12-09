export const PAYMENT_PROVIDER_NAMES = ['esewa', 'khalti', 'fonepay'] as const;
export type PaymentProviderName = (typeof PAYMENT_PROVIDER_NAMES)[number];

export type PaymentStatus = 'initiated' | 'verified' | 'failed';

/** How the payer's browser is sent to the provider. */
export type PaymentRedirect = {
  method: 'GET' | 'POST';
  url: string;
  /** Form fields to POST (`method: 'POST'`); null for a plain redirect. */
  fields: Record<string, string> | null;
};

/** What the provider told us about a payment, after our own checks. */
export type ProviderVerifyOutcome = 'verified' | 'failed' | 'pending';

export type ProviderInitiateInput = {
  paymentId: string;
  amountPaisa: number;
  referenceId: string;
  description: string;
  returnUrl: string;
};

export type ProviderInitiateResult = {
  /** Our identifier at the provider (stored in `payments.provider_ref`). */
  providerRef: string;
  redirect: PaymentRedirect;
};

export type ProviderVerifyInput = {
  providerRef: string;
  amountPaisa: number;
  /** Query parameters the provider appended to the return URL (untrusted). */
  params: Readonly<Record<string, string>>;
};

export type ProviderVerifyResult = {
  outcome: ProviderVerifyOutcome;
  providerTransactionId: string | null;
  /** Safe-to-store summary of the evidence (never credentials). */
  raw: Record<string, unknown>;
};

/** One online payment provider (eSewa, Khalti, Fonepay). */
export interface PaymentProvider {
  readonly name: PaymentProviderName;
  initiate(input: ProviderInitiateInput): Promise<ProviderInitiateResult>;
  /**
   * Decides from the provider's own evidence whether the payment completed:
   * `verified` only when the provider confirms the exact amount and our reference.
   * Return parameters alone never produce `verified` unless they carry a valid
   * merchant-secret signature that matches what we stored.
   */
  verify(input: ProviderVerifyInput): Promise<ProviderVerifyResult>;
}

/** Nest injection token for the list of all providers. */
export const PAYMENT_PROVIDERS = Symbol('PAYMENT_PROVIDERS');

/** The provider is not configured or could not be reached / answered nonsense. */
export class PaymentProviderError extends Error {
  constructor(
    message: string,
    readonly kind: 'not_configured' | 'unavailable',
  ) {
    super(message);
    this.name = 'PaymentProviderError';
  }
}
