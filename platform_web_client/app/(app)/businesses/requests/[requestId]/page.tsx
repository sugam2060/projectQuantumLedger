import type { Metadata } from "next";
import { Suspense } from "react";
import { RequestDetailView } from "@/components/businesses/RequestDetailView";
import { PageHeader } from "@/components/shared/PageHeader";
import { TableSkeleton } from "@/components/shared/TableSkeleton";

export const metadata: Metadata = { title: "Business request — Fortis" };

export default function BusinessRequestPage({ params }: PageProps<"/businesses/requests/[requestId]">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Business request" />
          <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
            <TableSkeleton rows={3} />
          </main>
        </>
      }
    >
      <RequestDetailView params={params} />
    </Suspense>
  );
}
