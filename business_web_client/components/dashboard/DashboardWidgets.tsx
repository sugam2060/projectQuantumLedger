import Link from "next/link";
import type { ReactNode } from "react";
import { listBranches } from "@/api/businesses";
import { listInvitations, listMembers } from "@/api/team";
import { listTerminals } from "@/api/terminals";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { getAppContext } from "@/lib/auth/context";
import { formatDateTime } from "@/lib/format";
import { whenAllowed } from "@/lib/forbidden";
import { orFallback } from "@/lib/safe";

export function WidgetSkeleton() {
  return <Skeleton className="h-40 w-full" />;
}

function Panel({ title, href, linkLabel, children }: { title: string; href: string; linkLabel: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
      <header className="flex items-baseline justify-between gap-gutter-md">
        <h2 className="font-title text-title-lg text-light-primary">{title}</h2>
        <Link href={href} className="rounded-sm font-label text-label-md text-light-secondary hover:text-light-primary hover:underline">{linkLabel}</Link>
      </header>
      {children}
    </section>
  );
}

function Figure({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-mono text-mono-lg tabular-nums text-light-primary">{value}</span>
      <span className="font-body text-body-sm text-light-on-surface-variant">{label}</span>
    </div>
  );
}

export async function BranchesWidget() {
  const { businessId } = await getAppContext();
  const result = await whenAllowed(listBranches(businessId));
  if (!result.allowed) return null;
  const branches = result.data;
  return (
    <Panel title="Branches" href="/branches" linkLabel="All branches">
      <div className="grid grid-cols-2 gap-gutter-md">
        <Figure value={branches.length} label="Total" />
        <Figure value={branches.filter((branch) => branch.status === "active").length} label="Active" />
      </div>
      <ul className="flex flex-col divide-y divide-light-outline-variant">
        {branches.slice(0, 4).map((branch) => (
          <li key={branch.id} className="flex items-center justify-between gap-gutter-md py-gutter-sm">
            <Link href={`/branches/${branch.id}`} className="truncate font-label text-label-lg text-light-primary hover:underline">{branch.name}</Link>
            <StatusBadge status={branch.status} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export async function TeamWidget() {
  const { businessId, branchId } = await getAppContext();
  const [membersResult, invitations] = await Promise.all([
    whenAllowed(listMembers(businessId, branchId)),
    orFallback(listInvitations(businessId, branchId), []),
  ]);
  if (!membersResult.allowed) return null;
  const members = membersResult.data;
  const open = invitations.filter((invitation) => invitation.status === "open");
  return (
    <Panel title="Team" href="/team" linkLabel="Manage team">
      <div className="grid grid-cols-2 gap-gutter-md">
        <Figure value={members.length} label="Members" />
        <Figure value={open.length} label="Pending invitations" />
      </div>
      {open.length > 0 ? (
        <ul className="flex flex-col divide-y divide-light-outline-variant">
          {open.slice(0, 3).map((invitation) => (
            <li key={invitation.id} className="flex items-center justify-between gap-gutter-md py-gutter-sm">
              <span className="truncate font-mono text-mono-md">{invitation.email}</span>
              <span className="shrink-0 font-body text-body-sm text-light-on-surface-variant">Expires {formatDateTime(invitation.expiresAt)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-body text-body-sm text-light-on-surface-variant">No invitations are waiting for a reply.</p>
      )}
    </Panel>
  );
}

export async function TerminalsWidget() {
  const { businessId, branchId } = await getAppContext();
  // The terminal list is business-wide, so branch-limited members never see this widget.
  if (branchId) return null;
  const result = await whenAllowed(listTerminals(businessId));
  if (!result.allowed) return null;
  const page = result.data;
  const count = (status: string) => page.items.filter((terminal) => terminal.status === status).length;
  const waiting = page.items.filter((terminal) => terminal.status === "inactive");
  return (
    <Panel title="Terminals" href="/terminals" linkLabel="All terminals">
      <div className="grid grid-cols-3 gap-gutter-md">
        <Figure value={count("active")} label="Active" />
        <Figure value={count("maintenance")} label="Maintenance" />
        <Figure value={waiting.length} label="Awaiting activation" />
      </div>
      {waiting.length > 0 ? (
        <p className="rounded-md border border-light-warning bg-light-warning-container p-gutter-md font-body text-body-sm text-light-on-warning-container">
          {waiting.length === 1 ? `${waiting[0]?.name ?? "A terminal"} is` : `${waiting.length} terminals are`} waiting to be activated.{" "}
          <Link href="/terminals?status=inactive" className="font-label underline">Review</Link>
        </p>
      ) : null}
    </Panel>
  );
}
