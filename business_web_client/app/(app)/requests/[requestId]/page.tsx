import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiError } from "@/api/errors";
import { listBranches } from "@/api/businesses";
import { getServiceRequest } from "@/api/requests";
import { RequestDetailView } from "@/components/requests/RequestDetailView";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { RestrictedState } from "@/components/shared/RestrictedState";
import { Skeleton } from "@/components/ui/skeleton";
import { getAppContext } from "@/lib/auth/context";
import { whenAllowed } from "@/lib/forbidden";
import { orFallback } from "@/lib/safe";

export const metadata: Metadata = { title: "Request" };

export default function RequestPage({ params }: PageProps<"/requests/[requestId]">) {
  return (
    <>
      <PageHeader title="Request" description="Status, payment and review for one request." />
      <PageBody>
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <RequestDetail params={params} />
        </Suspense>
      </PageBody>
    </>
  );
}

async function RequestDetail({ params }: Pick<PageProps<"/requests/[requestId]">, "params">) {
  const { requestId } = await params;
  const { businessId } = await getAppContext();

  let result;
  try {
    result = await whenAllowed(getServiceRequest(businessId, requestId));
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
  if (!result.allowed) return <RestrictedState what="requests" />;

  const branches = await orFallback(listBranches(businessId), []);
  const branchNames = Object.fromEntries(branches.map((branch) => [branch.id, branch.name]));
  return <RequestDetailView request={result.data} branchNames={branchNames} />;
}
