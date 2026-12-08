"use client";

import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { PasswordInput } from "@/components/shared/PasswordInput";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { useAcceptInvitation } from "@/hooks/useAcceptInvitation";
import { SIGN_IN_PATH } from "@/lib/auth/constants";
import { acceptInvitationFormSchema, type AcceptInvitationFormValues } from "@/types/accept_invitation/schemas";
import { PASSWORD_MIN_LENGTH } from "@/types/reset_password/schemas";
import type { StatusBannerState } from "@/types/sign_in/api";

export function AcceptInvitationForm({ token }: { token: string }) {
  const [banner, setBanner] = useState<StatusBannerState>();
  const { mutate, isPending, data } = useAcceptInvitation();
  const { control, handleSubmit } = useForm<AcceptInvitationFormValues>({
    resolver: zodResolver(acceptInvitationFormSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = ({ password }: AcceptInvitationFormValues) => {
    setBanner(undefined);
    mutate(
      { token, password },
      {
        onSuccess: (result) => {
          if (result.ok) return;
          setBanner({
            kind: "error",
            title: "Could not accept the invitation",
            message:
              result.status === 400 || result.status === 401 || result.status === 404 || result.status === 409
                ? "This link is invalid, already used, or expired. Ask an admin to send a new invitation."
                : result.message,
          });
        },
        onError: () =>
          setBanner({
            kind: "error",
            title: "Could not accept the invitation",
            message: "The platform API is not reachable right now. Try again in a moment.",
          }),
      },
    );
  };

  if (data?.ok) {
    return (
      <div className="flex flex-col gap-gutter-md">
        <StatusBanner kind="success" title="You are in" message="Your password is set. Sign in to open the console." />
        <Button render={<Link href={SIGN_IN_PATH} />} size="lg" className="w-full">
          Continue to sign in
        </Button>
      </div>
    );
  }

  return (
    <>
      {banner ? <StatusBanner {...banner} /> : null}
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FieldGroup className="gap-gutter-md">
          <Controller
            name="password"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="invite-password">Password</FieldLabel>
                <PasswordInput
                  {...field}
                  id="invite-password"
                  autoComplete="new-password"
                  placeholder="Choose a password"
                  toggleLabel="password"
                  aria-invalid={fieldState.invalid}
                />
                <FieldDescription>Use at least {PASSWORD_MIN_LENGTH} characters.</FieldDescription>
                {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
              </Field>
            )}
          />
          <Controller
            name="confirmPassword"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="invite-confirm-password">Confirm password</FieldLabel>
                <PasswordInput
                  {...field}
                  id="invite-confirm-password"
                  autoComplete="new-password"
                  placeholder="Re-enter the password"
                  toggleLabel="confirm password"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
              </Field>
            )}
          />
          <div className="pt-gutter-sm">
            <Button type="submit" size="lg" className="w-full" disabled={isPending}>
              {isPending ? "Setting password…" : "Set password and join"}
            </Button>
          </div>
        </FieldGroup>
      </form>
    </>
  );
}
