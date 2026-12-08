"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdAdd, MdOutlineDelete } from "react-icons/md";
import { showSuccessToast } from "@/components/shared/AppToast";
import { FormTextField } from "@/components/shared/FormTextField";
import { StatusBanner } from "@/components/shared/StatusBanner";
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
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useCreateBranch } from "@/hooks/useCreateBranch";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import {
  createBranchFormSchema,
  type CreateBranchFormInput,
  type CreateBranchFormValues,
} from "@/types/businesses/schemas";
import type { CreateBranchResponse } from "@/types/businesses/api";

const DEFAULT_VALUES: CreateBranchFormInput = {
  name: "",
  code: "",
  address: "",
  contactNumber: "",
  terminals: [{ name: "" }],
};

export function AddBranchDialog({ businessId }: { businessId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" />}>
        <MdAdd aria-hidden="true" className="size-[18px]" />
        Add branch
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Add branch</DialogTitle>
          <DialogDescription>
            Creates the branch and its terminals. The business owner is emailed each terminal&apos;s
            activation code.
          </DialogDescription>
        </DialogHeader>
        <AddBranchForm businessId={businessId} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AddBranchForm({ businessId, onClose }: { businessId: string; onClose: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<CreateBranchResponse>();
  const { key, rotate } = useIdempotencyKey();
  const { mutate, isPending } = useCreateBranch();

  const { control, handleSubmit } = useForm<CreateBranchFormInput, unknown, CreateBranchFormValues>({
    resolver: zodResolver(createBranchFormSchema),
    defaultValues: DEFAULT_VALUES,
  });
  const { fields, append, remove } = useFieldArray({ control, name: "terminals" });

  const onSubmit = (values: CreateBranchFormValues) => {
    setError(undefined);
    mutate(
      { businessId, idempotencyKey: key, values },
      {
        onSuccess: (result) => {
          if (!result.ok) {
            // A 4xx means nothing was saved and the user will edit the payload, so use a new key
            // (the backend rejects a reused key with a different payload). After a 5xx keep it:
            // retrying the same payload then replays instead of duplicating the branch.
            if (result.status < 500) rotate();
            setError(result.message);
            return;
          }
          rotate();
          router.refresh();
          setCreated(result.data);
          showSuccessToast("Branch created", `${result.data.branch.name} was added and the owner was emailed.`);
        },
        onError: () => setError("The platform API is not reachable right now. Try again in a moment."),
      },
    );
  };

  if (created) {
    return (
      <div className="flex flex-col gap-gutter-md">
        <StatusBanner
          kind="success"
          title={`${created.branch.name} is ready`}
          message="Share these activation codes only with the business owner. Each terminal is activated from the POS app."
        />
        <ul className="flex flex-col gap-gutter-sm">
          {created.terminals.map((terminal) => (
            <li
              key={terminal.id}
              className="flex items-center justify-between gap-gutter-md rounded-md border border-light-outline-variant px-gutter-md py-gutter-sm"
            >
              <span className="font-label text-label-md text-light-on-surface">{terminal.name}</span>
              <code className="font-mono text-mono-sm text-light-primary">{terminal.terminalCode}</code>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button type="button" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-gutter-md">
      {error ? <StatusBanner kind="error" title="Branch not created" message={error} /> : null}
      <FieldGroup className="gap-gutter-md">
        <FormTextField control={control} name="name" label="Branch name" placeholder="Downtown Annex" autoFocus />
        <FormTextField
          control={control}
          name="code"
          label="Branch code"
          placeholder="DOWNTOWN"
          description="Unique within this business. Saved in capitals."
          autoCapitalize="characters"
        />
        <FormTextField control={control} name="address" label="Address (optional)" placeholder="Main Street, Kathmandu" />
        <FormTextField
          control={control}
          name="contactNumber"
          label="Contact number (optional)"
          type="tel"
          placeholder="+977 1 5550100"
        />

        <fieldset className="flex flex-col gap-gutter-sm">
          <legend className="font-label text-label-md text-light-on-surface">Terminals</legend>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Leave empty to create one &quot;Initial Terminal&quot;.
          </p>
          {fields.map((item, index) => (
            <Controller
              key={item.id}
              name={`terminals.${index}.name`}
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={`terminal-${item.id}`} className="sr-only">
                    Terminal {index + 1} name
                  </FieldLabel>
                  <div className="flex items-center gap-gutter-sm">
                    <Input
                      {...field}
                      id={`terminal-${item.id}`}
                      placeholder={`Counter ${index + 1}`}
                      aria-invalid={fieldState.invalid}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove terminal ${index + 1}`}
                      onClick={() => remove(index)}
                    >
                      <MdOutlineDelete aria-hidden="true" className="size-[18px]" />
                    </Button>
                  </div>
                  {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
                </Field>
              )}
            />
          ))}
          {fields.length < 50 ? (
            <Button type="button" variant="secondary" size="sm" className="self-start" onClick={() => append({ name: "" })}>
              <MdAdd aria-hidden="true" className="size-4" />
              Add terminal
            </Button>
          ) : null}
        </fieldset>
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Creating…" : "Create branch"}
        </Button>
      </DialogFooter>
    </form>
  );
}
