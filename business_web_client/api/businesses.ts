import "server-only";

import { cache } from "react";
import { authedFetch } from "@/api/authed";
import type {
  Branch,
  BranchDetail,
  BranchList,
  Business,
  BusinessUpdateResult,
} from "@/types/shared/api";

export const getBusiness = cache((businessId: string) =>
  authedFetch<Business>(`/businesses/${businessId}`),
);

/** Multipart PATCH. `Idempotency-Key` is mandatory (a retry with the same key and payload replays the result). */
export function updateBusiness(businessId: string, form: FormData, idempotencyKey: string) {
  return authedFetch<BusinessUpdateResult>(`/businesses/${businessId}`, {
    method: "PATCH",
    body: form,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}

/** Follows the keyset cursor so the page can show every branch (a business has few). */
export const listBranches = cache(async (businessId: string): Promise<Branch[]> => {
  const items: Branch[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 20; page += 1) {
    const query: string = new URLSearchParams({ limit: "100", ...(cursor ? { cursor } : {}) }).toString();
    const result: BranchList = await authedFetch<BranchList>(`/businesses/${businessId}/branches?${query}`);
    items.push(...result.items);
    if (!result.nextCursor) break;
    cursor = result.nextCursor;
  }
  return items;
});

export const getBranch = cache((businessId: string, branchId: string) =>
  authedFetch<BranchDetail>(`/businesses/${businessId}/branches/${branchId}`),
);
