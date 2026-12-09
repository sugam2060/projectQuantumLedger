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

export type ProvisionBusinessValues = z.infer<typeof provisionBusinessSchema>;

export const logsScopeSchema = z.object({
  businessId: z.uuid(),
  branchId: z.uuid().optional(),
  terminalId: z.uuid().optional(),
  cursor: z.string().max(2048).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});
