import { whenAllowed } from "@/lib/forbidden";
import { Can } from "@/components/shared/Can";
import { Suspense } from "react";
import type { Metadata } from "next";
import { listBranches } from "@/api/businesses";
import { listInvitations, listRoles } from "@/api/team";
import { PageBody } from "@/components/shared/PageHeader";
import { RestrictedState } from "@/components/shared/RestrictedState";
import { TableSkeleton } from "@/components/shared/TableSkeleton";
import { InvitationsTable } from "@/components/team/InvitationsTable";
import { InviteDialog } from "@/components/team/InviteDialog";
import { getAppContext } from "@/lib/auth/context";
import { Permission } from "@/lib/permissions";
import { orFallback } from "@/lib/safe";

export const metadata: Metadata = { title: "Invitations" };

export default function InvitationsPage() {
  return (
    <PageBody>
      <Suspense fallback={<TableSkeleton columns={5} />}>
        <Invitations />
      </Suspense>
    </PageBody>
  );
}

async function Invitations() {
  const { businessId, branchId } = await getAppContext();

  const [result, roles, branches] = await Promise.all([
    whenAllowed(listInvitations(businessId, branchId)),
    orFallback(listRoles(businessId), []),
    orFallback(listBranches(businessId), []),
  ]);
  if (!result.allowed) return <RestrictedState what="invitations" />;
  const invitations = result.data;

  return (
    <>
      <Can permission={Permission.MEMBER_INVITE}>
        <div className="flex flex-col items-end gap-gutter-xs">
          <InviteDialog roles={roles} branches={branches} />
          {roles.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant">Inviting needs permission to read roles.</p>
          ) : null}
        </div>
      </Can>
      <InvitationsTable invitations={invitations} roles={roles} branches={branches} />
    </>
  );
}
