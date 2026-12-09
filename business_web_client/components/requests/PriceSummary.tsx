"use client";

import { usePricing } from "@/hooks/useRequestMutations";
import { formatNpr } from "@/lib/format";
import { Skeleton } from "@/components/ui/skeleton";
import type { PricingItem } from "@/types/shared/api";

export type PriceLine = { item: PricingItem["item"]; label: string; quantity: number };

/** Live total = unit price x quantity per line, from GET pricing. The backend computes the real amount. */
export function PriceSummary({ lines }: { lines: PriceLine[] }) {
  const pricing = usePricing();

  return (
    <section aria-label="Price" className="flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md">
      {pricing.isPending ? (
        <div role="status" aria-label="Loading prices" className="flex flex-col gap-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      ) : pricing.isError ? (
        <p role="alert" className="font-body text-body-sm text-light-error">Prices could not be loaded. The amount is shown on the request after you submit.</p>
      ) : (
        <PriceLines lines={lines} items={pricing.data.items} />
      )}
      <p className="font-body text-body-sm text-pretty text-light-on-surface-variant">
        Nothing is provisioned until the payment is verified and the Fortis team has reviewed the request.
      </p>
    </section>
  );
}

function PriceLines({ lines, items }: { lines: PriceLine[]; items: PricingItem[] }) {
  const priced = lines.map((line) => ({ ...line, unit: items.find((entry) => entry.item === line.item)?.amountPaisa ?? null }));
  const total = priced.reduce((sum, line) => sum + (line.unit ?? 0) * line.quantity, 0);
  return (
    <>
      <ul className="flex flex-col gap-1">
        {priced.map((line) => (
          <li key={line.item} className="flex items-baseline justify-between gap-gutter-md font-body text-body-sm text-light-on-surface-variant">
            <span>{line.label}: {line.unit === null ? "price unavailable" : `${formatNpr(line.unit)} x ${line.quantity}`}</span>
            <span className="font-mono tabular-nums">{line.unit === null ? "–" : formatNpr(line.unit * line.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="flex items-baseline justify-between gap-gutter-md border-t border-light-outline-variant pt-gutter-sm font-label text-label-lg text-light-primary">
        <span>Total</span>
        <span className="font-mono tabular-nums" aria-live="polite">{formatNpr(total)}</span>
      </p>
    </>
  );
}
