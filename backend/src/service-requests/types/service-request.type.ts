import type { DrizzleTransaction } from '../../database/database.service';

export const SERVICE_REQUEST_KINDS = [
  'branch_create',
  'terminal_create',
  'terminal_revoke',
  'branch_revoke',
] as const;
export type ServiceRequestKind = (typeof SERVICE_REQUEST_KINDS)[number];

export const SERVICE_REQUEST_STATUSES = [
  'awaiting_payment',
  'paid',
  'provisioned',
  'rejected',
  'cancelled',
  'completed',
] as const;
export type ServiceRequestStatus = (typeof SERVICE_REQUEST_STATUSES)[number];

export type PaymentSummaryStatus = 'unpaid' | 'initiated' | 'paid' | 'failed';

export const PRICING_ITEMS = ['branch', 'terminal'] as const;
export type PricingItem = (typeof PRICING_ITEMS)[number];

/** Revocation requests cost nothing and are created already in status `paid`. */
export const REVOKE_KINDS: readonly ServiceRequestKind[] = [
  'terminal_revoke',
  'branch_revoke',
];

export type BranchCreatePayload = {
  branch: {
    name: string;
    code: string;
    address?: string;
    contactNumber?: string;
    terminalNames: string[];
  };
};
export type TerminalCreatePayload = {
  branchId: string;
  branchName?: string;
  terminalNames: string[];
};
export type TerminalRevokePayload = {
  terminalId: string;
  terminalName?: string;
  reason: string;
};
export type BranchRevokePayload = {
  branchId: string;
  branchName?: string;
  reason: string;
};

export type ServiceRequestPayload =
  | BranchCreatePayload
  | TerminalCreatePayload
  | TerminalRevokePayload
  | BranchRevokePayload;

/** What the business supplies when it creates a request (validated). */
export type CreateServiceRequestInput =
  | { kind: 'branch_create'; payload: BranchCreatePayload }
  | { kind: 'terminal_create'; payload: TerminalCreatePayload }
  | { kind: 'terminal_revoke'; payload: TerminalRevokePayload }
  | { kind: 'branch_revoke'; payload: BranchRevokePayload };

export type PriceList = Record<PricingItem, number>;

/** API shape of a service request (business and platform responses). */
export type ServiceRequestView = {
  id: string;
  businessId: string;
  businessName: string;
  kind: ServiceRequestKind;
  status: ServiceRequestStatus;
  paymentStatus: PaymentSummaryStatus;
  payload: ServiceRequestPayload;
  amountPaisa: number;
  currency: 'NPR';
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  reviewNotes: string | null;
  requestedBy: { id: string; name: string } | null;
  paidAt: string | null;
};

export type ServiceRequestTransaction = DrizzleTransaction;

export function isRevokeKind(kind: ServiceRequestKind): boolean {
  return REVOKE_KINDS.includes(kind);
}
