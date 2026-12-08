import { Suspense, type ReactNode } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { TeamTabs } from "@/components/team/TeamTabs";

export default function TeamLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PageHeader title="Team" description="People who work in this business, their roles, and what each role may do.">
        <Suspense fallback={<div className="h-11" aria-hidden="true" />}>
          <TeamTabs />
        </Suspense>
      </PageHeader>
      {children}
    </>
  );
}
