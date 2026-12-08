"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlineBlock } from "react-icons/md";
import { showSuccessToast } from "@/components/shared/AppToast";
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { useRejectRequest } from "@/hooks/useRejectRequest";
import { rejectRequestFormSchema, type RejectRequestFormValues } from "@/types/businesses/requests";

type RejectRequestDialogProps = { requestId: string; businessName: string };

export function RejectRequestDialog(props: RejectRequestDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" variant="outline" />}>
        <MdOutlineBlock aria-hidden="true" className="size-[18px]" />
        Reject
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject {props.businessName}</DialogTitle>
          <DialogDescription>
            The note is saved with the request for your team. A rejected request cannot be approved later.
          </DialogDescription>
        </DialogHeader>
        <RejectForm {...props} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function RejectForm({ requestId, onClose }: RejectRequestDialogProps & { onClose: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const { mutate, isPending } = useRejectRequest();
  const { control, handleSubmit } = useForm<RejectRequestFormValues>({
    resolver: zodResolver(rejectRequestFormSchema),
    defaultValues: { notes: "" },
  });

  const onSubmit = ({ notes }: RejectRequestFormValues) => {
    setError(undefined);
    mutate(
      { requestId, notes },
      {
        onSuccess: (result) => {
          if (!result.ok) {
            setError(result.message);
            return;
          }
          showSuccessToast("Request rejected", "The review note was saved.");
          onClose();
          router.refresh();
        },
        onError: () => setError("The platform API is not reachable right now. Try again in a moment."),
      },
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-gutter-md">
      {error ? <StatusBanner kind="error" title="Request not rejected" message={error} /> : null}
      <Controller
        name="notes"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="reject-notes">Reason</FieldLabel>
            <Textarea
              {...field}
              id="reject-notes"
              rows={4}
              maxLength={1000}
              placeholder="For example: PAN card photo is unreadable."
              aria-invalid={fieldState.invalid}
              autoFocus
            />
            {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
          </Field>
        )}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Rejecting…" : "Reject request"}
        </Button>
      </DialogFooter>
    </form>
  );
}
