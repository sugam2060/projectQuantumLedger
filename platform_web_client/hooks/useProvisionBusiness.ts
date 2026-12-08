"use client";

import { useMutation } from "@tanstack/react-query";
import { provisionBusinessAction } from "@/app/(app)/businesses/actions";
import type { ProvisionBusinessValues } from "@/types/businesses/schemas";

export function useProvisionBusiness() {
  return useMutation({
    mutationFn: (values: ProvisionBusinessValues) => provisionBusinessAction(values),
  });
}
