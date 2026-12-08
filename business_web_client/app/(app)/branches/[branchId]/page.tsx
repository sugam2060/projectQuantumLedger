import { whenAllowed } from "@/lib/forbidden";
import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiError } from "@/api/errors";
import { getBranch } from "@/api/businesses";
import { BranchDetailView } from "@/components/branches/BranchDetailView";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { RestrictedState } from "@/components/shared/RestrictedState";
import { Skeleton } from "@/components/ui/skeleton";
import { getAppContext } from "@/lib/auth/context";

export const metadata: Metadata = { title: "Branch" };

export default function BranchPage({ params }: PageProps<"/branches/[branchId]">) {
  return (
    <>
      <PageHeader title="Branch" description="Profile, terminals and staff for one location." />
      <PageBody>
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <Branch params={params} />
        </Suspense>
      </PageBody>
    </>
  );
}

async function Branch({ params }: Pick<PageProps<"/branches/[branchId]">, "params">) {
  const { branchId } = await params;
  const { businessId } = await getAppContext();

  let result;
  try {
    result = await whenAllowed(getBranch(businessId, branchId));
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
  if (!result.allowed) return <RestrictedState what="branches" />;
  return <BranchDetailView detail={result.data} />;
}
