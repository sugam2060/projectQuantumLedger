import "server-only";

import { platformRequest } from "@/api/platform-http";
import type { PricingResponse, UpdatePricingInput } from "@/types/pricing/api";

export function getPricing(): Promise<PricingResponse> {
  return platformRequest<PricingResponse>("/platform/pricing", { returnTo: "/pricing" });
}

export function updatePricing(input: UpdatePricingInput): Promise<PricingResponse> {
  return platformRequest<PricingResponse>("/platform/pricing", { method: "PUT", body: input });
}
