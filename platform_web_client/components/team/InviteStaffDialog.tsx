"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlinePersonAdd } from "react-icons/md";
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
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useInviteStaff } from "@/hooks/useInviteStaff";
import { PLATFORM_ROLES, PLATFORM_ROLE_LABELS, type PlatformRole } from "@/lib/auth/permissions";
import { inviteFormSchema, type InviteFormValues } from "@/types/team/schemas";

const ROLE_HINTS: Record<PlatformRole, string> = {
  admin: "Full access, including inviting and managing staff.",
  manager: "Reviews business requests and creates businesses and branches.",
  support: "Read-only access to businesses and requests.",
};

export function InviteStaffDialog() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" />}>
        <MdOutlinePersonAdd aria-hidden="true" className="size-[18px]" />
        Invite staff
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite platform user</DialogTitle>
          <DialogDescription>
            We email a link that lets them set a password. The link works for seven days.
          </DialogDescription>
        </DialogHeader>
        <InviteForm onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function InviteForm({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const { key, rotate } = useIdempotencyKey();
  const { mutate, isPending } = useInviteStaff();

  const { control, handleSubmit } = useForm<InviteFormValues>({
    resolver: zodResolver(inviteFormSchema),
    defaultValues: { name: "", email: "", role: "support" },
  });
  const role = useWatch({ control, name: "role" });

  const onSubmit = (values: InviteFormValues) => {
    setError(undefined);
    mutate(
      { idempotencyKey: key, values },
      {
        onSuccess: (result) => {
          if (!result.ok) {
            if (result.status < 500) rotate();
            setError(result.message);
            return;
          }
          showSuccessToast("Invitation sent", result.data.message);
          onClose();
          router.refresh();
        },
        onError: () => setError("The platform API is not reachable right now. Try again in a moment."),
      },
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-gutter-md">
      {error ? <StatusBanner kind="error" title="Invitation not sent" message={error} /> : null}
      <FieldGroup className="gap-gutter-md">
        <FormTextField control={control} name="name" label="Full name" placeholder="Sita Gurung" autoComplete="off" autoFocus />
        <FormTextField
          control={control}
          name="email"
          label="Work email"
          type="email"
          inputMode="email"
          placeholder="sita@fortispos.io"
          autoComplete="off"
        />
        <Controller
          name="role"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="invite-role">Role</FieldLabel>
              <NativeSelect {...field} id="invite-role" aria-invalid={fieldState.invalid}>
                {PLATFORM_ROLES.map((value) => (
                  <option key={value} value={value}>
                    {PLATFORM_ROLE_LABELS[value]}
                  </option>
                ))}
              </NativeSelect>
              <FieldDescription>{ROLE_HINTS[role]}</FieldDescription>
              {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
            </Field>
          )}
        />
      </FieldGroup>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Sending…" : "Send invitation"}
        </Button>
      </DialogFooter>
    </form>
  );
}
