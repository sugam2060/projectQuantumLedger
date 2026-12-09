import { z } from "zod";

export const SERVICE_REQUEST_KINDS = ["branch_create", "terminal_create", "terminal_revoke", "branch_revoke"] as const;
export type ServiceRequestKind = (typeof SERVICE_REQUEST_KINDS)[number];

export const SERVICE_REQUEST_STATUSES = [
  "awaiting_payment",
  "paid",
  "provisioned",
  "rejected",
  "cancelled",
  "completed",
] as const;
export type ServiceRequestStatus = (typeof SERVICE_REQUEST_STATUSES)[number];

export const PAYMENT_STATUSES = ["unpaid", "initiated", "paid", "failed"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type ServiceRequest = {
  id: string;
  businessId: string;
  businessName: string;
  kind: ServiceRequestKind;
  status: ServiceRequestStatus;
  paymentStatus: PaymentStatus;
  payload: Record<string, unknown>;
  amountPaisa: number;
  currency: "NPR";
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  reviewNotes: string | null;
  requestedBy: { id: string; name: string } | null;
  paidAt: string | null;
};

const terminalNames = z.array(z.string());

const payloadSchemas = {
  branch_create: z.object({
    branch: z.object({
      name: z.string(),
      code: z.string(),
      address: z.string().nullish(),
      contactNumber: z.string().nullish(),
      terminalNames,
    }),
  }),
  terminal_create: z.object({ branchId: z.string(), branchName: z.string().nullish(), terminalNames }),
  terminal_revoke: z.object({ terminalId: z.string(), terminalName: z.string().nullish(), reason: z.string() }),
  branch_revoke: z.object({ branchId: z.string(), branchName: z.string().nullish(), reason: z.string() }),
} as const;

export type ParsedServiceRequestPayload =
  | { kind: "branch_create"; payload: z.infer<typeof payloadSchemas.branch_create> }
  | { kind: "terminal_create"; payload: z.infer<typeof payloadSchemas.terminal_create> }
  | { kind: "terminal_revoke"; payload: z.infer<typeof payloadSchemas.terminal_revoke> }
  | { kind: "branch_revoke"; payload: z.infer<typeof payloadSchemas.branch_revoke> };

/** Narrows the loosely typed payload by kind; null when the backend sent a shape this client does not know. */
export function parsePayload(request: Pick<ServiceRequest, "kind" | "payload">): ParsedServiceRequestPayload | null {
  switch (request.kind) {
    case "branch_create": {
      const result = payloadSchemas.branch_create.safeParse(request.payload);
      return result.success ? { kind: request.kind, payload: result.data } : null;
    }
    case "terminal_create": {
      const result = payloadSchemas.terminal_create.safeParse(request.payload);
      return result.success ? { kind: request.kind, payload: result.data } : null;
    }
    case "terminal_revoke": {
      const result = payloadSchemas.terminal_revoke.safeParse(request.payload);
      return result.success ? { kind: request.kind, payload: result.data } : null;
    }
    case "branch_revoke": {
      const result = payloadSchemas.branch_revoke.safeParse(request.payload);
      return result.success ? { kind: request.kind, payload: result.data } : null;
    }
  }
}

export const KIND_LABELS: Record<ServiceRequestKind, string> = {
  branch_create: "New branch",
  terminal_create: "New terminals",
  terminal_revoke: "Revoke terminal",
  branch_revoke: "Deactivate branch",
};

export const STATUS_LABELS: Record<ServiceRequestStatus, string> = {
  awaiting_payment: "Awaiting payment",
  paid: "Ready to provision",
  provisioned: "Provisioned",
  rejected: "Rejected",
  cancelled: "Cancelled",
  completed: "Completed",
};

/** Requests that can still be acted on. */
export const OPEN_STATUSES: readonly ServiceRequestStatus[] = ["awaiting_payment", "paid"];

export const rejectServiceRequestFormSchema = z.object({
  notes: z.string().trim().min(3, "Enter at least 3 characters.").max(1000, "Keep it under 1000 characters."),
});
export type RejectServiceRequestFormValues = z.infer<typeof rejectServiceRequestFormSchema>;

export const rejectServiceRequestActionSchema = z.object({
  requestId: z.uuid(),
  notes: rejectServiceRequestFormSchema.shape.notes,
});

/** Provision and approve-revoke are idempotent by request state on the backend, so they carry no Idempotency-Key. */
export const idempotentRequestActionSchema = z.object({
  requestId: z.uuid(),
});
