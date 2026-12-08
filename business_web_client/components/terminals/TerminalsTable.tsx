"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlineMoreHoriz, MdOutlinePointOfSale } from "react-icons/md";
import { ApiError } from "@/api/errors";
import { usePermissions } from "@/hooks/usePermissions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { TextField } from "@/components/shared/FormFields";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useActivateTerminal, useResetTerminalActivation, useRevokeTerminal, useUpdateTerminal } from "@/hooks/useTerminalMutations";
import { formatDateTime } from "@/lib/format";
import { Permission } from "@/lib/permissions";
import type { Branch, Terminal } from "@/types/shared/api";
import { renameTerminalFormSchema } from "@/types/terminals/schemas";

type Props = { terminals: Terminal[]; branches: Branch[]; filtered: boolean };
type Dialogs = { kind: "rename" | "revoke" | "activate" | "reset"; terminal: Terminal } | null;

const messageOf = (error: Error, fallback: string) => (error instanceof ApiError && error.message ? error.message : fallback);

export function TerminalsTable({ terminals, branches, filtered }: Props) {
  const access = usePermissions();
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [error, setError] = useState<string>();
  const update = useUpdateTerminal();
  const revoke = useRevokeTerminal();
  const activate = useActivateTerminal();
  const reset = useResetTerminalActivation();

  if (terminals.length === 0) {
    return (
      <EmptyState
        icon={MdOutlinePointOfSale}
        title={filtered ? "No terminals match these filters" : "No terminals yet"}
        description={filtered ? "Clear a filter to see more terminals." : "Terminals are created with each branch. New activation codes arrive by email from Fortis."}
      />
    );
  }

  const branchName = (id: string) => branches.find((branch) => branch.id === id)?.name ?? "Unknown branch";
  const close = () => { setDialog(null); setError(undefined); };
  const canUpdate = access.can(Permission.TERMINAL_UPDATE);
  const canRevoke = access.can(Permission.TERMINAL_REVOKE);
  const canActivate = access.can(Permission.TERMINAL_ACTIVATE);

  const setStatus = (terminal: Terminal, status: "active" | "maintenance") =>
    update.mutate({ terminalId: terminal.id, status }, { onError: (failure) => setError(messageOf(failure, "Could not change the status.")) });

  return (
    <>
      {error && dialog === null ? <p role="alert" className="font-body text-body-sm text-light-error">{error}</p> : null}
      <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Terminal</TableHead>
              <TableHead>Branch</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last active</TableHead>
              <TableHead>Activation code</TableHead>
              <TableHead><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {terminals.map((terminal) => {
              const live = terminal.status !== "revoked";
              const hasActions = live && (canUpdate || canRevoke || (canActivate && terminal.status === "inactive"));
              return (
                <TableRow key={terminal.id}>
                  <TableCell className="font-label text-label-lg text-light-on-surface">{terminal.name}</TableCell>
                  <TableCell className="text-light-on-surface-variant">{branchName(terminal.branchId)}</TableCell>
                  <TableCell><StatusBadge status={terminal.status} /></TableCell>
                  <TableCell className="text-light-on-surface-variant">{formatDateTime(terminal.lastActiveAt)}</TableCell>
                  <TableCell className="font-mono text-mono-md">{terminal.terminalCode ?? <span className="text-light-on-surface-variant">–</span>}</TableCell>
                  <TableCell className="text-right">
                    {hasActions ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${terminal.name}`} />}>
                          <MdOutlineMoreHoriz aria-hidden="true" className="size-5" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          {canActivate && terminal.status === "inactive" ? (
                            <DropdownMenuItem onClick={() => setDialog({ kind: "activate", terminal })}>Activate…</DropdownMenuItem>
                          ) : null}
                          {canUpdate ? <DropdownMenuItem onClick={() => setDialog({ kind: "rename", terminal })}>Rename…</DropdownMenuItem> : null}
                          {canUpdate && terminal.status === "active" ? <DropdownMenuItem onClick={() => setStatus(terminal, "maintenance")}>Set to maintenance</DropdownMenuItem> : null}
                          {canUpdate && terminal.status === "maintenance" ? <DropdownMenuItem onClick={() => setStatus(terminal, "active")}>Set to active</DropdownMenuItem> : null}
                          {canUpdate && (terminal.status === "active" || terminal.status === "maintenance") ? (
                            <DropdownMenuItem onClick={() => setDialog({ kind: "reset", terminal })}>Reset activation…</DropdownMenuItem>
                          ) : null}
                          {canRevoke ? (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onClick={() => setDialog({ kind: "revoke", terminal })}>Revoke…</DropdownMenuItem>
                            </>
                          ) : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <RenameDialog
        key={dialog?.kind === "rename" ? dialog.terminal.id : "rename"}
        terminal={dialog?.kind === "rename" ? dialog.terminal : null}
        pending={update.isPending}
        error={error}
        onClose={close}
        onSubmit={(name) => {
          if (dialog?.kind !== "rename") return;
          update.mutate({ terminalId: dialog.terminal.id, name }, { onSuccess: close, onError: (failure) => setError(messageOf(failure, "Could not rename the terminal.")) });
        }}
      />

      <ConfirmDialog
        open={dialog?.kind === "revoke"}
        onOpenChange={(open) => { if (!open) close(); }}
        title={`Revoke ${dialog?.terminal.name ?? "terminal"}?`}
        description="Every session on this terminal ends and it can no longer sign in. A revoked terminal cannot be activated again."
        confirmLabel="Revoke terminal"
        pending={revoke.isPending}
        error={error}
        onConfirm={() => {
          if (dialog?.kind !== "revoke") return;
          revoke.mutate(dialog.terminal.id, { onSuccess: close, onError: (failure) => setError(messageOf(failure, "Could not revoke the terminal.")) });
        }}
      />

      <ConfirmDialog
        open={dialog?.kind === "reset"}
        onOpenChange={(open) => { if (!open) close(); }}
        title={`Reset activation for ${dialog?.terminal.name ?? "terminal"}?`}
        description="The machine currently using this terminal will be signed out. The terminal goes back to inactive, so a new machine can be activated with the same code and a manager sign-in."
        confirmLabel="Reset activation"
        pending={reset.isPending}
        error={error}
        onConfirm={() => {
          if (dialog?.kind !== "reset") return;
          reset.mutate(dialog.terminal.id, { onSuccess: close, onError: (failure) => setError(messageOf(failure, "Could not reset the activation.")) });
        }}
      />

      <ConfirmDialog
        open={dialog?.kind === "activate"}
        onOpenChange={(open) => { if (!open) close(); }}
        title={`Activate ${dialog?.terminal.name ?? "terminal"}?`}
        description="The terminal becomes active and can sign in staff at its branch, using the activation code shown in the table."
        confirmLabel="Activate terminal"
        pending={activate.isPending}
        error={error}
        onConfirm={() => {
          if (dialog?.kind !== "activate" || !dialog.terminal.terminalCode) return;
          activate.mutate(
            { branchId: dialog.terminal.branchId, terminalCode: dialog.terminal.terminalCode },
            { onSuccess: close, onError: (failure) => setError(messageOf(failure, "Could not activate the terminal.")) },
          );
        }}
      />
    </>
  );
}

function RenameDialog({ terminal, pending, error, onClose, onSubmit }: { terminal: Terminal | null; pending: boolean; error: string | undefined; onClose: () => void; onSubmit: (name: string) => void }) {
  const { control, handleSubmit } = useForm<{ name: string }>({
    resolver: zodResolver(renameTerminalFormSchema),
    defaultValues: { name: terminal?.name ?? "" },
  });
  return (
    <Dialog open={terminal !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename terminal</DialogTitle>
          <DialogDescription>The name appears on the terminal and in reports.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(({ name }) => onSubmit(name))} noValidate className="flex flex-col gap-gutter-md">
          <TextField control={control} name="name" label="Name" maxLength={100} autoFocus />
          {error ? <p role="alert" className="font-body text-body-sm text-light-error">{error}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save name"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
