import Link from "next/link";
import type { ReactNode } from "react";
import { MdOutlineOpenInNew } from "react-icons/md";
import { getBusinessRequest } from "@/api/platform-business-requests";
import { BackLink } from "@/components/shared/BackLink";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionCard } from "@/components/shared/SectionCard";
import { notFoundOnMissing } from "@/lib/api-errors";
import { formatDate } from "@/lib/format";
import { Can } from "@/components/session/Can";
import { PlatformPermission } from "@/lib/auth/permissions";
import type { BusinessRequestDetail } from "@/types/businesses/requests";
import { ApproveRequestDialog } from "./ApproveRequestDialog";
import { RejectRequestDialog } from "./RejectRequestDialog";
import { RequestStatusBadge } from "./RequestStatusBadge";

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="font-label text-label-md text-light-on-surface-variant">{label}</dt>
      <dd className="font-body text-body-md break-words text-light-on-surface">{children}</dd>
    </div>
  );
}

const DOCUMENTS = [
  { key: "panCardFront", label: "PAN card, front" },
  { key: "panCardBack", label: "PAN card, back" },
  { key: "businessRegistrationCertificate", label: "Business registration certificate" },
] as const;

export async function RequestDetailView({ params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;
  const request = await getBusinessRequest(requestId).catch((error: unknown): BusinessRequestDetail =>
    notFoundOnMissing(error),
  );

  const address = request.address
    ? [request.address.addressLine1, request.address.addressLine2, request.address.city, request.address.postalCode, request.address.country]
        .filter(Boolean)
        .join(", ")
    : "";
  const pending = request.status === "pending";

  return (
    <>
      <PageHeader
        title={request.displayName}
        subtitle={request.legalName}
        actions={
          <>
            <RequestStatusBadge status={request.status} />
            {pending ? (
              <>
                <Can permission={PlatformPermission.BUSINESS_REQUEST_REVIEW}>
                  <RejectRequestDialog requestId={request.id} businessName={request.displayName} />
                </Can>
                <Can permission={PlatformPermission.BUSINESS_PROVISION}>
                  <ApproveRequestDialog
                    requestId={request.id}
                    businessName={request.displayName}
                    contactEmail={request.primaryContactEmail}
                  />
                </Can>
              </>
            ) : null}
          </>
        }
      />
      <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
        <BackLink href="/businesses?view=requests">All requests</BackLink>

        <SectionCard title="Application">
          <dl className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 xl:grid-cols-3">
            <Detail label="Contact person">{request.primaryContactName}</Detail>
            <Detail label="Contact email">{request.primaryContactEmail}</Detail>
            <Detail label="Contact phone">
              <span className="font-mono text-mono-md">{request.primaryContactPhone}</span>
            </Detail>
            <Detail label="Address">{address || "—"}</Detail>
            <Detail label="Submitted">{formatDate(request.createdAt)}</Detail>
            {request.status !== "pending" ? <Detail label="Reviewed">{formatDate(request.reviewedAt)}</Detail> : null}
          </dl>
          {request.reviewNotes ? (
            <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md">
              <p className="font-label text-label-md text-light-on-surface-variant">Review note</p>
              <p className="font-body text-body-md whitespace-pre-wrap text-light-on-surface">{request.reviewNotes}</p>
            </div>
          ) : null}
          {request.provisionedBusinessId ? (
            <Link
              href={`/businesses/${request.provisionedBusinessId}`}
              className="w-fit font-label text-label-md text-light-secondary hover:text-light-primary hover:underline"
            >
              Open the business created from this request
            </Link>
          ) : null}
        </SectionCard>

        <SectionCard title="Documents" description="Check these against the details above before approving. Each opens in a new tab.">
          <ul className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-3">
            {DOCUMENTS.map(({ key, label }) => {
              const url = request.documents[key];
              return (
                <li key={key}>
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-md font-label text-label-md text-light-primary outline-none hover:bg-light-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                    >
                      {label}
                      <MdOutlineOpenInNew aria-hidden="true" className="size-4 shrink-0" />
                    </a>
                  ) : (
                    <span className="flex rounded-md border border-dashed border-light-outline-variant px-gutter-md py-gutter-md font-body text-body-sm text-light-on-surface-variant">
                      {label}: not uploaded
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </SectionCard>
      </main>
    </>
  );
}
