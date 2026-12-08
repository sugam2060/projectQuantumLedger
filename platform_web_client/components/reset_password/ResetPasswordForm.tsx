"use client";

import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlineArrowBack } from "react-icons/md";
import { ApiError } from "@/api/client";
import { PasswordInput } from "@/components/shared/PasswordInput";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { useResetPassword } from "@/hooks/useResetPassword";
import { SIGN_IN_PATH } from "@/lib/auth/constants";
import type { StatusBannerState } from "@/types/sign_in/api";
import {
  PASSWORD_MIN_LENGTH,
  resetPasswordSchema,
  type ResetPasswordValues,
} from "@/types/reset_password/schemas";

function bannerForApiError(error: Error): StatusBannerState {
  if (error instanceof ApiError) {
    if (error.status === 400) {
      return {
        kind: "error",
        title: "Reset link not valid",
        message:
          "This link is invalid, already used, or expired. Request a new reset link from the sign-in page.",
      };
    }
    if (error.status === 429) {
      return {
        kind: "error",
        title: "Too many attempts",
        message: "Wait a minute before trying again.",
      };
    }
  }
  return {
    kind: "error",
    title: "Could not reset password",
    message: "The platform API is not reachable right now. Try again in a moment.",
  };
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [banner, setBanner] = useState<StatusBannerState>();
  const { mutate, isPending, isSuccess } = useResetPassword();

  const { control, handleSubmit } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = ({ password }: ResetPasswordValues) => {
    setBanner(undefined);
    mutate(
      { token, password },
      { onError: (error) => setBanner(bannerForApiError(error)) },
    );
  };

  if (isSuccess) {
    return (
      <div className="flex flex-col gap-gutter-md">
        <StatusBanner
          kind="success"
          title="Password updated"
          message="You were signed out on every device. Sign in with your new password."
        />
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
                <FieldLabel htmlFor="new-password">New password</FieldLabel>
                <PasswordInput
                  {...field}
                  id="new-password"
                  autoComplete="new-password"
                  placeholder="Enter a new password"
                  toggleLabel="new password"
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
                <FieldLabel htmlFor="confirm-password">Confirm password</FieldLabel>
                <PasswordInput
                  {...field}
                  id="confirm-password"
                  autoComplete="new-password"
                  placeholder="Re-enter the new password"
                  toggleLabel="confirm password"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
              </Field>
            )}
          />

          <div className="pt-gutter-sm">
            <Button type="submit" size="lg" className="w-full" disabled={isPending}>
              {isPending ? "Resetting password…" : "Reset password"}
            </Button>
          </div>
        </FieldGroup>
      </form>

      <footer className="border-t border-light-outline-variant pt-gutter-md">
        <Link
          href={SIGN_IN_PATH}
          className="inline-flex items-center gap-1.5 font-label text-label-md text-light-secondary hover:text-light-primary hover:underline"
        >
          <MdOutlineArrowBack aria-hidden="true" className="size-4" />
          Back to sign in
        </Link>
      </footer>
    </>
  );
}
