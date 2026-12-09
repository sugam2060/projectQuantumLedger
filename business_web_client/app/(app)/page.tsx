import { Suspense } from "react";
import type { Metadata } from "next";
import { BranchesWidget, TeamWidget, TerminalsWidget, WidgetSkeleton } from "@/components/dashboard/DashboardWidgets";
import { Greeting } from "@/components/dashboard/Greeting";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";

export const metadata: Metadata = { title: "Overview" };

export default function DashboardPage() {
  return (
    <>
      <Suspense fallback={<PageHeader title="Overview" description="Your business at a glance." />}>
        <Greeting />
      </Suspense>
      <PageBody>
        <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-2">
          <Suspense fallback={<WidgetSkeleton />}><BranchesWidget /></Suspense>
          <Suspense fallback={<WidgetSkeleton />}><TeamWidget /></Suspense>
          <Suspense fallback={<WidgetSkeleton />}><TerminalsWidget /></Suspense>
        </div>
      </PageBody>
    </>
  );
}
