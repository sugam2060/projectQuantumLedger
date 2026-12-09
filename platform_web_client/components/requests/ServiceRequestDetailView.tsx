import Link from "next/link";
import type { ReactNode } from "react";
import { getServiceRequest } from "@/api/platform-service-requests";
import { Can } from "@/components/session/Can";
import { BackLink } from "@/components/shared/BackLink";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionCard } from "@/components/shared/SectionCard";
import { notFoundOnMissing } from "@/lib/api-errors";
import { PlatformPermission } from "@/lib/auth/permissions";
import { formatDate, formatNpr } from "@/lib/format";
import { KIND_LABELS, OPEN_STATUSES, parsePayload, type ServiceRequest } from "@/types/requests/api";
import { PaymentBadge, ServiceRequestStatusBadge } from "./ServiceRequestBadges";
import { ConfirmRequestActionDialog, RejectServiceRequestDialog } from "./ServiceRequestActions";
import { isRevokeKind } from "./request-summary";

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="font-label text-label-md text-light-on-surface-variant">{label}</dt>
      <dd className="font-body text-body-md break-words text-light-on-surface">{children}</dd>
    </div>
  );
}

function NameList({ names }: { names: string[] }) {
  if (names.length === 0) return <span className="text-light-on-surface-variant">None</span>;
  return (
    <ul className="flex list-disc flex-col gap-0.5 pl-gutter-md">
      {names.map((name, index) => (
        <li key={`${name}-${index}`}>{name}</li>
      ))}
    </ul>
  );
}

function PayloadDetails({ request }: { request: ServiceRequest }) {
  const parsed = parsePayload(request);
  if (!parsed) {
    return <p className="font-body text-body-sm text-light-on-surface-variant">The request details are in a format this app does not recognise.</p>;
  }
  switch (parsed.kind) {
    case "branch_create": {
      const { branch } = parsed.payload;
      return (
        <dl className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 xl:grid-cols-3">
          <Detail label="Branch name">{branch.name}</Detail>
          <Detail label="Branch code">
            <span className="font-mono text-mono-md">{branch.code}</span>
          </Detail>
          <Detail label="Address">{branch.address || "—"}</Detail>
          <Detail label="Contact number">{branch.contactNumber || "—"}</Detail>
          <Detail label={`Terminals (${branch.terminalNames.length})`}>
            <NameList names={branch.terminalNames} />
          </Detail>
        </dl>
      );
    }
    case "terminal_create":
      return (
        <dl className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <Detail label="Branch">{parsed.payload.branchName ?? parsed.payload.branchId}</Detail>
          <Detail label={`Terminals (${parsed.payload.terminalNames.length})`}>
            <NameList names={parsed.payload.terminalNames} />
          </Detail>
        </dl>
      );
    case "terminal_revoke":
      return (
        <dl className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <Detail label="Terminal">{parsed.payload.terminalName ?? parsed.payload.terminalId}</Detail>
          <Detail label="Reason">
            <span className="whitespace-pre-wrap">{parsed.payload.reason}</span>
          </Detail>
        </dl>
      );
    case "branch_revoke":
      return (
        <dl className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <Detail label="Branch">{parsed.payload.branchName ?? parsed.payload.branchId}</Detail>
          <Detail label="Reason">
            <span className="whitespace-pre-wrap">{parsed.payload.reason}</span>
          </Detail>
        </dl>
      );
  }
}

export async function ServiceRequestDetailView({ params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;
  const request = await getServiceRequest(requestId).catch((error: unknown): ServiceRequest => notFoundOnMissing(error));

  const open = OPEN_STATUSES.includes(request.status);
  const revoke = isRevokeKind(request.kind);
  const verified = request.paymentStatus === "paid" && request.status === "paid";
  const provisionPermission =
    request.kind === "branch_create" ? PlatformPermission.BRANCH_CREATE : PlatformPermission.TERMINAL_CREATE;

  return (
    <>
      <PageHeader
        title={KIND_LABELS[request.kind]}
        subtitle={`${request.businessName} · ${formatNpr(request.amountPaisa)}`}
        actions={
          <>
            <ServiceRequestStatusBadge status={request.status} />
            {open ? (
              <>
                <Can permission={PlatformPermission.REQUEST_REVIEW}>
                  <RejectServiceRequestDialog requestId={request.id} businessName={request.businessName} />
                </Can>
                {revoke ? (
                  <Can permission={PlatformPermission.REQUEST_REVIEW}>
                    <ConfirmRequestActionDialog
                      requestId={request.id}
                      requestKind={request.kind}
                      action="approve-revoke"
                      businessName={request.businessName}
                    />
                  </Can>
                ) : (
                  <Can permission={provisionPermission}>
                    <ConfirmRequestActionDialog
                      requestId={request.id}
                      requestKind={request.kind}
                      action="provision"
                      businessName={request.businessName}
                      disabledReason={verified ? undefined : "Payment not verified yet"}
                    />
                  </Can>
                )}
              </>
            ) : null}
          </>
        }
      />
      <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
        <BackLink href="/requests">All requests</BackLink>

        <SectionCard title="Request">
          <PayloadDetails request={request} />
        </SectionCard>

        <SectionCard title="Payment and status">
          <dl className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 xl:grid-cols-3">
            <Detail label="Business">
              <Link
                href={`/businesses/${request.businessId}`}
                className="font-label text-label-md text-light-secondary hover:text-light-primary hover:underline"
              >
                {request.businessName}
              </Link>
            </Detail>
            <Detail label="Amount">
              <span className="font-mono text-mono-md tabular-nums">{formatNpr(request.amountPaisa)}</span>
            </Detail>
            <Detail label="Payment">
              <PaymentBadge status={request.paymentStatus} />
            </Detail>
            <Detail label="Paid on">{formatDate(request.paidAt)}</Detail>
            <Detail label="Requested by">{request.requestedBy?.name ?? "—"}</Detail>
            <Detail label="Submitted">{formatDate(request.createdAt)}</Detail>
            {request.reviewedAt ? <Detail label="Reviewed">{formatDate(request.reviewedAt)}</Detail> : null}
          </dl>
          {request.reviewNotes ? (
            <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md">
              <p className="font-label text-label-md text-light-on-surface-variant">Review note</p>
              <p className="font-body text-body-md whitespace-pre-wrap text-light-on-surface">{request.reviewNotes}</p>
            </div>
          ) : null}
        </SectionCard>
      </main>
    </>
  );
}
