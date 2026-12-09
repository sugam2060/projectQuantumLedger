"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { showSuccessToast } from "@/components/shared/AppToast";
import { FormTextField } from "@/components/shared/FormTextField";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { useUpdatePricing } from "@/hooks/useUpdatePricing";
import { paisaToNprInput } from "@/lib/format";
import {
  PRICING_ITEMS,
  PRICING_LABELS,
  pricingFormSchema,
  type PricingFormInput,
  type PricingFormValues,
  type PricingItemKey,
} from "@/types/pricing/api";

export function PricingForm({ initial }: { initial: Record<PricingItemKey, number> }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const { mutate, isPending } = useUpdatePricing();
  const { control, handleSubmit } = useForm<PricingFormInput, unknown, PricingFormValues>({
    resolver: zodResolver(pricingFormSchema),
    defaultValues: { branch: paisaToNprInput(initial.branch), terminal: paisaToNprInput(initial.terminal) },
  });

  const onSubmit = (values: PricingFormValues) => {
    setError(undefined);
    mutate(
      { items: PRICING_ITEMS.map((item) => ({ item, amountPaisa: values[item] })) },
      {
        onSuccess: (result) => {
          if (!result.ok) {
            setError(result.message);
            return;
          }
          showSuccessToast("Pricing updated", "New prices apply to requests created from now on.");
          router.refresh();
        },
        onError: () => setError("The platform API is not reachable right now. Try again in a moment."),
      },
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex max-w-md flex-col gap-gutter-md">
      {error ? <StatusBanner kind="error" title="Pricing not saved" message={error} /> : null}
      <FieldGroup className="gap-gutter-md">
        {PRICING_ITEMS.map((item) => (
          <FormTextField
            key={item}
            control={control}
            name={item}
            label={`${PRICING_LABELS[item].label} price (NPR)`}
            description={PRICING_LABELS[item].description}
            inputMode="decimal"
            autoComplete="off"
          />
        ))}
      </FieldGroup>
      <Button type="submit" disabled={isPending} className="self-start">
        {isPending ? "Saving…" : "Save prices"}
      </Button>
    </form>
  );
}
