import { ApiError } from "@/api/errors";
import { payloadSchemas } from "@/types/requests/schemas";
import type { ServiceRequest, ServiceRequestKind, ServiceRequestPaymentStatus, ServiceRequestStatus } from "@/types/shared/api";

export const KIND_LABELS: Record<ServiceRequestKind, string> = {
  branch_create: "New branch",
  terminal_create: "New terminals",
  terminal_revoke: "Terminal revocation",
  branch_revoke: "Branch revocation",
};

export const STATUS_LABELS: Record<ServiceRequestStatus, string> = {
  awaiting_payment: "Awaiting payment",
  paid: "Paid, in review",
  provisioned: "Provisioned",
  rejected: "Rejected",
  cancelled: "Cancelled",
  completed: "Completed",
};

export const PAYMENT_LABELS: Record<ServiceRequestPaymentStatus, string> = {
  unpaid: "Unpaid",
  initiated: "Payment started",
  paid: "Paid",
  failed: "Payment failed",
};

export const PROVIDER_LABELS = { esewa: "eSewa", khalti: "Khalti", fonepay: "Fonepay" } as const;

export type ParsedPayload =
  | { kind: "branch_create"; value: (typeof payloadSchemas.branch_create)["_output"] }
  | { kind: "terminal_create"; value: (typeof payloadSchemas.terminal_create)["_output"] }
  | { kind: "terminal_revoke"; value: (typeof payloadSchemas.terminal_revoke)["_output"] }
  | { kind: "branch_revoke"; value: (typeof payloadSchemas.branch_revoke)["_output"] };

/** Narrows the loosely typed payload by `kind`; null when the backend sent a shape this client does not know. */
export function parsePayload(request: Pick<ServiceRequest, "kind" | "payload">): ParsedPayload | null {
  switch (request.kind) {
    case "branch_create": {
      const parsed = payloadSchemas.branch_create.safeParse(request.payload);
      return parsed.success ? { kind: "branch_create", value: parsed.data } : null;
    }
    case "terminal_create": {
      const parsed = payloadSchemas.terminal_create.safeParse(request.payload);
      return parsed.success ? { kind: "terminal_create", value: parsed.data } : null;
    }
    case "terminal_revoke": {
      const parsed = payloadSchemas.terminal_revoke.safeParse(request.payload);
      return parsed.success ? { kind: "terminal_revoke", value: parsed.data } : null;
    }
    case "branch_revoke": {
      const parsed = payloadSchemas.branch_revoke.safeParse(request.payload);
      return parsed.success ? { kind: "branch_revoke", value: parsed.data } : null;
    }
  }
}

/** One short line for list rows. */
export function summarize(request: ServiceRequest): string {
  const payload = parsePayload(request);
  if (!payload) return KIND_LABELS[request.kind];
  switch (payload.kind) {
    case "branch_create":
      return `${payload.value.branch.name} (${payload.value.branch.code}), ${payload.value.branch.terminalNames.length} terminal(s)`;
    case "terminal_create":
      return `${payload.value.terminalNames.length} terminal(s)`;
    case "terminal_revoke":
    case "branch_revoke":
      return payload.value.reason;
  }
}

/** Backend 4xx text is safe to show; everything else gets the fallback. */
export function errorMessage(error: Error, fallback: string): string {
  return error instanceof ApiError && error.message && error.status >= 400 && error.status < 500 ? error.message : fallback;
}
