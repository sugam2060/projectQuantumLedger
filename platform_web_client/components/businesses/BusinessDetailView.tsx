import { getBusiness } from "@/api/platform-businesses";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionCard } from "@/components/shared/SectionCard";
import { notFoundOnMissing } from "@/lib/api-errors";
import { Can } from "@/components/session/Can";
import { PlatformPermission } from "@/lib/auth/permissions";
import type { BusinessDetailResponse } from "@/types/businesses/api";
import { AddBranchDialog } from "./AddBranchDialog";
import { BranchesTable } from "./BranchesTable";
import { ActiveStatusBadge } from "./BusinessStatusBadge";
import { BusinessProfile } from "./BusinessProfile";
import { MembersTable } from "./MembersTable";
import { BackLink } from "@/components/shared/BackLink";

export async function BusinessDetailView({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const detail = await getBusiness(businessId).catch((error: unknown): BusinessDetailResponse =>
    notFoundOnMissing(error),
  );
  const { business, branches, memberships } = detail;

  return (
    <>
      <PageHeader
        title={business.displayName}
        subtitle={business.legalName}
        actions={<ActiveStatusBadge isActive={business.isActive} />}
      />
      <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
        <BackLink href="/businesses">All businesses</BackLink>
        <BusinessProfile business={business} />
        <SectionCard
          title="Branches"
          description={`${branches.length} ${branches.length === 1 ? "branch" : "branches"} across this business.`}
          action={
            <Can permission={PlatformPermission.BRANCH_CREATE}>
              <AddBranchDialog businessId={business.id} />
            </Can>
          }
        >
          <BranchesTable businessId={business.id} branches={branches} />
        </SectionCard>
        <SectionCard title="Members" description="Everyone with access to this business, including inactive accounts.">
          <MembersTable memberships={memberships} />
        </SectionCard>
      </main>
    </>
  );
}
