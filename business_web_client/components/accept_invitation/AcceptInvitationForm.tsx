"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ApiError } from "@/api/errors";
import { PasswordField, TextField } from "@/components/shared/FormFields";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useAcceptInvitation } from "@/hooks/useAcceptInvitation";
import { SIGN_IN_PATH } from "@/lib/auth/constants";
import type { StatusBannerState } from "@/types/shared/auth";
import { PASSWORD_MIN_LENGTH } from "@/types/reset_password/schemas";
import { acceptFormSchema, type AcceptFormValues } from "@/types/accept_invitation/schemas";

type FormValues = AcceptFormValues;

/** 409 comes in two kinds; only the first can be resolved by the user. */
function needsResignation(error: Error): boolean {
  return error instanceof ApiError && error.status === 409 && error.message.includes("confirmResignation");
}

function bannerForError(error: Error): StatusBannerState {
  if (error instanceof ApiError) {
    if (error.status === 409)
      return { kind: "error", title: "Cannot join this business", message: error.message };
    if (error.status === 429)
      return { kind: "error", title: "Too many attempts", message: "Wait before trying again." };
    if (error.status === 400)
      return {
        kind: "error",
        title: "Could not accept the invitation",
        message: "The link is invalid, expired or already used, or the password is wrong.",
      };
  }
  return { kind: "error", title: "Could not accept", message: "The API is not reachable right now. Try again in a moment." };
}

export function AcceptInvitationForm({ token, accountExists }: { token: string; accountExists: boolean }) {
  const [banner, setBanner] = useState<StatusBannerState>();
  const [askResign, setAskResign] = useState(false);
  const [resign, setResign] = useState(false);
  const { mutate, isPending, isSuccess } = useAcceptInvitation();

  const { control, handleSubmit } = useForm<FormValues>({
    resolver: zodResolver(acceptFormSchema(accountExists)),
    defaultValues: { name: "", password: "" },
  });

  if (isSuccess) {
    return (
      <div className="flex flex-col gap-gutter-md">
        <StatusBanner kind="success" title="Invitation accepted" message="You are now a member. Sign in to open the business." />
        <Button render={<Link href={SIGN_IN_PATH} />} size="lg" className="w-full">
          Continue to sign in
        </Button>
      </div>
    );
  }

  const onSubmit = (values: FormValues) => {
    setBanner(undefined);
    mutate(
      { token, password: values.password, ...(accountExists ? {} : { name: values.name }), ...(resign ? { confirmResignation: true } : {}) },
      {
        onError: (error) => {
          if (needsResignation(error)) {
            setAskResign(true);
            setBanner({ kind: "error", title: "You belong to another business", message: error.message });
          } else {
            setBanner(bannerForError(error));
          }
        },
      },
    );
  };

  return (
    <>
      {banner ? <StatusBanner {...banner} /> : null}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-gutter-md">
        {accountExists ? null : (
          <TextField<FormValues> control={control} name="name" label="Full name" autoComplete="name" />
        )}
        <PasswordField<FormValues>
          control={control}
          name="password"
          label={accountExists ? "Your password" : "Choose a password"}
          autoComplete={accountExists ? "current-password" : "new-password"}
          hint={accountExists ? "This email already has a Fortis account. Enter its password." : `Use at least ${PASSWORD_MIN_LENGTH} characters.`}
        />

        {askResign ? (
          <label className="flex cursor-pointer items-start gap-gutter-sm rounded-md border border-light-warning bg-light-warning-container p-gutter-md text-light-on-warning-container">
            <Checkbox checked={resign} onCheckedChange={(value) => setResign(value === true)} className="mt-0.5" />
            <span className="font-body text-body-sm text-pretty">
              Leave my current business and join this one. This ends my current membership.
            </span>
          </label>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={isPending || (askResign && !resign)}>
          {isPending ? "Joining…" : "Accept invitation"}
        </Button>
      </form>
    </>
  );
}
