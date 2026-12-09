"use client";

import { useMutation } from "@tanstack/react-query";
import {
  approveRevokeServiceRequestAction,
  provisionServiceRequestAction,
  rejectServiceRequestAction,
} from "@/app/(app)/requests/actions";

export function useProvisionServiceRequest() {
  return useMutation({
    mutationFn: (variables: { requestId: string }) =>
      provisionServiceRequestAction(variables),
  });
}

export function useApproveRevoke() {
  return useMutation({
    mutationFn: (variables: { requestId: string }) =>
      approveRevokeServiceRequestAction(variables),
  });
}

export function useRejectServiceRequest() {
  return useMutation({
    mutationFn: (variables: { requestId: string; notes: string }) => rejectServiceRequestAction(variables),
  });
}
