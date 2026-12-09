"use client";

import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlineAdd } from "react-icons/md";
import { PriceSummary } from "@/components/requests/PriceSummary";
import { TerminalNamesEditor } from "@/components/requests/TerminalNamesEditor";
import { SelectField, TextField } from "@/components/shared/FormFields";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useCreateServiceRequest } from "@/hooks/useRequestMutations";
import { errorMessage } from "@/lib/requests";
import { requestTerminalsFormSchema, terminalsFormToBody, type RequestTerminalsFormValues } from "@/types/requests/schemas";
import type { Branch } from "@/types/shared/api";

export function RequestTerminalsDialog({ branches }: { branches: Branch[] }) {
  const [open, setOpen] = useState(false);
  const active = branches.filter((branch) => branch.status === "active");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" disabled={active.length === 0} />}>
        <MdOutlineAdd aria-hidden="true" className="size-4" />
        Request terminals
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Request terminals</DialogTitle>
          <DialogDescription>Add point-of-sale terminals to an existing branch. You pay after submitting.</DialogDescription>
        </DialogHeader>
        <TerminalsForm branches={active} onCancel={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function TerminalsForm({ branches, onCancel }: { branches: Branch[]; onCancel: () => void }) {
  const create = useCreateServiceRequest();
  const [error, setError] = useState<string>();
  const { control, handleSubmit, formState } = useForm<RequestTerminalsFormValues>({
    resolver: zodResolver(requestTerminalsFormSchema),
    defaultValues: { branchId: "", terminals: [{ name: "" }] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "terminals" });
  const terminals = useWatch({ control, name: "terminals" });

  const onSubmit = (values: RequestTerminalsFormValues) => {
    setError(undefined);
    create.mutate(terminalsFormToBody(values), { onError: (failure) => setError(errorMessage(failure, "Could not submit the request. Try again.")) });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-gutter-md">
      <SelectField
        control={control}
        name="branchId"
        label="Branch"
        placeholder="Choose a branch"
        options={branches.map((branch) => ({ value: branch.id, label: `${branch.name} (${branch.code})` }))}
      />
      <TerminalNamesEditor
        rows={fields}
        onAdd={() => append({ name: "" })}
        onRemove={remove}
        error={formState.errors.terminals?.root?.message ?? formState.errors.terminals?.message}
        renderInput={(index) => <TextField control={control} name={`terminals.${index}.name`} label={`Terminal ${index + 1}`} maxLength={100} placeholder="Back office" />}
      />
      <PriceSummary lines={[{ item: "terminal", label: "Terminals", quantity: terminals.length }]} />
      {error ? <p role="alert" className="font-body text-body-sm text-light-error">{error}</p> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={create.isPending || create.isSuccess}>{create.isPending || create.isSuccess ? "Submitting…" : "Submit request"}</Button>
      </DialogFooter>
    </form>
  );
}
