import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaymentReturn } from "@/components/requests/PaymentReturn";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { PAYMENT_PROVIDERS, returnParamsSchema } from "@/types/requests/schemas";
import { z } from "zod";

export const metadata: Metadata = {
  title: "Payment",
  // The provider's return URL carries payment identifiers; keep them out of Referer headers.
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function PaymentReturnPage({ params, searchParams }: PageProps<"/payments/[provider]/return">) {
  return (
    <>
      <PageHeader title="Payment" description="Verifying your payment with Fortis." />
      <PageBody>
        <Suspense fallback={<Skeleton className="h-40 w-full" />}>
          <Return params={params} searchParams={searchParams} />
        </Suspense>
      </PageBody>
    </>
  );
}

/**
 * eSewa appends `?data=...` to the success URL even when it already has a query string, so the last of our own
 * parameters arrives as `<uuid>?data=...`. Split such a value and treat the tail as extra query parameters.
 * Our identifiers are validated as UUIDs afterwards, so this cannot smuggle anything past the backend check.
 */
function repairAppendedQuery(entries: (readonly [string, string])[]): [string, string][] {
  const repaired: [string, string][] = [];
  for (const [key, value] of entries) {
    const cut = value.indexOf("?");
    if (cut === -1) {
      repaired.push([key, value]);
      continue;
    }
    repaired.push([key, value.slice(0, cut)]);
    for (const [extraKey, extraValue] of new URLSearchParams(value.slice(cut + 1))) {
      if (!entries.some(([existing]) => existing === extraKey)) repaired.push([extraKey, extraValue]);
    }
  }
  return repaired;
}

const idsSchema = z.object({ requestId: z.uuid(), paymentId: z.uuid() });

async function Return({ params, searchParams }: Pick<PageProps<"/payments/[provider]/return">, "params" | "searchParams">) {
  const { provider } = await params;
  if (!z.enum(PAYMENT_PROVIDERS).safeParse(provider).success) notFound();

  const raw = await searchParams;
  // Everything the provider sent is forwarded untouched to the backend, which alone decides the outcome.
  const entries = repairAppendedQuery(
    Object.entries(raw).flatMap(([key, value]) => {
      const first = Array.isArray(value) ? value[0] : value;
      return first === undefined ? [] : [[key, first] as const];
    }),
  );
  const query = returnParamsSchema.safeParse(Object.fromEntries(entries));
  const ids = idsSchema.safeParse(Object.fromEntries(entries));
  if (!query.success || !ids.success) return <PaymentReturn state="invalid" />;

  return <PaymentReturn state="verify" requestId={ids.data.requestId} paymentId={ids.data.paymentId} params={query.data} />;
}
