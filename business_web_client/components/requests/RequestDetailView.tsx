import Link from "next/link";
import { MdOutlineArrowBack } from "react-icons/md";
import { PaymentStatusBadge, RequestStatusBadge } from "@/components/requests/RequestBadges";
import { RequestActions } from "@/components/requests/RequestActions";
import { formatDateTime, formatNpr } from "@/lib/format";
import { KIND_LABELS, parsePayload, type ParsedPayload } from "@/lib/requests";
import type { ServiceRequest } from "@/types/shared/api";

const mono = "font-mono text-mono-md break-all";

function PayloadSummary({ payload, branchNames }: { payload: ParsedPayload | null; branchNames: Record<string, string> }) {
  if (!payload) return <p className="font-body text-body-md text-light-on-surface-variant">The details of this request are not available.</p>;
  const names = (list: string[]) => (
    <ul className="flex flex-col gap-0.5">{list.map((name) => <li key={name}>{name}</li>)}</ul>
  );
  const branchLabel = (id: string) => branchNames[id] ?? <span className={mono}>{id}</span>;
  switch (payload.kind) {
    case "branch_create": {
      const { branch } = payload.value;
      return (
        <dl className="grid grid-cols-[auto_1fr] gap-x-gutter-lg gap-y-gutter-sm font-body text-body-md">
          <dt className="text-light-on-surface-variant">Branch</dt>
          <dd>{branch.name} <span className="font-mono text-mono-sm">({branch.code})</span></dd>
          <dt className="text-light-on-surface-variant">Address</dt>
          <dd>{branch.address || "–"}</dd>
          <dt className="text-light-on-surface-variant">Contact</dt>
          <dd className="font-mono text-mono-md">{branch.contactNumber || "–"}</dd>
          <dt className="text-light-on-surface-variant">Terminals</dt>
          <dd>{names(branch.terminalNames)}</dd>
        </dl>
      );
    }
    case "terminal_create":
      return (
        <dl className="grid grid-cols-[auto_1fr] gap-x-gutter-lg gap-y-gutter-sm font-body text-body-md">
          <dt className="text-light-on-surface-variant">Branch</dt>
          <dd>{branchLabel(payload.value.branchId)}</dd>
          <dt className="text-light-on-surface-variant">Terminals</dt>
          <dd>{names(payload.value.terminalNames)}</dd>
        </dl>
      );
    case "terminal_revoke":
      return (
        <dl className="grid grid-cols-[auto_1fr] gap-x-gutter-lg gap-y-gutter-sm font-body text-body-md">
          <dt className="text-light-on-surface-variant">Terminal</dt>
          <dd className={mono}>{payload.value.terminalId}</dd>
          <dt className="text-light-on-surface-variant">Reason</dt>
          <dd className="whitespace-pre-wrap break-words">{payload.value.reason}</dd>
        </dl>
      );
    case "branch_revoke":
      return (
        <dl className="grid grid-cols-[auto_1fr] gap-x-gutter-lg gap-y-gutter-sm font-body text-body-md">
          <dt className="text-light-on-surface-variant">Branch</dt>
          <dd>{branchLabel(payload.value.branchId)}</dd>
          <dt className="text-light-on-surface-variant">Reason</dt>
          <dd className="whitespace-pre-wrap break-words">{payload.value.reason}</dd>
        </dl>
      );
  }
}

const card = "rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg";

export function RequestDetailView({ request, branchNames }: { request: ServiceRequest; branchNames: Record<string, string> }) {
  const payable = request.status === "awaiting_payment";
  return (
    <>
      <Link href="/requests" className="inline-flex w-fit items-center gap-1.5 rounded-sm font-label text-label-md text-light-secondary hover:text-light-primary hover:underline">
        <MdOutlineArrowBack aria-hidden="true" className="size-4" />
        All requests
      </Link>

      <div className="flex flex-wrap items-center gap-gutter-md">
        <h2 className="font-headline text-headline-sm text-light-primary">{KIND_LABELS[request.kind]}</h2>
        <RequestStatusBadge status={request.status} />
        <PaymentStatusBadge status={request.paymentStatus} />
      </div>

      <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-3">
        <section aria-labelledby="request-details" className={`${card} lg:col-span-2`}>
          <h3 id="request-details" className="mb-gutter-md font-title text-title-md text-light-primary">What you asked for</h3>
          <PayloadSummary payload={parsePayload(request)} branchNames={branchNames} />
        </section>

        <section aria-labelledby="request-payment" className={`${card} flex flex-col gap-gutter-md`}>
          <h3 id="request-payment" className="font-title text-title-md text-light-primary">Payment</h3>
          <p className="font-mono text-headline-sm tabular-nums text-light-primary">{formatNpr(request.amountPaisa)}</p>
          {payable ? (
            <>
              <p className="font-body text-body-sm text-pretty text-light-on-surface-variant">
                Provisioning happens after the payment is verified and the Fortis team has reviewed the request.
              </p>
              <RequestActions requestId={request.id} amountPaisa={request.amountPaisa} />
            </>
          ) : null}
        </section>

        <section aria-labelledby="request-timeline" className={`${card} lg:col-span-3`}>
          <h3 id="request-timeline" className="mb-gutter-md font-title text-title-md text-light-primary">History</h3>
          <dl className="grid grid-cols-[auto_1fr] gap-x-gutter-lg gap-y-gutter-sm font-body text-body-md">
            <dt className="text-light-on-surface-variant">Requested by</dt>
            <dd>{request.requestedBy?.name ?? "–"}</dd>
            <dt className="text-light-on-surface-variant">Created</dt>
            <dd>{formatDateTime(request.createdAt)}</dd>
            <dt className="text-light-on-surface-variant">Updated</dt>
            <dd>{formatDateTime(request.updatedAt)}</dd>
            <dt className="text-light-on-surface-variant">Reviewed</dt>
            <dd>{request.reviewedAt ? formatDateTime(request.reviewedAt) : "Not reviewed yet"}</dd>
          </dl>
          {request.reviewNotes ? (
            <div className="mt-gutter-md rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md">
              <p className="font-label text-label-lg text-light-primary">Review note</p>
              <p className="mt-1 whitespace-pre-wrap break-words font-body text-body-md text-light-on-surface">{request.reviewNotes}</p>
            </div>
          ) : null}
        </section>
      </div>
    </>
  );
}
