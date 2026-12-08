"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlinePersonAdd } from "react-icons/md";
import { ApiError } from "@/api/errors";
import { SelectField, TextareaField } from "@/components/shared/FormFields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { usePermissions } from "@/hooks/usePermissions";
import { useInvite } from "@/hooks/useTeamMutations";
import type { Branch, InvitationResultStatus, Role } from "@/types/shared/api";
import { inviteFormSchema, parseEmails, type InviteFormValues } from "@/types/team/schemas";

const RESULT_TEXT: Record<InvitationResultStatus, string> = {
  invited: "Invitation sent",
  already_member: "Already a member",
  already_invited: "Already has an open invitation",
  invalid: "Not a valid address",
  forbidden: "You cannot invite this person",
};

type InviteDialogProps = { roles: Role[]; branches: Branch[] };

export function InviteDialog({ roles, branches }: InviteDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />} disabled={roles.length === 0}>
        <MdOutlinePersonAdd aria-hidden="true" className="size-4" />
        Invite people
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite people</DialogTitle>
          <DialogDescription>
            They receive an email with a link to set a password and join. Invitations expire after seven days.
          </DialogDescription>
        </DialogHeader>
        {open ? <InviteForm roles={roles} branches={branches} onClose={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function InviteForm({ roles, branches, onClose }: InviteDialogProps & { onClose: () => void }) {
  const access = usePermissions();
  const [error, setError] = useState<string>();
  const [results, setResults] = useState<{ email: string; status: InvitationResultStatus }[]>();
  const { mutate, isPending } = useInvite();
  const { control, handleSubmit } = useForm<InviteFormValues>({
    resolver: zodResolver(inviteFormSchema),
    defaultValues: { emails: "", roleId: "", branchId: access.branchId ?? "" },
  });

  const onSubmit = (values: InviteFormValues) => {
    setError(undefined);
    mutate(
      { emails: parseEmails(values.emails), roleId: values.roleId, branchId: values.branchId || undefined },
      {
        onSuccess: (data) => setResults(data.results),
        onError: (failure) =>
          setError(
            failure instanceof ApiError && failure.status === 429
              ? "You have sent too many invitations. Try again later."
              : failure instanceof ApiError && failure.message
                ? failure.message
                : "Could not send the invitations. Try again in a moment.",
          ),
      },
    );
  };

  if (results) {
    return (
      <div className="flex flex-col gap-gutter-md">
        <ul className="flex flex-col divide-y divide-light-outline-variant rounded-md border border-light-outline-variant">
          {results.map(({ email, status }) => (
            <li key={email} className="flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm">
              <span className="truncate font-mono text-mono-md">{email}</span>
              <span className={status === "invited" ? "font-label text-label-md text-light-success" : "font-label text-label-md text-light-warning"}>
                {RESULT_TEXT[status]}
              </span>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-gutter-md">
      <TextareaField control={control} name="emails" label="Email addresses" rows={3} placeholder={"cashier@company.com\nmanager@company.com"} hint="Separate addresses with commas or new lines. Up to 20 at a time." />
      <SelectField control={control} name="roleId" label="Role" placeholder="Choose a role" options={roles.map((role) => ({ value: role.id, label: role.name }))} />
      {access.branchId ? null : (
        <SelectField control={control} name="branchId" label="Branch" optional placeholder="All branches" options={branches.map((branch) => ({ value: branch.id, label: branch.name }))} hint="Limit this person to one branch." />
      )}
      {error ? <p role="alert" className="font-body text-body-sm text-light-error">{error}</p> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={isPending}>{isPending ? "Sending…" : "Send invitations"}</Button>
      </DialogFooter>
    </form>
  );
}
