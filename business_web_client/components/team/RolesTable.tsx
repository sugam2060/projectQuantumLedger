"use client";

import { useState } from "react";
import { MdOutlineAdd, MdOutlineBadge } from "react-icons/md";
import { ApiError } from "@/api/errors";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDeleteRole } from "@/hooks/useTeamMutations";
import { Permission } from "@/lib/permissions";
import type { Branch, PermissionInfo, Role } from "@/types/shared/api";
import { usePermissions } from "@/hooks/usePermissions";
import { RoleEditorDialog } from "./RoleEditorDialog";

type RolesTableProps = { roles: Role[]; catalogue: PermissionInfo[]; branches: Branch[] };

export function RolesTable({ roles, catalogue, branches }: RolesTableProps) {
  const access = usePermissions();
  const [editing, setEditing] = useState<Role | "new" | null>(null);
  const [deleting, setDeleting] = useState<Role | null>(null);
  const [deleteError, setDeleteError] = useState<string>();
  const remove = useDeleteRole();
  const branchName = (id: string | null) => (id ? (branches.find((branch) => branch.id === id)?.name ?? "Unknown branch") : "All branches");

  return (
    <>
      <div className="flex justify-end">
        {access.can(Permission.ROLE_CREATE) ? (
          <Button onClick={() => setEditing("new")}>
            <MdOutlineAdd aria-hidden="true" className="size-4" />
            Create role
          </Button>
        ) : null}
      </div>

      {roles.length === 0 ? (
        <EmptyState icon={MdOutlineBadge} title="No roles yet" description="Create a role to decide what invited people can do." />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead className="text-right">Permissions</TableHead>
                <TableHead><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roles.map((role) => (
                <TableRow key={role.id}>
                  <TableCell>
                    <div className="flex flex-col gap-0.5">
                      <span className="flex items-center gap-gutter-sm font-label text-label-lg text-light-on-surface">
                        {role.name}
                        {role.isSystem ? <Badge variant="info">System</Badge> : null}
                      </span>
                      {role.description ? <span className="max-w-[60ch] font-body text-body-sm text-light-on-surface-variant">{role.description}</span> : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-light-on-surface-variant">{branchName(role.branchId)}</TableCell>
                  <TableCell className="text-right font-mono text-mono-md tabular-nums">{role.permissions.length}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-gutter-xs">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(role)}>
                        {role.isSystem || !access.can(Permission.ROLE_UPDATE) ? "View" : "Edit"}
                      </Button>
                      {!role.isSystem && access.can(Permission.ROLE_DELETE) ? (
                        <Button variant="ghost" size="sm" className="text-light-error" onClick={() => { setDeleteError(undefined); setDeleting(role); }}>
                          Delete
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <RoleEditorDialog
        open={editing !== null}
        onOpenChange={(open) => { if (!open) setEditing(null); }}
        role={editing === "new" ? undefined : (editing ?? undefined)}
        catalogue={catalogue}
        branches={branches}
        readOnly={editing !== null && editing !== "new" && (editing.isSystem || !access.can(Permission.ROLE_UPDATE))}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => { if (!open) setDeleting(null); }}
        title={`Delete ${deleting?.name ?? "role"}?`}
        description="Members who hold this role must be moved to another role first. This cannot be undone."
        confirmLabel="Delete role"
        pending={remove.isPending}
        error={deleteError}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, {
            onSuccess: () => setDeleting(null),
            onError: (error) => setDeleteError(error instanceof ApiError && error.message ? error.message : "Could not delete the role."),
          });
        }}
      />
    </>
  );
}
