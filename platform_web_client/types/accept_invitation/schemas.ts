import { z } from "zod";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/types/reset_password/schemas";

// Mirrors the backend token format (43 URL-safe characters).
export const INVITATION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const password = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`);

export const acceptInvitationFormSchema = z
  .object({
    password,
    confirmPassword: z.string().min(1, "Confirm your password."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export const acceptInvitationRequestSchema = z.object({
  token: z.string().regex(INVITATION_TOKEN_PATTERN),
  password,
});

export type AcceptInvitationFormValues = z.infer<typeof acceptInvitationFormSchema>;
