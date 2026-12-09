import { whenAllowed } from "@/lib/forbidden";
import { Suspense } from "react";
import type { Metadata } from "next";
import { listBranches } from "@/api/businesses";
import { BranchesTable } from "@/components/branches/BranchesTable";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { RestrictedState } from "@/components/shared/RestrictedState";
import { TableSkeleton } from "@/components/shared/TableSkeleton";
import { getAppContext } from "@/lib/auth/context";

export const metadata: Metadata = { title: "Branches" };

export default function BranchesPage() {
  return (
    <>
      <PageHeader title="Branches" description="Locations where your business sells. Branches are created by the Fortis team." />
      <PageBody>
        <Suspense fallback={<TableSkeleton columns={6} />}>
          <Branches />
        </Suspense>
      </PageBody>
    </>
  );
}

async function Branches() {
  const { businessId } = await getAppContext();
  const result = await whenAllowed(listBranches(businessId));
  if (!result.allowed) return <RestrictedState what="branches" />;
  return <BranchesTable branches={result.data} />;
}
