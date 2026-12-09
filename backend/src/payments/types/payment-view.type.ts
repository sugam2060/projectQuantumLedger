import type {
  PaymentProviderName,
  PaymentRedirect,
  PaymentStatus,
} from './payment.type';

/** What `PaymentsService.initiate` returns to its caller. */
export type InitiatedPayment = PaymentRedirect & {
  paymentId: string;
  provider: PaymentProviderName;
};

/** What `PaymentsService.verify` returns: the stored facts the caller must compare. */
export type PaymentVerification = {
  paymentId: string;
  referenceId: string;
  provider: PaymentProviderName;
  amountPaisa: number;
  currency: string;
  status: PaymentStatus;
  verifiedAt: Date | null;
};

/** `unpaid` means no payment attempt exists yet. */
export type ReferencePaymentStatus = PaymentStatus | 'unpaid';
