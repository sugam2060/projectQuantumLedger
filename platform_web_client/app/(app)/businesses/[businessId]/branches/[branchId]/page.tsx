import type { Metadata } from "next";
import { Suspense } from "react";
import { BranchDetailView } from "@/components/businesses/BranchDetailView";
import { PageHeader } from "@/components/shared/PageHeader";
import { TableSkeleton } from "@/components/shared/TableSkeleton";

export const metadata: Metadata = { title: "Branch — Fortis" };

export default function BranchDetailPage({
  params,
}: PageProps<"/businesses/[businessId]/branches/[branchId]">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Branch" />
          <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
            <TableSkeleton rows={3} />
          </main>
        </>
      }
    >
      <BranchDetailView params={params} />
    </Suspense>
  );
}
