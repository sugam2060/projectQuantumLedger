import Link from "next/link";
import { MdOutlineDownload } from "react-icons/md";
import { getBusiness } from "@/api/platform-businesses";
import { BackLink } from "@/components/shared/BackLink";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionCard } from "@/components/shared/SectionCard";
import { Can } from "@/components/session/Can";
import { Button } from "@/components/ui/button";
import { notFoundOnMissing } from "@/lib/api-errors";
import { PlatformPermission } from "@/lib/auth/permissions";
import { businessLocation } from "@/lib/business-format";
import { formatNumber } from "@/lib/format";
import type { BusinessDetailResponse } from "@/types/businesses/api";
import { BranchesCard } from "./BranchesCard";
import { BusinessLogsDialog } from "./BusinessLogsDialog";
import { ActiveStatusBadge } from "./BusinessStatusBadge";
import { BusinessProfile } from "./BusinessProfile";
import { MembersTable } from "./MembersTable";

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-label text-label-sm text-light-on-surface-variant">{label}</span>
      <span className={`font-mono text-mono-md tabular-nums ${className ?? ""}`}>{value}</span>
    </div>
  );
}

export async function BusinessDetailView({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const detail = await getBusiness(businessId).catch((error: unknown): BusinessDetailResponse =>
    notFoundOnMissing(error),
  );
  const { business, branches, memberships } = detail;

  const location = businessLocation({
    city: business.addressDetails?.city,
    country: business.addressDetails?.country,
  });
  const shortId = business.id.slice(0, 8).toUpperCase();
  const subtitle = `${business.legalName} (${shortId}) · ${location}`;
  const terminalTotal = branches.reduce((sum, branch) => sum + (branch.terminalCounts?.total ?? 0), 0);

  return (
    <>
      <PageHeader
        title={business.displayName}
        subtitle="Inspect branch details and POS terminals per branch."
        actions={<ActiveStatusBadge isActive={business.isActive} />}
      />
      <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
        <div className="flex flex-col justify-between gap-gutter-md sm:flex-row sm:items-center">
          <BackLink href="/businesses">Back to businesses</BackLink>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Can permission={PlatformPermission.AUDIT_READ}>
              <BusinessLogsDialog
                businessId={business.id}
                businessName={business.displayName}
                subtitle={subtitle}
                trigger={
                  <Button type="button" variant="outline">
                    <MdOutlineDownload aria-hidden="true" className="size-[18px]" />
                    View &amp; export business logs
                  </Button>
                }
              />
            </Can>
            <Link
              href="/requests"
              className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary hover:underline"
            >
              New branches and terminals are provisioned from paid requests.
            </Link>
          </div>
        </div>

        <section className="grid grid-cols-1 gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg sm:grid-cols-4">
          <div className="flex flex-col gap-1 sm:col-span-2">
            <div className="flex items-baseline gap-gutter-sm">
              <h2 className="font-title text-title-lg text-light-primary">{business.displayName}</h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">{shortId}</span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {business.legalName} · {location}
            </p>
          </div>
          <Stat label="Branches" value={`${formatNumber(branches.length)} ${branches.length === 1 ? "branch" : "branches"}`} />
          <Stat label="Total terminals" value={`${formatNumber(terminalTotal)} terminals`} className="text-light-secondary" />
        </section>

        <BranchesCard businessId={business.id} businessName={business.displayName} businessSubtitle={subtitle} branches={branches} />
        <BusinessProfile business={business} />
        <SectionCard title="Members" description="Everyone with access to this business, including inactive accounts.">
          <MembersTable memberships={memberships} />
        </SectionCard>
      </main>
    </>
  );
}
