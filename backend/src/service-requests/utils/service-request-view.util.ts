import type {
  PaymentSummaryStatus,
  ServiceRequestKind,
  ServiceRequestPayload,
  ServiceRequestStatus,
  ServiceRequestView,
} from '../types';
import type { ReferencePaymentStatus } from '../../payments';

/** The columns the repository selects for every request view. */
export type ServiceRequestRow = {
  id: string;
  businessId: string;
  businessName: string;
  kind: string;
  status: string;
  payload: unknown;
  amountPaisa: number;
  currency: string;
  createdAt: Date;
  updatedAt: Date;
  reviewedAt: Date | null;
  reviewNotes: string | null;
  paidAt: Date | null;
  requestedById: string | null;
  requestedByName: string | null;
};

/** True while the request waits for money and payment attempts may exist. */
export function needsPaymentLookup(row: ServiceRequestRow): boolean {
  return row.paidAt === null && row.amountPaisa > 0;
}

/**
 * `paid` for free (revocation) requests and once the request recorded its
 * payment; otherwise what the latest payment attempt says.
 */
export function paymentStatusOf(
  row: ServiceRequestRow,
  attempt: ReferencePaymentStatus | undefined,
): PaymentSummaryStatus {
  if (!needsPaymentLookup(row)) return 'paid';
  switch (attempt) {
    case 'initiated':
    // A verified payment whose request is not marked paid yet (e.g. a crash in
    // between) is repaired by the next verify call; until then it is "being confirmed".
    case 'verified':
      return 'initiated';
    case 'failed':
      return 'failed';
    default:
      return 'unpaid';
  }
}

export function toServiceRequestView(
  row: ServiceRequestRow,
  attempt: ReferencePaymentStatus | undefined,
): ServiceRequestView {
  return {
    id: row.id,
    businessId: row.businessId,
    businessName: row.businessName,
    kind: row.kind as ServiceRequestKind,
    status: row.status as ServiceRequestStatus,
    paymentStatus: paymentStatusOf(row, attempt),
    payload: row.payload as ServiceRequestPayload,
    amountPaisa: row.amountPaisa,
    currency: 'NPR',
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    reviewNotes: row.reviewNotes,
    requestedBy:
      row.requestedById && row.requestedByName
        ? { id: row.requestedById, name: row.requestedByName }
        : null,
    paidAt: row.paidAt?.toISOString() ?? null,
  };
}
