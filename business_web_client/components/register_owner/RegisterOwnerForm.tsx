"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlineMail, MdOutlinePerson } from "react-icons/md";
import { ApiError } from "@/api/errors";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { PasswordField, TextField } from "@/components/shared/FormFields";
import { Button } from "@/components/ui/button";
import { useRegisterOwner } from "@/hooks/useRegisterOwner";
import { SIGN_IN_PATH } from "@/lib/auth/constants";
import type { StatusBannerState } from "@/types/shared/auth";
import { PASSWORD_MIN_LENGTH } from "@/types/reset_password/schemas";
import { registerOwnerSchema, type RegisterOwnerValues } from "@/types/register_owner/schemas";

function bannerForError(error: Error): StatusBannerState {
  if (error instanceof ApiError) {
    if (error.status === 401)
      return { kind: "error", title: "Details do not match", message: "The code is invalid, expired or already used, or the email or password for an existing account is wrong. Check the registration email." };
    if (error.status === 409)
      return { kind: "error", title: "Already registered", message: "This business is already activated, or this account is already a member. Sign in instead." };
    if (error.status === 429)
      return { kind: "error", title: "Too many attempts", message: "Wait before trying again." };
    if (error.status === 400)
      return { kind: "error", title: "Check your details", message: error.message || "Some details were rejected." };
  }
  return { kind: "error", title: "Could not register", message: "The API is not reachable right now. Try again in a moment." };
}

type Prefill = Partial<Pick<RegisterOwnerValues, "email" | "redeemCode" | "businessId" | "branchId" | "terminalCode">>;

export function RegisterOwnerForm({ prefill }: { prefill: Prefill }) {
  const [banner, setBanner] = useState<StatusBannerState>();
  const { mutate, isPending, isSuccess } = useRegisterOwner();
  const { control, handleSubmit } = useForm<RegisterOwnerValues>({
    resolver: zodResolver(registerOwnerSchema),
    defaultValues: {
      name: "",
      email: prefill.email ?? "",
      password: "",
      confirmPassword: "",
      redeemCode: prefill.redeemCode ?? "",
      businessId: prefill.businessId ?? "",
      branchId: prefill.branchId ?? "",
      terminalCode: prefill.terminalCode ?? "",
    },
  });

  if (isSuccess) {
    return (
      <div className="flex flex-col gap-gutter-md">
        <StatusBanner kind="success" title="Business activated" message="Your owner account is ready and the business and its first terminal are active. Sign in to continue." />
        <Button render={<Link href={SIGN_IN_PATH} />} size="lg" className="w-full">
          Continue to sign in
        </Button>
      </div>
    );
  }

  const onSubmit = (values: RegisterOwnerValues) => {
    setBanner(undefined);
    mutate(values, { onError: (error) => setBanner(bannerForError(error)) });
  };

  return (
    <>
      {banner ? <StatusBanner {...banner} /> : null}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-gutter-md">
        <fieldset className="flex flex-col gap-gutter-md">
          <legend className="mb-gutter-sm font-title text-title-md text-light-primary">Your account</legend>
          <TextField control={control} name="name" label="Full name" icon={MdOutlinePerson} autoComplete="name" />
          <TextField control={control} name="email" label="Email" icon={MdOutlineMail} type="email" inputMode="email" autoComplete="email" hint="Use the address that received the registration email. If you already have an account, use its email and password." />
          <PasswordField control={control} name="password" label="Password" autoComplete="new-password" hint={`Use at least ${PASSWORD_MIN_LENGTH} characters.`} />
          <PasswordField control={control} name="confirmPassword" label="Confirm password" autoComplete="new-password" />
        </fieldset>

        <fieldset className="flex flex-col gap-gutter-md border-t border-light-outline-variant pt-gutter-md">
          <legend className="mb-gutter-sm font-title text-title-md text-light-primary">From the registration email</legend>
          <TextField control={control} name="redeemCode" label="Redemption code" autoComplete="off" spellCheck={false} className="font-mono" />
          <TextField control={control} name="businessId" label="Business ID" autoComplete="off" spellCheck={false} className="font-mono" />
          <TextField control={control} name="branchId" label="Branch ID" autoComplete="off" spellCheck={false} className="font-mono" />
          <TextField control={control} name="terminalCode" label="Terminal activation code" autoComplete="off" spellCheck={false} className="font-mono" placeholder="POS-…" />
        </fieldset>

        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? "Activating…" : "Register and activate business"}
        </Button>
      </form>
    </>
  );
}
