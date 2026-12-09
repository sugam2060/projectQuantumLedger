import type { Metadata } from "next";
import { Suspense } from "react";
import { BusinessesContent } from "@/components/businesses/BusinessesContent";
import { PageHeader } from "@/components/shared/PageHeader";
import { TableSkeleton } from "@/components/shared/TableSkeleton";

export const metadata: Metadata = { title: "Businesses — Fortis" };

export default function BusinessesPage({ searchParams }: PageProps<"/businesses">) {
  return (
    <>
      <PageHeader
        title="Businesses"
        subtitle="Inspect all active and requested businesses, branch/terminal counts, and export business logs."
      />
      <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
        <Suspense fallback={<TableSkeleton />}>
          <BusinessesContent searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
