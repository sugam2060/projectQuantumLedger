import "server-only";

import { platformRequest } from "@/api/platform-http";
import type {
  BranchDetailResponse,
  BusinessDetailResponse,
  BusinessListResponse,
  CreateBranchResponse,
  ProvisionBusinessResponse,
} from "@/types/businesses/api";
import type { CreateBranchFormValues } from "@/types/businesses/schemas";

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

export function createBranch(
  businessId: string,
  values: CreateBranchFormValues,
  idempotencyKey: string,
): Promise<CreateBranchResponse> {
  const terminals = values.terminals.filter((terminal) => terminal.name !== "");
  return platformRequest<CreateBranchResponse>(`/platform/businesses/${businessId}/branches`, {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: {
      name: values.name,
      code: values.code,
      ...(values.address ? { address: values.address } : {}),
      ...(values.contactNumber ? { contactNumber: values.contactNumber } : {}),
      ...(terminals.length > 0 ? { terminals } : {}),
    },
  });
}
