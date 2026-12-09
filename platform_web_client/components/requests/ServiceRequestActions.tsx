"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlineBlock, MdOutlineCheckCircle, MdOutlineRocketLaunch } from "react-icons/md";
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
import {
  useApproveRevoke,
  useProvisionServiceRequest,
  useRejectServiceRequest,
} from "@/hooks/useServiceRequestActions";
import {
  rejectServiceRequestFormSchema,
  type RejectServiceRequestFormValues,
  type ServiceRequestKind,
} from "@/types/requests/api";

const UNREACHABLE = "The platform API is not reachable right now. Try again in a moment.";

type ConfirmKind = "provision" | "approve-revoke";

const CONFIRM_COPY: Record<ConfirmKind, { trigger: string; pending: string; done: string; icon: ReactNode }> = {
  provision: {
    trigger: "Provision",
    pending: "Provisioning…",
    done: "Request provisioned",
    icon: <MdOutlineRocketLaunch aria-hidden="true" className="size-[18px]" />,
  },
  "approve-revoke": {
    trigger: "Approve revoke",
    pending: "Revoking…",
    done: "Revoke approved",
    icon: <MdOutlineCheckCircle aria-hidden="true" className="size-[18px]" />,
  },
};

function consequence(kind: ServiceRequestKind): string {
  switch (kind) {
    case "branch_create":
      return "This creates the branch and its terminals for the business. Terminal activation codes are emailed to the owner.";
    case "terminal_create":
      return "This creates the requested terminals. Terminal activation codes are emailed to the owner.";
    case "terminal_revoke":
      return "The terminal is revoked permanently. It stops working and cannot be restored.";
    case "branch_revoke":
      return "The branch is deactivated together with all of its terminals, and they stop working.";
  }
}

type ConfirmProps = {
  requestId: string;
  requestKind: ServiceRequestKind;
  action: ConfirmKind;
  businessName: string;
  /** When set the trigger is disabled and this text explains why. */
  disabledReason?: string;
};

/** Provision or approve-revoke behind a confirm dialog (both are idempotent, so retries reuse the key). */
export function ConfirmRequestActionDialog({ requestId, requestKind, action, businessName, disabledReason }: ConfirmProps) {
  const [open, setOpen] = useState(false);
  const copy = CONFIRM_COPY[action];
  const reasonId = `${action}-${requestId}-reason`;

  if (disabledReason) {
    return (
      <div className="flex flex-col items-end gap-1">
        <Button type="button" disabled aria-describedby={reasonId}>
          {copy.icon}
          {copy.trigger}
        </Button>
        <p id={reasonId} className="font-body text-body-sm text-light-on-surface-variant">
          {disabledReason}
        </p>
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen} disablePointerDismissal>
      <DialogTrigger render={<Button type="button" />}>
        {copy.icon}
        {copy.trigger}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {copy.trigger} for {businessName}
          </DialogTitle>
          <DialogDescription>{consequence(requestKind)}</DialogDescription>
        </DialogHeader>
        {open ? <ConfirmBody requestId={requestId} action={action} onClose={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function ConfirmBody({ requestId, action, onClose }: { requestId: string; action: ConfirmKind; onClose: () => void }) {
  const router = useRouter();
  const copy = CONFIRM_COPY[action];
  const [error, setError] = useState<string>();
  const provision = useProvisionServiceRequest();
  const revoke = useApproveRevoke();
  const { mutate, isPending } = action === "provision" ? provision : revoke;

  const confirm = () => {
    setError(undefined);
    mutate(
      { requestId },
      {
        onSuccess: (result) => {
          if (!result.ok) {
            setError(result.message);
            return;
          }
          showSuccessToast(copy.done, `Request ${requestId.slice(0, 8).toUpperCase()} is now ${result.data.status.replace("_", " ")}.`);
          onClose();
          router.refresh();
        },
        onError: () => setError(UNREACHABLE),
      },
    );
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {error ? <StatusBanner kind="error" title="Action failed" message={error} /> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="button" disabled={isPending} onClick={confirm}>
          {isPending ? copy.pending : `Confirm ${copy.trigger.toLowerCase()}`}
        </Button>
      </DialogFooter>
    </div>
  );
}

export function RejectServiceRequestDialog({ requestId, businessName }: { requestId: string; businessName: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen} disablePointerDismissal>
      <DialogTrigger render={<Button type="button" variant="outline" />}>
        <MdOutlineBlock aria-hidden="true" className="size-[18px]" />
        Reject
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject request from {businessName}</DialogTitle>
          <DialogDescription>
            The note is saved with the request. A rejected request cannot be provisioned later.
          </DialogDescription>
        </DialogHeader>
        {open ? <RejectForm requestId={requestId} onClose={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function RejectForm({ requestId, onClose }: { requestId: string; onClose: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const { mutate, isPending } = useRejectServiceRequest();
  const { control, handleSubmit } = useForm<RejectServiceRequestFormValues>({
    resolver: zodResolver(rejectServiceRequestFormSchema),
    defaultValues: { notes: "" },
  });

  const onSubmit = ({ notes }: RejectServiceRequestFormValues) => {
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
        onError: () => setError(UNREACHABLE),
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
            <FieldLabel htmlFor="reject-service-notes">Reason</FieldLabel>
            <Textarea
              {...field}
              id="reject-service-notes"
              rows={4}
              maxLength={1000}
              placeholder="For example: the branch code is already used."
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
