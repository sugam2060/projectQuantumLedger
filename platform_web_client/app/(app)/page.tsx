import type { Metadata } from "next";
import { Suspense } from "react";
import { ApiHealthChip } from "@/components/dashboard/ApiHealthChip";
import { DashboardMetrics } from "@/components/dashboard/DashboardMetrics";
import { PlatformModules } from "@/components/dashboard/PlatformModules";
import { RecentBusinesses } from "@/components/dashboard/RecentBusinesses";
import { PageHeader } from "@/components/shared/PageHeader";
import { TableSkeleton } from "@/components/shared/TableSkeleton";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Dashboard — Fortis" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Platform overview"
        subtitle="Businesses, branches and terminals across the platform, with what needs review."
        actions={
          <Suspense fallback={<Skeleton className="h-7 w-44 rounded-full" />}>
            <ApiHealthChip />
          </Suspense>
        }
      />
      <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
        <Suspense
          fallback={
            <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 xl:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-[132px] rounded-lg" />
              ))}
            </div>
          }
        >
          <DashboardMetrics />
        </Suspense>
        <div className="grid grid-cols-1 items-start gap-gutter-lg xl:grid-cols-12">
          <Suspense fallback={<div className="xl:col-span-7"><TableSkeleton rows={5} /></div>}>
            <RecentBusinesses />
          </Suspense>
          <PlatformModules />
        </div>
      </main>
    </>
  );
}
