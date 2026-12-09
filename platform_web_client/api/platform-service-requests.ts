import "server-only";

import { platformRequest } from "@/api/platform-http";
import type { ServiceRequest, ServiceRequestKind, ServiceRequestStatus } from "@/types/requests/api";
import type { CursorPage } from "@/types/shared/api";

export function listServiceRequests(params: {
  kind?: ServiceRequestKind;
  status?: ServiceRequestStatus;
  paid?: boolean;
  cursor?: string;
  limit: number;
}): Promise<CursorPage<ServiceRequest>> {
  const query = new URLSearchParams({ limit: String(params.limit) });
  if (params.kind) query.set("kind", params.kind);
  if (params.status) query.set("status", params.status);
  if (params.paid !== undefined) query.set("paid", String(params.paid));
  if (params.cursor) query.set("cursor", params.cursor);
  return platformRequest<CursorPage<ServiceRequest>>(`/platform/service-requests?${query}`, { returnTo: "/requests" });
}

export function getServiceRequest(requestId: string): Promise<ServiceRequest> {
  return platformRequest<ServiceRequest>(`/platform/service-requests/${requestId}`, {
    returnTo: `/requests/${requestId}`,
  });
}

export function provisionServiceRequest(requestId: string): Promise<ServiceRequest> {
  return platformRequest<ServiceRequest>(`/platform/service-requests/${requestId}/provision`, {
    method: "POST",
  });
}

export function approveRevokeServiceRequest(requestId: string): Promise<ServiceRequest> {
  return platformRequest<ServiceRequest>(`/platform/service-requests/${requestId}/approve-revoke`, {
    method: "POST",
  });
}

export function rejectServiceRequest(requestId: string, notes: string): Promise<ServiceRequest> {
  return platformRequest<ServiceRequest>(`/platform/service-requests/${requestId}/reject`, {
    method: "POST",
    body: { notes },
  });
}
