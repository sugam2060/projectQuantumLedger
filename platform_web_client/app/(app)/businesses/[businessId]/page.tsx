import type { Metadata } from "next";
import { Suspense } from "react";
import { BusinessDetailView } from "@/components/businesses/BusinessDetailView";
import { PageHeader } from "@/components/shared/PageHeader";
import { TableSkeleton } from "@/components/shared/TableSkeleton";

export const metadata: Metadata = { title: "Business — Fortis" };

export default function BusinessDetailPage({ params }: PageProps<"/businesses/[businessId]">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Business" />
          <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
            <TableSkeleton rows={3} />
            <TableSkeleton rows={3} />
          </main>
        </>
      }
    >
      <BusinessDetailView params={params} />
    </Suspense>
  );
}
