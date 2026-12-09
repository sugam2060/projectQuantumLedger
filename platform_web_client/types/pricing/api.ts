import { z } from "zod";
import { nprInputToPaisa } from "@/lib/format";

export const PRICING_ITEMS = ["branch", "terminal"] as const;
export type PricingItemKey = (typeof PRICING_ITEMS)[number];

export type PricingItem = {
  item: PricingItemKey;
  amountPaisa: number;
  currency: "NPR";
  updatedAt: string | null;
};

export type PricingResponse = { items: PricingItem[] };

export const PRICING_LABELS: Record<PricingItemKey, { label: string; description: string }> = {
  branch: { label: "Branch", description: "Charged for each new branch a business requests." },
  terminal: { label: "Terminal", description: "Charged for each new POS terminal a business requests." },
};

const nprField = z
  .string()
  .trim()
  .refine((value) => nprInputToPaisa(value) !== null, "Enter an amount like 1500 or 1500.50.")
  .transform((value) => nprInputToPaisa(value) ?? 0);

/** Form values are NPR strings; the parsed output is integer paisa. */
export const pricingFormSchema = z.object({ branch: nprField, terminal: nprField });
export type PricingFormInput = z.input<typeof pricingFormSchema>;
export type PricingFormValues = z.output<typeof pricingFormSchema>;

export const updatePricingActionSchema = z.object({
  items: z
    .array(z.object({ item: z.enum(PRICING_ITEMS), amountPaisa: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER) }))
    .min(1)
    .max(PRICING_ITEMS.length),
});
export type UpdatePricingInput = z.input<typeof updatePricingActionSchema>;
