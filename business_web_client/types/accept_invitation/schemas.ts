import { z } from "zod";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/types/reset_password/schemas";

/** Opaque token of the emailed link (43 URL-safe base64 characters). */
export const invitationTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

/** Existing accounts send their password; new accounts also send a name and choose a password. */
export const acceptInvitationSchema = z.object({
  token: invitationTokenSchema,
  password: z.string().min(1, "Enter your password.").max(PASSWORD_MAX_LENGTH),
  name: z.string().trim().max(100, "Use 100 characters or fewer.").optional(),
  confirmResignation: z.boolean().optional(),
});

/** Form schema: a new account needs a name and a policy-length password; an existing one only its password. */
export function acceptFormSchema(accountExists: boolean) {
  return z
    .object({
      name: z.string().trim().max(100, "Use 100 characters or fewer.").optional(),
      password: z.string().min(1, "Enter your password.").max(PASSWORD_MAX_LENGTH),
    })
    .superRefine((values, ctx) => {
      if (accountExists) return;
      if (!values.name) ctx.addIssue({ code: "custom", path: ["name"], message: "Enter your full name." });
      if (values.password.length < PASSWORD_MIN_LENGTH)
        ctx.addIssue({ code: "custom", path: ["password"], message: `Use at least ${PASSWORD_MIN_LENGTH} characters.` });
    });
}

export type AcceptFormValues = z.infer<ReturnType<typeof acceptFormSchema>>;
