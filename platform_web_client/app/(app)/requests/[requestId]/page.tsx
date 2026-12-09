import type { Metadata } from "next";
import { Suspense } from "react";
import { ServiceRequestDetailView } from "@/components/requests/ServiceRequestDetailView";
import { PageHeader } from "@/components/shared/PageHeader";
import { TableSkeleton } from "@/components/shared/TableSkeleton";

export const metadata: Metadata = { title: "Request — Fortis" };

export default function RequestPage({ params }: PageProps<"/requests/[requestId]">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Request" />
          <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
            <TableSkeleton rows={3} />
          </main>
        </>
      }
    >
      <ServiceRequestDetailView params={params} />
    </Suspense>
  );
}
