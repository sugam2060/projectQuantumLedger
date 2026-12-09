import type { Metadata } from "next";
import { Suspense } from "react";
import { ServiceRequestsList } from "@/components/requests/ServiceRequestsList";
import { PageHeader } from "@/components/shared/PageHeader";
import { TableSkeleton } from "@/components/shared/TableSkeleton";

export const metadata: Metadata = { title: "Requests — Fortis" };

export default function RequestsPage({ searchParams }: PageProps<"/requests">) {
  return (
    <>
      <PageHeader
        title="Requests"
        subtitle="Branch and terminal requests from businesses. Provision them once payment is verified."
      />
      <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
        <Suspense fallback={<TableSkeleton />}>
          <ServiceRequestsList searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
