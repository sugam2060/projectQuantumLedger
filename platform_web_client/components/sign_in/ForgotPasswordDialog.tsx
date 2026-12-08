"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlineMail } from "react-icons/md";
import { ApiError } from "@/api/client";
import { showSuccessToast } from "@/components/shared/AppToast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForgotPassword } from "@/hooks/useForgotPassword";
import { forgotPasswordSchema, type ForgotPasswordValues } from "@/types/sign_in/schemas";

type ForgotPasswordDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Email already typed into the sign-in form, used to prefill the field. */
  defaultEmail: string;
};

export function ForgotPasswordDialog({
  open,
  onOpenChange,
  defaultEmail,
}: ForgotPasswordDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset password</DialogTitle>
          <DialogDescription>
            Enter your maintainer email and we will send you a password reset link.
          </DialogDescription>
        </DialogHeader>
        <ForgotPasswordForm defaultEmail={defaultEmail} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ForgotPasswordForm({
  defaultEmail,
  onDone,
}: {
  defaultEmail: string;
  onDone: () => void;
}) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: defaultEmail },
  });
  const { mutate, isPending } = useForgotPassword();

  const onSubmit = handleSubmit(({ email }) => {
    mutate(email, {
      onSuccess: (data) => {
        onDone();
        showSuccessToast("Reset link requested", data.message);
      },
      onError: (error) => {
        setError("root", {
          message:
            error instanceof ApiError && error.status === 429
              ? "Too many requests. Wait a minute and try again."
              : "We could not send the reset link. Check your connection and try again.",
        });
      },
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="fp-email">Email</Label>
        <div className="relative flex items-center">
          <MdOutlineMail
            aria-hidden="true"
            className="pointer-events-none absolute left-3 size-5 text-light-on-surface-variant"
          />
          <Input
            id="fp-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="maintainer@fortispos.io"
            autoFocus
            aria-invalid={errors.email ? true : undefined}
            className="pl-10"
            {...register("email")}
          />
        </div>
        {errors.email || errors.root ? (
          <span role="alert" className="font-body text-body-sm text-light-error">
            {errors.email?.message ?? errors.root?.message}
          </span>
        ) : null}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          Send reset link
        </Button>
      </DialogFooter>
    </form>
  );
}
