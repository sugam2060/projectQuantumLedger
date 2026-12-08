import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { PLATFORM_ROLE_LABELS } from "@/lib/auth/permissions";
import type { PlatformUserStatus, PlatformUserSummary } from "@/types/team/api";

const STATUS_BADGE: Record<PlatformUserStatus, { label: string; variant: "success" | "neutral" | "error" }> = {
  active: { label: "Active", variant: "success" },
  disabled: { label: "Disabled", variant: "neutral" },
  suspended: { label: "Suspended", variant: "error" },
};

export function StaffTable({ users }: { users: PlatformUserSummary[] }) {
  if (users.length === 0) {
    return <EmptyState title="No staff yet" message="Invite your first teammate to share the workload." />;
  }
  return (
    <div className="overflow-hidden rounded-md border border-light-outline-variant">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col">Name</TableHead>
            <TableHead scope="col">Role</TableHead>
            <TableHead scope="col">Joined</TableHead>
            <TableHead scope="col">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => {
            const status = STATUS_BADGE[user.status] ?? STATUS_BADGE.disabled;
            return (
              <TableRow key={user.id}>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-label text-label-lg text-light-on-surface">{user.name}</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">{user.email}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface">
                    {PLATFORM_ROLE_LABELS[user.role] ?? user.role}
                    {user.isBootstrap ? <Badge variant="info">Founder</Badge> : null}
                  </span>
                </TableCell>
                <TableCell className="font-body text-body-md text-light-on-surface-variant">{formatDate(user.createdAt)}</TableCell>
                <TableCell>
                  <Badge variant={status.variant}>{status.label}</Badge>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
