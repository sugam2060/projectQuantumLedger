"use server";

import { updatePricing } from "@/api/platform-pricing";
import { runAction } from "@/lib/actions/run";
import { verifySession } from "@/lib/auth/dal";
import { updatePricingActionSchema, type PricingResponse, type UpdatePricingInput } from "@/types/pricing/api";
import type { ActionResult } from "@/types/shared/api";

export async function updatePricingAction(input: UpdatePricingInput): Promise<ActionResult<PricingResponse>> {
  await verifySession("/pricing");
  const parsed = updatePricingActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, status: 400, message: "Some details are invalid. Check the form and try again." };
  }
  return runAction(() => updatePricing(parsed.data));
}
