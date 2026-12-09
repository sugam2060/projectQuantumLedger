import "server-only";

import { platformRequest } from "@/api/platform-http";
import type {
  BranchDetailResponse,
  BusinessDetailResponse,
  BusinessListResponse,
  ProvisionBusinessResponse,
} from "@/types/businesses/api";
import { businessLogsPageSchema, type BusinessLogsPage } from "@/types/businesses/logs";

export async function listBusinesses(page: number, limit: number): Promise<BusinessListResponse> {
  return platformRequest<BusinessListResponse>(`/platform/businesses?page=${page}&limit=${limit}`, {
    returnTo: "/businesses",
  });
}

export function getBusiness(businessId: string): Promise<BusinessDetailResponse> {
  return platformRequest<BusinessDetailResponse>(`/platform/business/${businessId}`, {
    returnTo: `/businesses/${businessId}`,
  });
}

export function getBranch(businessId: string, branchId: string): Promise<BranchDetailResponse> {
  return platformRequest<BranchDetailResponse>(`/platform/business/${businessId}/${branchId}`, {
    returnTo: `/businesses/${businessId}/branches/${branchId}`,
  });
}

/** Approves a business request: creates the business, its MAIN branch and emails the owner. */
export function provisionBusiness(
  requestId: string,
  body: { pan: string; ownerEmail?: string },
  idempotencyKey: string,
): Promise<ProvisionBusinessResponse> {
  return platformRequest<ProvisionBusinessResponse>(
    `/platform/businesses/create?requested_business_id=${encodeURIComponent(requestId)}`,
    { method: "POST", body, headers: { "Idempotency-Key": idempotencyKey } },
  );
}

type LogsScope = { businessId: string; branchId?: string; terminalId?: string; cursor?: string; limit?: number };

export async function listBusinessLogs(scope: LogsScope): Promise<BusinessLogsPage> {
  const query = new URLSearchParams();
  if (scope.branchId) query.set("branchId", scope.branchId);
  if (scope.terminalId) query.set("terminalId", scope.terminalId);
  if (scope.cursor) query.set("cursor", scope.cursor);
  query.set("limit", String(scope.limit ?? 50));
  const raw = await platformRequest<unknown>(
    `/platform/businesses/${scope.businessId}/audit-logs?${query.toString()}`,
    { returnTo: `/businesses/${scope.businessId}` },
  );
  return businessLogsPageSchema.parse(raw);
}
