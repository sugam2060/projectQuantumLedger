import { getBranch } from "@/api/platform-businesses";
import { BackLink } from "@/components/shared/BackLink";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionCard } from "@/components/shared/SectionCard";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { notFoundOnMissing } from "@/lib/api-errors";
import type { BranchDetailResponse, TerminalStatus } from "@/types/businesses/api";
import { ActiveStatusBadge } from "./BusinessStatusBadge";

const TERMINAL_BADGE: Record<TerminalStatus, { label: string; variant: "success" | "neutral" | "warning" }> = {
  active: { label: "Active", variant: "success" },
  inactive: { label: "Not activated", variant: "neutral" },
  maintenance: { label: "Maintenance", variant: "warning" },
  revoked: { label: "Revoked", variant: "neutral" },
};

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm">
      <dt className="font-label text-label-md text-light-on-surface-variant">{label}</dt>
      <dd className="font-mono text-mono-lg text-light-primary tabular-nums">{value}</dd>
    </div>
  );
}

type BranchDetailViewProps = { params: Promise<{ businessId: string; branchId: string }> };

export async function BranchDetailView({ params }: BranchDetailViewProps) {
  const { businessId, branchId } = await params;
  const detail = await getBranch(businessId, branchId).catch((error: unknown): BranchDetailResponse =>
    notFoundOnMissing(error),
  );
  const { branch, terminals, terminalCounts, activeEmployees } = detail;

  return (
    <>
      <PageHeader
        title={branch.name}
        subtitle={[branch.code, branch.address].filter(Boolean).join(" · ")}
        actions={<ActiveStatusBadge isActive={branch.isActive} />}
      />
      <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
        <BackLink href={`/businesses/${businessId}`}>Back to business</BackLink>

        <dl className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
          <Count label="Terminals" value={terminalCounts.total} />
          <Count label="Active" value={terminalCounts.active} />
          <Count label="Not activated" value={terminalCounts.inactive} />
          <Count label="Active staff" value={detail.activeEmployeeCount} />
        </dl>

        <SectionCard title="Terminals" description="Activation codes are emailed to the owner and are not shown here.">
          {terminals.length === 0 ? (
            <EmptyState title="No terminals" message="This branch has no terminals yet." />
          ) : (
            <div className="overflow-hidden rounded-md border border-light-outline-variant">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col">Terminal</TableHead>
                    <TableHead scope="col">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {terminals.map((terminal) => {
                    const badge = TERMINAL_BADGE[terminal.status] ?? TERMINAL_BADGE.inactive;
                    return (
                      <TableRow key={terminal.id}>
                        <TableCell className="font-label text-label-lg text-light-on-surface">{terminal.name}</TableCell>
                        <TableCell>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Active staff" description="Members assigned to this branch, plus business-wide members.">
          {activeEmployees.length === 0 ? (
            <EmptyState title="No active staff" message="Nobody has been assigned to this branch yet." />
          ) : (
            <div className="overflow-hidden rounded-md border border-light-outline-variant">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col">Member</TableHead>
                    <TableHead scope="col">Role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeEmployees.map((employee) => (
                    <TableRow key={employee.membershipId}>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-light-on-surface">
                            {employee.user?.name ?? "Unknown user"}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {employee.user?.email ?? "—"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {employee.isOwner ? (
                          <Badge variant="info">Owner</Badge>
                        ) : (
                          <span className="font-body text-body-md text-light-on-surface">
                            {employee.role?.name ?? "No role"}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </SectionCard>
      </main>
    </>
  );
}
