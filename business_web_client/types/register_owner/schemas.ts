import { z } from "zod";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/types/reset_password/schemas";

const uuid = (label: string) => z.string().trim().pipe(z.uuid(`Enter the ${label} from the email.`));

export const registerOwnerSchema = z
  .object({
    name: z.string().trim().min(1, "Enter your full name.").max(160, "Use 160 characters or fewer."),
    email: z.string().trim().min(1, "Enter your email.").max(320).pipe(z.email("Enter a valid email address.")),
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
      .max(PASSWORD_MAX_LENGTH, `Use ${PASSWORD_MAX_LENGTH} characters or fewer.`),
    confirmPassword: z.string().min(1, "Confirm your password."),
    redeemCode: z.string().trim().min(1, "Enter the redemption code.").max(128),
    businessId: uuid("business ID"),
    branchId: uuid("branch ID"),
    terminalCode: z.string().trim().min(1, "Enter the terminal activation code.").max(64),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export type RegisterOwnerValues = z.infer<typeof registerOwnerSchema>;
