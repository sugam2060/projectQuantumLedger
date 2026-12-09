import Link from "next/link";
import { MdOutlineArrowBack } from "react-icons/md";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { buttonVariants } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { RequestBranchRevocation } from "@/components/requests/RequestBranchRevocation";
import { Can } from "@/components/shared/Can";
import { Permission } from "@/lib/permissions";
import type { BranchDetail } from "@/types/shared/api";

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dd className="font-mono text-mono-lg tabular-nums text-light-primary">{value}</dd>
      <dt className="font-body text-body-sm text-light-on-surface-variant">{label}</dt>
    </div>
  );
}

export function BranchDetailView({ detail }: { detail: BranchDetail }) {
  const { branch, summary } = detail;
  return (
    <>
      <Link href="/branches" className="inline-flex w-fit items-center gap-1.5 rounded-sm font-label text-label-md text-light-secondary hover:text-light-primary hover:underline">
        <MdOutlineArrowBack aria-hidden="true" className="size-4" />
        All branches
      </Link>

      <div className="flex flex-wrap items-center gap-gutter-md">
        <h2 className="font-headline text-headline-sm text-light-primary">{branch.name}</h2>
        <span className="rounded-sm border border-light-outline-variant px-2 py-0.5 font-mono text-mono-sm">{branch.code}</span>
        <StatusBadge status={branch.status} />
      </div>

      <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-3">
        <section aria-labelledby="branch-profile" className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg lg:col-span-1">
          <h3 id="branch-profile" className="mb-gutter-md font-title text-title-md text-light-primary">Details</h3>
          <dl className="grid grid-cols-[auto_1fr] gap-x-gutter-lg gap-y-gutter-sm font-body text-body-md">
            <dt className="text-light-on-surface-variant">Address</dt>
            <dd>{branch.address ?? "–"}</dd>
            <dt className="text-light-on-surface-variant">Contact</dt>
            <dd className="font-mono text-mono-md">{branch.contactNumber ?? "–"}</dd>
            <dt className="text-light-on-surface-variant">Created</dt>
            <dd>{formatDateTime(branch.createdAt)}</dd>
            <dt className="text-light-on-surface-variant">Updated</dt>
            <dd>{formatDateTime(branch.updatedAt)}</dd>
          </dl>
        </section>

        <section aria-labelledby="branch-terminals" className="flex flex-col justify-between gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
          <div className="flex flex-col gap-gutter-md">
            <h3 id="branch-terminals" className="font-title text-title-md text-light-primary">Terminals</h3>
            <dl className="grid grid-cols-4 gap-gutter-md">
              <Count label="Total" value={summary.terminals.total} />
              <Count label="Active" value={summary.terminals.active} />
              <Count label="Inactive" value={summary.terminals.inactive} />
              <Count label="Maintenance" value={summary.terminals.maintenance} />
            </dl>
          </div>
          <Can permission={Permission.TERMINAL_READ}>
            <Link href={`/terminals?branchId=${branch.id}`} className={buttonVariants({ variant: "outline", className: "w-fit" })}>View terminals</Link>
          </Can>
        </section>

        <section aria-labelledby="branch-members" className="flex flex-col justify-between gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
          <div className="flex flex-col gap-gutter-md">
            <h3 id="branch-members" className="font-title text-title-md text-light-primary">Staff assigned here</h3>
            <dl className="grid grid-cols-3 gap-gutter-md">
              <Count label="Total" value={summary.members.total} />
              <Count label="Active" value={summary.members.active} />
              <Count label="Inactive" value={summary.members.inactive} />
            </dl>
            <p className="font-body text-body-sm text-light-on-surface-variant">Business-wide members are not counted here.</p>
          </div>
          <Can permission={Permission.MEMBER_READ}>
            <Link href="/team" className={buttonVariants({ variant: "outline", className: "w-fit" })}>Open team</Link>
          </Can>
        </section>
      </div>

      {branch.status === "active" ? (
        <section aria-labelledby="branch-revoke" className="flex flex-col gap-gutter-sm rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
          <h3 id="branch-revoke" className="font-title text-title-md text-light-primary">Close this branch</h3>
          <p className="max-w-[60ch] font-body text-body-sm text-light-on-surface-variant">Branches are revoked by the Fortis team after review. Submit a request with the reason.</p>
          <RequestBranchRevocation branchId={branch.id} branchName={branch.name} />
        </section>
      ) : null}
    </>
  );
}
