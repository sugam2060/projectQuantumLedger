"use client";

import { useMutation } from "@tanstack/react-query";
import { rejectBusinessRequestAction } from "@/app/(app)/businesses/actions";

export function useRejectRequest() {
  return useMutation({
    mutationFn: (variables: { requestId: string; notes: string }) => rejectBusinessRequestAction(variables),
  });
}
