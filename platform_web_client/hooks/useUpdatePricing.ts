"use client";

import { useMutation } from "@tanstack/react-query";
import { updatePricingAction } from "@/app/(app)/pricing/actions";
import type { UpdatePricingInput } from "@/types/pricing/api";

export function useUpdatePricing() {
  return useMutation({ mutationFn: (input: UpdatePricingInput) => updatePricingAction(input) });
}
