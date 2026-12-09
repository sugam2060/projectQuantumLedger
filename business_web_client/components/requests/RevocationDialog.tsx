"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { TextareaField } from "@/components/shared/FormFields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCreateServiceRequest } from "@/hooks/useRequestMutations";
import { errorMessage } from "@/lib/requests";
import { REASON_MAX_LENGTH, REASON_MIN_LENGTH, revocationFormSchema, type CreateServiceRequestBody, type RevocationFormValues } from "@/types/requests/schemas";

export type RevocationTarget = { kind: "terminal_revoke"; terminalId: string } | { kind: "branch_revoke"; branchId: string };

type Props = {
  target: RevocationTarget | null;
  /** Name shown in the title, for example the terminal or branch name. */
  name: string;
  onClose: () => void;
};

const bodyFor = (target: RevocationTarget, reason: string): CreateServiceRequestBody =>
  target.kind === "terminal_revoke" ? { kind: "terminal_revoke", terminalId: target.terminalId, reason } : { kind: "branch_revoke", branchId: target.branchId, reason };

/** Revocation is a request reviewed by the Fortis team, not an immediate action. */
export function RevocationDialog({ target, name, onClose }: Props) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request revocation of {name}</DialogTitle>
          <DialogDescription>
            {target?.kind === "branch_revoke"
              ? "The Fortis team reviews the request before the branch is revoked. Nothing changes until then."
              : "The Fortis team reviews the request before the terminal is revoked. Nothing changes until then."}
          </DialogDescription>
        </DialogHeader>
        {target ? <RevocationForm target={target} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function RevocationForm({ target, onClose }: { target: RevocationTarget; onClose: () => void }) {
  const create = useCreateServiceRequest();
  const [error, setError] = useState<string>();
  const { control, handleSubmit } = useForm<RevocationFormValues>({ resolver: zodResolver(revocationFormSchema), defaultValues: { reason: "" } });

  return (
    <form
      noValidate
      className="flex flex-col gap-gutter-md"
      onSubmit={handleSubmit(({ reason }) => {
        setError(undefined);
        create.mutate(bodyFor(target, reason.trim()), { onError: (failure) => setError(errorMessage(failure, "Could not submit the request. Try again.")) });
      })}
    >
      <TextareaField control={control} name="reason" label="Reason" maxLength={REASON_MAX_LENGTH} hint={`At least ${REASON_MIN_LENGTH} characters.`} autoFocus />
      {error ? <p role="alert" className="font-body text-body-sm text-light-error">{error}</p> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={create.isPending || create.isSuccess}>{create.isPending || create.isSuccess ? "Submitting…" : "Submit request"}</Button>
      </DialogFooter>
    </form>
  );
}
