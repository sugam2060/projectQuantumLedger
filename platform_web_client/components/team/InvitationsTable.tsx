import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { Can } from "@/components/session/Can";
import { PLATFORM_ROLE_LABELS, PlatformPermission } from "@/lib/auth/permissions";
import type { InvitationStatus, PlatformInvitation } from "@/types/team/api";
import { RevokeInvitationButton } from "./RevokeInvitationButton";

const STATUS_BADGE: Record<InvitationStatus, { label: string; variant: "warning" | "success" | "neutral" | "error" }> = {
  open: { label: "Pending", variant: "warning" },
  accepted: { label: "Joined", variant: "success" },
  revoked: { label: "Revoked", variant: "error" },
  expired: { label: "Expired", variant: "neutral" },
};

export function InvitationsTable({ invitations }: { invitations: PlatformInvitation[] }) {
  if (invitations.length === 0) {
    return <EmptyState title="No invitations" message="Invitations you send show up here with their status." />;
  }

  return (
    <div className="overflow-hidden rounded-md border border-light-outline-variant">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col">Invitee</TableHead>
            <TableHead scope="col">Role</TableHead>
            <TableHead scope="col">Sent</TableHead>
            <TableHead scope="col">Status</TableHead>
            <TableHead scope="col" className="text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invitations.map((invitation) => {
            const status = STATUS_BADGE[invitation.status] ?? STATUS_BADGE.expired;
            return (
              <TableRow key={invitation.id}>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="font-label text-label-lg text-light-on-surface">{invitation.inviteeName}</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">{invitation.email}</span>
                  </div>
                </TableCell>
                <TableCell className="font-body text-body-md text-light-on-surface">
                  {PLATFORM_ROLE_LABELS[invitation.role] ?? invitation.role}
                </TableCell>
                <TableCell className="font-body text-body-md text-light-on-surface-variant">
                  {formatDate(invitation.createdAt)}
                </TableCell>
                <TableCell>
                  <Badge variant={status.variant}>{status.label}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  {invitation.status === "open" ? (
                    <Can permission={PlatformPermission.INVITATION_REVOKE}>
                      <RevokeInvitationButton invitationId={invitation.id} inviteeName={invitation.inviteeName} />
                    </Can>
                  ) : null}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
