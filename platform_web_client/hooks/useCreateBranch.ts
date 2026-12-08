"use client";

import { useMutation } from "@tanstack/react-query";
import { createBranchAction } from "@/app/(app)/businesses/actions";
import type { CreateBranchFormValues } from "@/types/businesses/schemas";

type CreateBranchVariables = {
  businessId: string;
  idempotencyKey: string;
  values: CreateBranchFormValues;
};

export function useCreateBranch() {
  return useMutation({
    mutationFn: (variables: CreateBranchVariables) => createBranchAction(variables),
  });
}
