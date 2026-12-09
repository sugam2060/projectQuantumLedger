"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchBusinessLogsAction } from "@/app/(app)/businesses/actions";

type Scope = { businessId: string; branchId?: string; terminalId?: string };

export function useBusinessLogs(scope: Scope, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ["business-logs", scope.businessId, scope.branchId ?? null, scope.terminalId ?? null],
    enabled,
    gcTime: 0,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const result = await fetchBusinessLogsAction({ ...scope, cursor: pageParam, limit: 25 });
      if (!result.ok) throw new Error(result.message);
      return result.data;
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}
