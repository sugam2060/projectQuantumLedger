import { z } from "zod";

// Same limits as the backend (PASSWORD_MIN_LENGTH / PASSWORD_MAX_LENGTH in password.service.ts).
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`);

export const resetPasswordSchema = z
  .object({
    password: newPassword,
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

/** What the Server Action receives: the emailed token plus the new password. */
export const resetPasswordRequestSchema = z.object({
  token: z.string().trim().min(1),
  password: newPassword,
});

export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;
