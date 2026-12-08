import { z } from "zod";

export const provisionBusinessSchema = z.object({
  requestId: z.uuid(),
  pan: z.string().trim().min(1, "Enter the business PAN.").max(64, "PAN is too long."),
  ownerEmail: z
    .string()
    .trim()
    .max(320)
    .refine((value) => value === "" || z.email().safeParse(value).success, {
      message: "Enter a valid email address.",
    }),
  idempotencyKey: z.string().min(8).max(128),
});

export const createBranchFormSchema = z.object({
  name: z.string().trim().min(1, "Enter a branch name.").max(100, "Keep it under 100 characters."),
  code: z
    .string()
    .trim()
    .min(1, "Enter a branch code.")
    .max(32, "Keep it under 32 characters.")
    .transform((value) => value.toUpperCase()),
  address: z.string().trim().max(500, "Keep it under 500 characters."),
  contactNumber: z.string().trim().max(32, "Keep it under 32 characters."),
  terminals: z
    .array(z.object({ name: z.string().trim().max(100, "Keep it under 100 characters.") }))
    .max(50),
});

export type ProvisionBusinessValues = z.infer<typeof provisionBusinessSchema>;
export type CreateBranchFormInput = z.input<typeof createBranchFormSchema>;
export type CreateBranchFormValues = z.output<typeof createBranchFormSchema>;

export const createBranchActionSchema = z.object({
  businessId: z.uuid(),
  idempotencyKey: z.string().min(8).max(128),
  values: createBranchFormSchema,
});
