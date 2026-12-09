"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchBranchDetailAction } from "@/app/(app)/businesses/actions";

export function useBranchDetail(businessId: string, branchId: string | null) {
  return useQuery({
    queryKey: ["branch-detail", businessId, branchId],
    enabled: branchId !== null,
    gcTime: 0,
    queryFn: async () => {
      const result = await fetchBranchDetailAction({ businessId, branchId: branchId ?? "" });
      if (!result.ok) throw new Error(result.message);
      return result.data;
    },
  });
}
