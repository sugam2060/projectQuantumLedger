import { z } from "zod";
import { documentSchema } from "@/types/request_business/schemas";

const text = (label: string, max: number) =>
  z.string().trim().min(1, `Enter ${label}.`).max(max, `Use ${max} characters or fewer.`);

/** Fields the API allows a business to change (PAN, legal name and status are not editable). */
export const businessProfileSchema = z.object({
  displayName: text("a display name", 180),
  country: z.string().trim().regex(/^[A-Za-z]{2}$/, "Use a two-letter country code, for example NP."),
  city: text("the city", 120),
  postalCode: text("the postal code", 40),
  addressLine1: text("the street address", 300),
  addressLine2: z.string().trim().max(300, "Use 300 characters or fewer."),
  primaryContactNumber: text("the contact phone number", 40),
  primaryContactEmail: z.string().trim().min(1, "Enter the contact email.").max(320).pipe(z.email("Enter a valid email address.")),
});

export type BusinessProfileValues = z.infer<typeof businessProfileSchema>;
export const PROFILE_FIELDS = Object.keys(businessProfileSchema.shape) as (keyof BusinessProfileValues)[];

export const businessSettingsFormSchema = businessProfileSchema.extend({
  reason: z.string().trim().min(1, "Say why you are making this change.").max(500, "Use 500 characters or fewer."),
  panCardFront: documentSchema.optional(),
  panCardBack: documentSchema.optional(),
  businessRegistrationCertificate: documentSchema.optional(),
});

export type BusinessSettingsValues = z.infer<typeof businessSettingsFormSchema>;

export const DOCUMENT_FIELDS = ["panCardFront", "panCardBack", "businessRegistrationCertificate"] as const;
export type DocumentField = (typeof DOCUMENT_FIELDS)[number];

/** Same character set the backend accepts for `Idempotency-Key`. */
export const idempotencyKeySchema = z.string().max(128).regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/);

/** Multipart body of the PATCH: only changed profile fields, the reason, and any replaced documents. */
export function buildUpdateForm(
  values: BusinessSettingsValues,
  current: Record<keyof BusinessProfileValues, string>,
  idempotencyKey: string,
): FormData {
  const form = new FormData();
  form.append("idempotencyKey", idempotencyKey);
  form.append("reason", values.reason);
  for (const field of PROFILE_FIELDS) {
    if (values[field] !== current[field]) form.append(field, values[field]);
  }
  for (const field of DOCUMENT_FIELDS) {
    const file = values[field];
    if (file) form.append(field, file, file.name);
  }
  return form;
}

/** True when the form would send nothing but the reason. */
export function hasChanges(form: FormData): boolean {
  return [...form.keys()].some((key) => key !== "idempotencyKey" && key !== "reason");
}
