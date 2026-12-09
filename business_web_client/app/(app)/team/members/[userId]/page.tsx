import { whenAllowed } from "@/lib/forbidden";
import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApiError } from "@/api/errors";
import { listBranches } from "@/api/businesses";
import { getPermissionCatalogue } from "@/api/me";
import { getMember, listRoles } from "@/api/team";
import { PageBody } from "@/components/shared/PageHeader";
import { RestrictedState } from "@/components/shared/RestrictedState";
import { Skeleton } from "@/components/ui/skeleton";
import { MemberDetailView } from "@/components/team/MemberDetailView";
import { getAppContext } from "@/lib/auth/context";
import { orFallback } from "@/lib/safe";

export const metadata: Metadata = { title: "Member" };

export default function MemberPage({ params }: PageProps<"/team/members/[userId]">) {
  return (
    <PageBody>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Member params={params} />
      </Suspense>
    </PageBody>
  );
}

async function Member({ params }: Pick<PageProps<"/team/members/[userId]">, "params">) {
  const { userId } = await params;
  const { me, businessId, branchId } = await getAppContext();

  let result;
  try {
    result = await whenAllowed(getMember(businessId, branchId, userId));
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
  if (!result.allowed) return <RestrictedState what="members" />;
  const member = result.data;

  const [roles, branches, catalogue] = await Promise.all([
    orFallback(listRoles(businessId), []),
    orFallback(listBranches(businessId), []),
    orFallback(getPermissionCatalogue(), []),
  ]);

  return <MemberDetailView member={member} roles={roles} branches={branches} catalogue={catalogue} currentUserId={me.user.id} />;
}
