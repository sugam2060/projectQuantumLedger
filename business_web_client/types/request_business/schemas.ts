import { z } from "zod";

/** Backend limits: BusinessRequestDto and the document upload rules (JPEG, PNG or PDF, 10 MB each). */
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const DOCUMENT_TYPES = ["image/jpeg", "image/png", "application/pdf"] as const;

export const COUNTRIES = [
  { value: "NP", label: "Nepal" },
  { value: "IN", label: "India" },
  { value: "US", label: "United States" },
  { value: "GB", label: "United Kingdom" },
  { value: "SG", label: "Singapore" },
  { value: "AU", label: "Australia" },
  { value: "CA", label: "Canada" },
] as const;

const required = (label: string, max: number) =>
  z.string().trim().min(1, `Enter ${label}.`).max(max, `Use ${max} characters or fewer.`);

export const documentSchema = z
  .instanceof(File, { message: "Choose a file." })
  .refine((file) => file.size > 0, "The file is empty.")
  .refine((file) => file.size <= MAX_DOCUMENT_BYTES, "The file is larger than 10 MB.")
  .refine(
    (file) => (DOCUMENT_TYPES as readonly string[]).includes(file.type),
    "Use a JPEG, PNG or PDF file.",
  );

export const businessDetailsSchema = z.object({
  legalName: required("the legal business name", 240),
  displayName: required("a display name", 180),
  country: z.string().regex(/^[A-Z]{2}$/, "Select a country."),
  city: required("the city", 120),
  postalCode: required("the postal code", 40),
  addressLine1: required("the street address", 300),
  addressLine2: z.string().trim().max(300, "Use 300 characters or fewer."),
});

export const contactSchema = z.object({
  primaryContactName: required("the contact name", 160),
  primaryContactEmail: z
    .string()
    .trim()
    .min(1, "Enter the contact email.")
    .max(320)
    .pipe(z.email("Enter a valid email address.")),
  primaryContactPhone: required("the contact phone number", 40),
});

export const documentsSchema = z.object({
  panCardFront: documentSchema,
  panCardBack: documentSchema,
  businessRegistrationCertificate: documentSchema,
});

export const businessRequestSchema = businessDetailsSchema
  .extend(contactSchema.shape)
  .extend(documentsSchema.shape);

export type BusinessRequestValues = z.infer<typeof businessRequestSchema>;

export const DOCUMENT_FIELDS = ["panCardFront", "panCardBack", "businessRegistrationCertificate"] as const;
export const STEP_FIELDS: readonly (readonly (keyof BusinessRequestValues)[])[] = [
  Object.keys(businessDetailsSchema.shape) as (keyof BusinessRequestValues)[],
  Object.keys(contactSchema.shape) as (keyof BusinessRequestValues)[],
  [...DOCUMENT_FIELDS],
];

/** Builds the multipart body (the same shape the Server Action parses back). */
export function toFormData(values: BusinessRequestValues): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value instanceof File) form.append(key, value, value.name);
    else if (typeof value === "string" && (value !== "" || key !== "addressLine2")) form.append(key, value);
  }
  return form;
}
