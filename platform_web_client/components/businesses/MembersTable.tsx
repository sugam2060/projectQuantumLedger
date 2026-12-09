import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { MembershipSummary } from "@/types/businesses/api";
import { ActiveStatusBadge } from "./BusinessStatusBadge";

export function MembersTable({ memberships }: { memberships: MembershipSummary[] }) {
  if (memberships.length === 0) {
    return (
      <EmptyState
        title="No members yet"
        message="The owner appears here after they accept the invitation and register."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-light-outline-variant">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col">Member</TableHead>
            <TableHead scope="col">Role</TableHead>
            <TableHead scope="col">Branch</TableHead>
            <TableHead scope="col">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {memberships.map((membership) => (
            <TableRow key={membership.id}>
              <TableCell>
                <div className="flex flex-col">
                  <span className="font-label text-label-lg text-light-on-surface">
                    {membership.user?.name ?? "Unknown user"}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {membership.user?.email ?? "—"}
                  </span>
                </div>
              </TableCell>
              <TableCell>
                {membership.isOwner ? (
                  <Badge variant="info">Owner</Badge>
                ) : (
                  <span className="font-body text-body-md text-light-on-surface">
                    {membership.role?.name ?? "No role"}
                  </span>
                )}
              </TableCell>
              <TableCell className="font-body text-body-md text-light-on-surface-variant">
                {membership.branch?.name ?? "All branches"}
              </TableCell>
              <TableCell>
                <ActiveStatusBadge isActive={membership.isActive} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
