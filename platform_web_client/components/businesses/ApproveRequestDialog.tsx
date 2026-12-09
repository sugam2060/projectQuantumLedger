"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlineCheckCircle } from "react-icons/md";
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
import { FieldGroup } from "@/components/ui/field";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useProvisionBusiness } from "@/hooks/useProvisionBusiness";
import { approveRequestFormSchema, type ApproveRequestFormValues } from "@/types/businesses/requests";

type ApproveRequestDialogProps = { requestId: string; businessName: string; contactEmail: string };

export function ApproveRequestDialog(props: ApproveRequestDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" />}>
        <MdOutlineCheckCircle aria-hidden="true" className="size-[18px]" />
        Approve request
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Approve {props.businessName}</DialogTitle>
          <DialogDescription>
            This creates the business and its main branch, then emails the owner a one-time code to finish
            sign-up.
          </DialogDescription>
        </DialogHeader>
        <ApproveForm {...props} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ApproveForm({
  requestId,
  contactEmail,
  onClose,
}: ApproveRequestDialogProps & { onClose: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const { key, rotate } = useIdempotencyKey();
  const { mutate, isPending } = useProvisionBusiness();

  const { control, handleSubmit } = useForm<ApproveRequestFormValues>({
    resolver: zodResolver(approveRequestFormSchema),
    defaultValues: { pan: "", ownerEmail: "" },
  });

  const onSubmit = (values: ApproveRequestFormValues) => {
    setError(undefined);
    mutate(
      { requestId, idempotencyKey: key, ...values },
      {
        onSuccess: (result) => {
          if (!result.ok) {
            if (result.status < 500) rotate();
            setError(result.message);
            return;
          }
          showSuccessToast("Business approved", result.data.message);
          onClose();
          router.push(`/businesses/${result.data.businessId}`);
        },
        onError: () => setError("The platform API is not reachable right now. Try again in a moment."),
      },
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-gutter-md">
      {error ? <StatusBanner kind="error" title="Request not approved" message={error} /> : null}
      <FieldGroup className="gap-gutter-md">
        <FormTextField
          control={control}
          name="pan"
          label="Business PAN"
          description="Check it against the uploaded PAN card. It cannot be changed later."
          autoComplete="off"
          autoFocus
        />
        <FormTextField
          control={control}
          name="ownerEmail"
          label="Owner email (optional)"
          type="email"
          placeholder={contactEmail}
          description="Leave empty to send the code to the contact email above."
        />
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Approving…" : "Approve and email owner"}
        </Button>
      </DialogFooter>
    </form>
  );
}
