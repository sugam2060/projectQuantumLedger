"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  MdOutlineArrowBack,
  MdOutlineArrowForward,
  MdOutlineBadge,
  MdOutlineCall,
  MdOutlineCreditCard,
  MdOutlineDescription,
  MdOutlineMail,
  MdOutlinePerson,
} from "react-icons/md";
import { ApiError } from "@/api/errors";
import { FileField } from "@/components/shared/FileField";
import { SelectField, TextField } from "@/components/shared/FormFields";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { Button } from "@/components/ui/button";
import { useRevalidateOnChange } from "@/hooks/useRevalidateOnChange";
import { useSubmitBusinessRequest } from "@/hooks/useSubmitBusinessRequest";
import { cn } from "@/lib/utils";
import type { StatusBannerState } from "@/types/shared/auth";
import {
  COUNTRIES,
  STEP_FIELDS,
  businessRequestSchema,
  type BusinessRequestValues,
} from "@/types/request_business/schemas";
import { RequestSubmitted } from "./RequestSubmitted";

const STEPS = ["Business & address", "Primary contact", "KYC documents"] as const;
const DOCUMENT_ACCEPT = "image/jpeg,image/png,application/pdf";
const DOCUMENT_HINT = "JPEG, PNG or PDF, up to 10 MB";

function bannerForError(error: Error): StatusBannerState {
  if (error instanceof ApiError) {
    if (error.status === 429)
      return { kind: "error", title: "Too many requests", message: "You can submit 5 requests per hour. Try again later." };
    if (error.status === 413)
      return { kind: "error", title: "File too large", message: "Each document must be 10 MB or smaller." };
    if (error.status === 400)
      return {
        kind: "error",
        title: "Check your application",
        message: error.message || "Some details were rejected. Review each step and try again.",
      };
  }
  return {
    kind: "error",
    title: "Could not submit",
    message: "The API is not reachable right now. Your answers are kept; try again in a moment.",
  };
}

export function RequestWizard() {
  const [step, setStep] = useState(0);
  const [banner, setBanner] = useState<StatusBannerState>();
  const { mutate, isPending, isSuccess, data } = useSubmitBusinessRequest();

  const form = useForm<BusinessRequestValues>({
    resolver: zodResolver(businessRequestSchema),
    mode: "onTouched",
    defaultValues: {
      legalName: "",
      displayName: "",
      country: "",
      city: "",
      postalCode: "",
      addressLine1: "",
      addressLine2: "",
      primaryContactName: "",
      primaryContactEmail: "",
      primaryContactPhone: "",
    },
  });

  const { control, handleSubmit, trigger, getValues } = form;
  useRevalidateOnChange(form);

  const goTo = async (target: number) => {
    // Moving forward validates the current step; moving back never blocks.
    if (target > step) {
      const valid = await trigger([...(STEP_FIELDS[step] ?? [])]);
      if (!valid) {
        setBanner({ kind: "error", title: "Missing required details", message: "Fix the highlighted fields to continue." });
        return;
      }
    }
    setBanner(undefined);
    setStep(target);
  };

  const onSubmit = (values: BusinessRequestValues) => {
    setBanner(undefined);
    mutate(values, { onError: (error) => setBanner(bannerForError(error)) });
  };

  if (isSuccess) {
    return (
      <RequestSubmitted message={data.message} email={getValues("primaryContactEmail")} />
    );
  }

  const isLast = step === STEPS.length - 1;

  return (
    <article className="flex flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl">
      <header className="flex flex-col gap-gutter-md">
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-balance text-light-primary">
              Request business creation
            </h2>
            <p className="font-body text-body-md text-pretty text-light-on-surface-variant">
              Complete the three steps to submit your organization for KYC verification.
            </p>
          </div>
          <span className="shrink-0 rounded-sm border border-light-outline-variant px-2 py-1 font-mono text-mono-sm text-light-on-surface-variant">
            Step {step + 1} of {STEPS.length}
          </span>
        </div>

        <nav aria-label="Application steps">
          <ol className="grid grid-cols-3 gap-gutter-sm">
            {STEPS.map((title, index) => (
              <li key={title}>
                <button
                  type="button"
                  onClick={() => void goTo(index)}
                  aria-current={index === step ? "step" : undefined}
                  className={cn(
                    "flex w-full cursor-pointer flex-col items-start gap-1 border-t-2 pt-gutter-sm text-left transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary",
                    index <= step ? "border-light-secondary" : "border-light-outline-variant",
                  )}
                >
                  <span
                    className={cn(
                      "font-mono text-mono-sm",
                      index === step ? "text-light-primary" : "text-light-on-surface-variant",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span
                    className={cn(
                      "font-label text-label-md",
                      index === step ? "text-light-primary" : "text-light-on-surface-variant",
                    )}
                  >
                    {title}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      {banner ? <StatusBanner {...banner} /> : null}

      <form onSubmit={handleSubmit(onSubmit, () => setBanner({ kind: "error", title: "Missing required details", message: "Go back and fix the highlighted fields." }))} noValidate className="flex flex-col gap-gutter-lg">
        <div hidden={step !== 0} className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <TextField control={control} name="legalName" label="Legal business name" placeholder="Meridian Retail Holdings Pvt. Ltd." className="sm:col-span-2" autoComplete="organization" />
          <TextField control={control} name="displayName" label="Display name" placeholder="Meridian Market" />
          <SelectField control={control} name="country" label="Country" placeholder="Select country" options={[...COUNTRIES]} />
          <TextField control={control} name="city" label="City" placeholder="Kathmandu" autoComplete="address-level2" />
          <TextField control={control} name="postalCode" label="Postal code" placeholder="44600" autoComplete="postal-code" />
          <div className="sm:col-span-2">
            <TextField control={control} name="addressLine1" label="Address line 1" placeholder="Street address, building, or commercial complex" autoComplete="address-line1" />
          </div>
          <div className="sm:col-span-2">
            <TextField control={control} name="addressLine2" label="Address line 2" optional placeholder="Floor, suite, or landmark" autoComplete="address-line2" />
          </div>
        </div>

        <div hidden={step !== 1} className="flex flex-col gap-gutter-md">
          <TextField control={control} name="primaryContactName" label="Primary contact name" icon={MdOutlinePerson} placeholder="Full name of the owner or representative" autoComplete="name" />
          <TextField control={control} name="primaryContactEmail" label="Primary contact email" icon={MdOutlineMail} type="email" inputMode="email" placeholder="owner@company.com" autoComplete="email" hint="Provisioning details and KYC status updates are sent here." />
          <TextField control={control} name="primaryContactPhone" label="Primary contact phone" icon={MdOutlineCall} type="tel" inputMode="tel" placeholder="+977 980-123-4567" autoComplete="tel" />
        </div>

        <div hidden={step !== 2} className="flex flex-col gap-gutter-md">
          <p className="rounded-md border border-light-info bg-light-info-container p-gutter-md font-body text-body-sm text-pretty text-light-on-info-container">
            Upload clear, uncropped scans. All three documents are required.
          </p>
          <FileField control={control} name="panCardFront" label="PAN card, front" icon={MdOutlineBadge} accept={DOCUMENT_ACCEPT} hint={DOCUMENT_HINT} />
          <FileField control={control} name="panCardBack" label="PAN card, back" icon={MdOutlineCreditCard} accept={DOCUMENT_ACCEPT} hint={DOCUMENT_HINT} />
          <FileField control={control} name="businessRegistrationCertificate" label="Business registration certificate" icon={MdOutlineDescription} accept={DOCUMENT_ACCEPT} hint={DOCUMENT_HINT} />
        </div>

        <div className="flex items-center justify-between gap-gutter-sm border-t border-light-outline-variant pt-gutter-md">
          {step > 0 ? (
            <Button type="button" variant="outline" onClick={() => void goTo(step - 1)}>
              <MdOutlineArrowBack aria-hidden="true" className="size-4" />
              Back
            </Button>
          ) : (
            <span />
          )}
          {isLast ? (
            <Button type="submit" size="lg" disabled={isPending}>
              {isPending ? "Submitting…" : "Submit application"}
            </Button>
          ) : (
            <Button type="button" size="lg" onClick={() => void goTo(step + 1)}>
              Continue
              <MdOutlineArrowForward aria-hidden="true" className="size-4" />
            </Button>
          )}
        </div>
      </form>
    </article>
  );
}
