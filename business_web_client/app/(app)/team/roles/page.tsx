import { whenAllowed } from "@/lib/forbidden";
import { Suspense } from "react";
import type { Metadata } from "next";
import { listBranches } from "@/api/businesses";
import { getPermissionCatalogue } from "@/api/me";
import { listRoles } from "@/api/team";
import { PageBody } from "@/components/shared/PageHeader";
import { RestrictedState } from "@/components/shared/RestrictedState";
import { TableSkeleton } from "@/components/shared/TableSkeleton";
import { RolesTable } from "@/components/team/RolesTable";
import { getAppContext } from "@/lib/auth/context";
import { orFallback } from "@/lib/safe";

export const metadata: Metadata = { title: "Roles" };

export default function RolesPage() {
  return (
    <PageBody>
      <Suspense fallback={<TableSkeleton columns={4} />}>
        <Roles />
      </Suspense>
    </PageBody>
  );
}

async function Roles() {
  const { businessId } = await getAppContext();

  const [result, catalogue, branches] = await Promise.all([
    whenAllowed(listRoles(businessId)),
    orFallback(getPermissionCatalogue(), []),
    orFallback(listBranches(businessId), []),
  ]);
  if (!result.allowed) return <RestrictedState what="roles" />;
  return <RolesTable roles={result.data} catalogue={catalogue} branches={branches} />;
}
