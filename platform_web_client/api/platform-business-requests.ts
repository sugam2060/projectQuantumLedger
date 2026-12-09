import "server-only";

import { platformRequest } from "@/api/platform-http";
import type {
  BusinessRequestDetail,
  BusinessRequestStatus,
  BusinessRequestSummary,
} from "@/types/businesses/requests";
import type { CursorPage } from "@/types/shared/api";

export function listBusinessRequests(params: {
  status?: BusinessRequestStatus;
  cursor?: string;
  limit: number;
}): Promise<CursorPage<BusinessRequestSummary>> {
  const query = new URLSearchParams({ limit: String(params.limit) });
  if (params.status) query.set("status", params.status);
  if (params.cursor) query.set("cursor", params.cursor);
  return platformRequest<CursorPage<BusinessRequestSummary>>(`/platform/business-requests?${query}`, {
    returnTo: "/businesses?view=requests",
  });
}

export function getBusinessRequest(requestId: string): Promise<BusinessRequestDetail> {
  return platformRequest<BusinessRequestDetail>(`/platform/business-requests/${requestId}`, {
    returnTo: `/businesses/requests/${requestId}`,
  });
}

export function rejectBusinessRequest(requestId: string, notes: string): Promise<BusinessRequestDetail> {
  return platformRequest<BusinessRequestDetail>(`/platform/business-requests/${requestId}/reject`, {
    method: "POST",
    body: { notes },
  });
}
