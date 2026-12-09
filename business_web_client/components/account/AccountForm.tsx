"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { TextField } from "@/components/shared/FormFields";
import { Button } from "@/components/ui/button";
import { useUpdateProfile } from "@/hooks/useUpdateProfile";
import type { StatusBannerState } from "@/types/shared/auth";
import { accountSchema, type AccountValues } from "@/types/account/schemas";

export function AccountForm({ name, email }: { name: string; email: string }) {
  const [banner, setBanner] = useState<StatusBannerState>();
  const { mutate, isPending } = useUpdateProfile();
  const { control, handleSubmit, reset, formState: { isDirty } } = useForm<AccountValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: { name },
  });

  const onSubmit = (values: AccountValues) => {
    setBanner(undefined);
    mutate(values.name, {
      onSuccess: (data) => {
        reset({ name: data.name });
        setBanner({ kind: "success", title: "Profile updated", message: "Your name was saved." });
      },
      onError: () => setBanner({ kind: "error", title: "Could not save", message: "Your name was not changed. Try again in a moment." }),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex max-w-md flex-col gap-gutter-md">
      {banner ? <StatusBanner {...banner} /> : null}
      <TextField control={control} name="name" label="Full name" autoComplete="name" maxLength={100} />
      <div className="flex flex-col gap-1.5">
        <span className="font-label text-label-md text-light-on-surface">Email</span>
        <p className="flex min-h-[44px] items-center rounded border border-light-outline-variant bg-light-surface-container-low px-gutter-md font-mono text-mono-md text-light-on-surface-variant">{email}</p>
        <p className="font-body text-body-sm text-light-on-surface-variant">Email changes need verification and are not available yet.</p>
      </div>
      <div><Button type="submit" disabled={isPending || !isDirty}>{isPending ? "Saving…" : "Save changes"}</Button></div>
    </form>
  );
}
