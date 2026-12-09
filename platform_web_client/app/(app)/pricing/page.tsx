import type { Metadata } from "next";
import { Suspense } from "react";
import { PricingContent } from "@/components/pricing/PricingContent";
import { PageHeader } from "@/components/shared/PageHeader";
import { TableSkeleton } from "@/components/shared/TableSkeleton";

export const metadata: Metadata = { title: "Pricing — Fortis" };

export default function PricingPage() {
  return (
    <>
      <PageHeader title="Pricing" subtitle="What businesses pay for a new branch or terminal." />
      <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
        <Suspense fallback={<TableSkeleton rows={2} />}>
          <PricingContent />
        </Suspense>
      </main>
    </>
  );
}
