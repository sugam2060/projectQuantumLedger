"use client";

import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlineAdd } from "react-icons/md";
import { PriceSummary } from "@/components/requests/PriceSummary";
import { TerminalNamesEditor } from "@/components/requests/TerminalNamesEditor";
import { TextField } from "@/components/shared/FormFields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useCreateServiceRequest } from "@/hooks/useRequestMutations";
import { errorMessage } from "@/lib/requests";
import { branchFormToBody, requestBranchFormSchema, type RequestBranchFormValues } from "@/types/requests/schemas";

export function RequestBranchDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <MdOutlineAdd aria-hidden="true" className="size-4" />
        Request branch
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Request a branch</DialogTitle>
          <DialogDescription>Describe the new location and the terminals it needs. You pay after submitting.</DialogDescription>
        </DialogHeader>
        <BranchForm onCancel={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function BranchForm({ onCancel }: { onCancel: () => void }) {
  const create = useCreateServiceRequest();
  const [error, setError] = useState<string>();
  const { control, handleSubmit, formState } = useForm<RequestBranchFormValues>({
    resolver: zodResolver(requestBranchFormSchema),
    defaultValues: { name: "", code: "", address: "", contactNumber: "", terminals: [{ name: "" }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "terminals" });
  const terminals = useWatch({ control, name: "terminals" });

  const onSubmit = (values: RequestBranchFormValues) => {
    setError(undefined);
    create.mutate(branchFormToBody(values), { onError: (failure) => setError(errorMessage(failure, "Could not submit the request. Try again.")) });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-gutter-md">
      <TextField control={control} name="name" label="Branch name" maxLength={160} autoFocus />
      <TextField control={control} name="code" label="Branch code" maxLength={32} spellCheck={false} className="font-mono" hint="A short unique code, for example KTM-01." />
      <TextField control={control} name="address" label="Address" optional maxLength={255} autoComplete="off" />
      <TextField control={control} name="contactNumber" label="Contact number" optional maxLength={32} inputMode="tel" autoComplete="off" />
      <TerminalNamesEditor
        rows={fields}
        onAdd={() => append({ name: "" })}
        onRemove={remove}
        error={formState.errors.terminals?.root?.message ?? formState.errors.terminals?.message}
        renderInput={(index) => <TextField control={control} name={`terminals.${index}.name`} label={`Terminal ${index + 1}`} maxLength={100} placeholder="Front counter" />}
      />
      <PriceSummary
        lines={[
          { item: "branch", label: "Branch", quantity: 1 },
          { item: "terminal", label: "Terminals", quantity: terminals.length },
        ]}
      />
      {error ? <p role="alert" className="font-body text-body-sm text-light-error">{error}</p> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={create.isPending || create.isSuccess}>{create.isPending || create.isSuccess ? "Submitting…" : "Submit request"}</Button>
      </DialogFooter>
    </form>
  );
}
