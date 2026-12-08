"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MdOutlineBadge, MdOutlineCreditCard, MdOutlineDescription } from "react-icons/md";
import { ApiError } from "@/api/errors";
import { FileField } from "@/components/shared/FileField";
import { TextField, TextareaField } from "@/components/shared/FormFields";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { Button } from "@/components/ui/button";
import { useUpdateBusiness } from "@/hooks/useUpdateBusiness";
import { DOCUMENT_TYPES } from "@/types/request_business/schemas";
import type { StatusBannerState } from "@/types/shared/auth";
import {
  businessSettingsFormSchema,
  buildUpdateForm,
  hasChanges,
  type BusinessProfileValues,
  type BusinessSettingsValues,
} from "@/types/settings/schemas";

const ACCEPT = DOCUMENT_TYPES.join(",");
const HINT = "JPEG, PNG or PDF, up to 10 MB";

function bannerForError(error: Error): StatusBannerState {
  if (error instanceof ApiError) {
    if (error.status === 403) return { kind: "error", title: "Not allowed", message: "Your role cannot change the business profile." };
    if (error.status === 409) return { kind: "error", title: "Change already in progress", message: "A request with this change is still running, or the same change was sent with different content. Wait a moment and try again." };
    if (error.status === 413) return { kind: "error", title: "File too large", message: "Each document must be 10 MB or smaller." };
    if (error.status === 422 || error.status === 400)
      return { kind: "error", title: "The change was rejected", message: error.message || "Check the fields and try again." };
    if (error.status === 503) return { kind: "error", title: "Try again shortly", message: "The service that protects against duplicate changes is unavailable. Nothing was changed." };
  }
  return { kind: "error", title: "Could not save", message: "The API is not reachable right now. Nothing was lost; saving again is safe." };
}

export function BusinessSettingsForm({ current }: { current: Record<keyof BusinessProfileValues, string> }) {
  const [banner, setBanner] = useState<StatusBannerState>();
  const { mutate, isPending } = useUpdateBusiness(current);
  const { control, handleSubmit, reset, getValues, formState: { isDirty } } = useForm<BusinessSettingsValues>({
    resolver: zodResolver(businessSettingsFormSchema),
    defaultValues: { ...current, reason: "" },
  });

  const onSubmit = (values: BusinessSettingsValues) => {
    if (!hasChanges(buildUpdateForm(values, current, "check"))) {
      setBanner({ kind: "error", title: "Nothing to save", message: "Change a field or replace a document first." });
      return;
    }
    setBanner(undefined);
    mutate(values, {
      onSuccess: () => {
        setBanner({ kind: "success", title: "Business updated", message: "Your changes were saved and recorded in the audit log." });
        reset({ ...getValues(), reason: "", panCardFront: undefined, panCardBack: undefined, businessRegistrationCertificate: undefined });
      },
      onError: (error) => setBanner(bannerForError(error)),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-gutter-lg">
      {banner ? <StatusBanner {...banner} /> : null}

      <fieldset className="flex flex-col gap-gutter-md">
        <legend className="mb-gutter-md font-title text-title-lg text-light-primary">Profile</legend>
        <TextField control={control} name="displayName" label="Display name" hint="Shown to staff and on receipts." />
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <TextField control={control} name="primaryContactEmail" label="Contact email" type="email" inputMode="email" />
          <TextField control={control} name="primaryContactNumber" label="Contact phone" type="tel" inputMode="tel" />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-gutter-md border-t border-light-outline-variant pt-gutter-lg">
        <legend className="mb-gutter-md font-title text-title-lg text-light-primary">Address</legend>
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
          <TextField control={control} name="country" label="Country code" maxLength={2} className="uppercase" hint="Two letters, such as NP." />
          <TextField control={control} name="city" label="City" />
          <TextField control={control} name="postalCode" label="Postal code" />
        </div>
        <TextField control={control} name="addressLine1" label="Address line 1" />
        <TextField control={control} name="addressLine2" label="Address line 2" optional />
      </fieldset>

      <fieldset className="flex flex-col gap-gutter-md border-t border-light-outline-variant pt-gutter-lg">
        <legend className="mb-gutter-xs font-title text-title-lg text-light-primary">Documents</legend>
        <p className="max-w-[70ch] font-body text-body-sm text-pretty text-light-on-surface-variant">
          Only upload a document to replace the one on file. Legal name and PAN cannot be changed here; contact Fortis support for those.
        </p>
        <FileField control={control} name="panCardFront" label="PAN card, front" optional icon={MdOutlineBadge} accept={ACCEPT} hint={HINT} />
        <FileField control={control} name="panCardBack" label="PAN card, back" optional icon={MdOutlineCreditCard} accept={ACCEPT} hint={HINT} />
        <FileField control={control} name="businessRegistrationCertificate" label="Business registration certificate" optional icon={MdOutlineDescription} accept={ACCEPT} hint={HINT} />
      </fieldset>

      <div className="flex flex-col gap-gutter-md border-t border-light-outline-variant pt-gutter-lg">
        <TextareaField control={control} name="reason" label="Reason for the change" rows={2} maxLength={500} hint="Recorded in the audit log with the old and new values." />
        <div className="flex items-center gap-gutter-md">
          <Button type="submit" size="lg" disabled={isPending}>{isPending ? "Saving…" : "Save changes"}</Button>
          {isDirty ? <span className="font-body text-body-sm text-light-on-surface-variant">You have unsaved changes.</span> : null}
        </div>
      </div>
    </form>
  );
}
