/** Shape of the `payment` config namespace (see `payment.config.ts`). */
export type PaymentConfig = {
  /** Business web client origin the providers send the payer back to. */
  returnBaseUrl: string | undefined;
  /** Timeout of every call to a provider's API. */
  requestTimeoutMs: number;
  esewa: {
    merchantCode: string | undefined;
    secretKey: string | undefined;
    /** ePay host that serves the payment form. */
    baseUrl: string | undefined;
    /** Host of the transaction status API (differs from the form host). */
    statusBaseUrl: string | undefined;
  };
  khalti: {
    secretKey: string | undefined;
    /** API root including the version, e.g. https://dev.khalti.com/api/v2 */
    baseUrl: string | undefined;
  };
  fonepay: {
    merchantCode: string | undefined;
    secretKey: string | undefined;
    /** Full merchant request endpoint, e.g. https://dev-clientapi.fonepay.com/api/merchantRequest */
    baseUrl: string | undefined;
  };
};
