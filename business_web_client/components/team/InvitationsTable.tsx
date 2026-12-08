"use client";

import { useState } from "react";
import { MdOutlineMailOutline } from "react-icons/md";
import { ApiError } from "@/api/errors";
import { usePermissions } from "@/hooks/usePermissions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useResendInvitation, useRevokeInvitation } from "@/hooks/useTeamMutations";
import { formatDateTime } from "@/lib/format";
import { Permission } from "@/lib/permissions";
import type { Branch, Invitation, Role } from "@/types/shared/api";

type InvitationsTableProps = { invitations: Invitation[]; roles: Role[]; branches: Branch[] };

export function InvitationsTable({ invitations, roles, branches }: InvitationsTableProps) {
  const access = usePermissions();
  const canManage = access.can(Permission.MEMBER_INVITE);
  const [revoking, setRevoking] = useState<Invitation | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string }>();
  const resend = useResendInvitation();
  const revoke = useRevokeInvitation();

  if (invitations.length === 0) {
    return <EmptyState icon={MdOutlineMailOutline} title="No invitations" description="Invite people by email. Pending and past invitations show up here." />;
  }

  const roleName = (id: string | null) => roles.find((role) => role.id === id)?.name ?? "Role removed";
  const branchName = (id: string | null) => (id ? (branches.find((branch) => branch.id === id)?.name ?? "Unknown branch") : "All branches");

  return (
    <>
      {notice ? (
        <p role={notice.kind === "error" ? "alert" : "status"} className={notice.kind === "error" ? "font-body text-body-sm text-light-error" : "font-body text-body-sm text-light-success"}>
          {notice.text}
        </p>
      ) : null}
      <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invitations.map((invitation) => {
              const actionable = canManage && (invitation.status === "open" || invitation.status === "expired");
              return (
                <TableRow key={invitation.id}>
                  <TableCell className="font-mono text-mono-md">{invitation.email}</TableCell>
                  <TableCell>{roleName(invitation.roleId)}</TableCell>
                  <TableCell className="text-light-on-surface-variant">{branchName(invitation.branchId)}</TableCell>
                  <TableCell><StatusBadge status={invitation.status} /></TableCell>
                  <TableCell className="text-light-on-surface-variant">{formatDateTime(invitation.expiresAt)}</TableCell>
                  <TableCell className="text-right">
                    {actionable ? (
                      <div className="flex justify-end gap-gutter-xs">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={resend.isPending}
                          onClick={() =>
                            resend.mutate(invitation.id, {
                              onSuccess: () => setNotice({ kind: "ok", text: `Invitation resent to ${invitation.email}.` }),
                              onError: (error) => setNotice({ kind: "error", text: error instanceof ApiError && error.status === 429 ? "Too many invitations sent. Try again later." : "Could not resend the invitation." }),
                            })
                          }
                        >
                          Resend
                        </Button>
                        {invitation.status === "open" ? (
                          <Button variant="ghost" size="sm" className="text-light-error" onClick={() => setRevoking(invitation)}>
                            Revoke
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(open) => { if (!open) setRevoking(null); }}
        title="Revoke invitation?"
        description={`${revoking?.email ?? "This person"} will no longer be able to join with the emailed link.`}
        confirmLabel="Revoke invitation"
        pending={revoke.isPending}
        onConfirm={() => {
          if (!revoking) return;
          revoke.mutate(revoking.id, { onSuccess: () => setRevoking(null) });
        }}
      />
    </>
  );
}
