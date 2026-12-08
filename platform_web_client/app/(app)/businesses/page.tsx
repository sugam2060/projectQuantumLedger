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
        subtitle="Every organization on the platform, plus the requests waiting for review."
      />
      <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
        <Suspense fallback={<TableSkeleton />}>
          <BusinessesContent searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
