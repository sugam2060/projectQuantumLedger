import { whenAllowed } from "@/lib/forbidden";
import { Suspense } from "react";
import type { Metadata } from "next";
import { listBranches } from "@/api/businesses";
import { listMembers } from "@/api/team";
import { PageBody } from "@/components/shared/PageHeader";
import { RestrictedState } from "@/components/shared/RestrictedState";
import { TableSkeleton } from "@/components/shared/TableSkeleton";
import { MembersTable } from "@/components/team/MembersTable";
import { getAppContext } from "@/lib/auth/context";
import { orFallback } from "@/lib/safe";

export const metadata: Metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <PageBody>
      <Suspense fallback={<TableSkeleton columns={4} />}>
        <Members />
      </Suspense>
    </PageBody>
  );
}

async function Members() {
  const { me, businessId, branchId } = await getAppContext();

  const [result, branches] = await Promise.all([
    whenAllowed(listMembers(businessId, branchId)),
    orFallback(listBranches(businessId), []),
  ]);
  if (!result.allowed) return <RestrictedState what="the team" />;
  return <MembersTable members={result.data} branches={branches} currentUserId={me.user.id} />;
}
