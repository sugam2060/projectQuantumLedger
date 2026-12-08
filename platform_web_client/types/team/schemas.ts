import { z } from "zod";
import { PLATFORM_ROLES } from "@/lib/auth/permissions";

export const inviteFormSchema = z.object({
  name: z.string().trim().min(1, "Enter the person's full name.").max(160, "Keep it under 160 characters."),
  email: z
    .string()
    .trim()
    .min(1, "Enter a work email.")
    .pipe(z.email("Enter a valid email address.")),
  role: z.enum(PLATFORM_ROLES),
});

export const inviteActionSchema = z.object({
  idempotencyKey: z.string().min(8).max(128),
  values: inviteFormSchema,
});

export type InviteFormValues = z.infer<typeof inviteFormSchema>;
