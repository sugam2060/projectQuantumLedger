import "server-only";

import { authedFetch } from "@/api/authed";
import type { CreateServiceRequestBody } from "@/types/requests/schemas";
import type {
  PaymentInitiation,
  PaymentProvider,
  PaymentVerification,
  Page,
  Pricing,
  ServiceRequest,
} from "@/types/shared/api";

const base = (businessId: string) => `/businesses/${businessId}`;

export const getPricing = (businessId: string) => authedFetch<Pricing>(`${base(businessId)}/pricing`);

export type RequestFilters = { kind?: string; status?: string; cursor?: string };

export function listServiceRequests(businessId: string, filters: RequestFilters = {}) {
  const query = new URLSearchParams({ limit: "20" });
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  return authedFetch<Page<ServiceRequest>>(`${base(businessId)}/service-requests?${query}`);
}

export const getServiceRequest = (businessId: string, requestId: string) =>
  authedFetch<ServiceRequest>(`${base(businessId)}/service-requests/${requestId}`);

export function createServiceRequest(businessId: string, body: CreateServiceRequestBody, idempotencyKey: string) {
  return authedFetch<ServiceRequest>(`${base(businessId)}/service-requests`, {
    method: "POST",
    body,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

export function cancelServiceRequest(businessId: string, requestId: string) {
  return authedFetch<ServiceRequest>(`${base(businessId)}/service-requests/${requestId}/cancel`, { method: "POST" });
}

export function initiatePayment(businessId: string, requestId: string, provider: PaymentProvider, idempotencyKey: string) {
  return authedFetch<PaymentInitiation>(`${base(businessId)}/service-requests/${requestId}/payments`, {
    method: "POST",
    body: { provider },
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

/** The provider's return query params are forwarded untouched; only this response says whether money moved. */
export function verifyPayment(
  businessId: string,
  requestId: string,
  paymentId: string,
  params: Record<string, string>,
) {
  // No Idempotency-Key: verification is idempotent on the backend, and its header validation rejects the extra header.
  return authedFetch<PaymentVerification>(`${base(businessId)}/service-requests/${requestId}/payments/${paymentId}/verify`, {
    method: "POST",
    body: { params },
  });
}
