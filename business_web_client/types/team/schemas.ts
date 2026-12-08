import { z } from "zod";

const uuid = z.uuid();

/** Backend limit: 20 addresses per invitation request. */
export const MAX_INVITE_EMAILS = 20;

/** Splits pasted text on commas, semicolons, spaces and newlines; lower-cases and de-duplicates. */
export function parseEmails(raw: string): string[] {
  return [...new Set(raw.split(/[\s,;]+/).map((email) => email.trim().toLowerCase()).filter(Boolean))];
}

export const inviteFormSchema = z.object({
  emails: z
    .string()
    .min(1, "Enter at least one email address.")
    .superRefine((raw, ctx) => {
      const emails = parseEmails(raw);
      if (emails.length === 0) ctx.addIssue({ code: "custom", message: "Enter at least one email address." });
      if (emails.length > MAX_INVITE_EMAILS)
        ctx.addIssue({ code: "custom", message: `Invite up to ${MAX_INVITE_EMAILS} people at a time.` });
      const bad = emails.find((email) => !z.email().safeParse(email).success);
      if (bad) ctx.addIssue({ code: "custom", message: `"${bad}" is not a valid email address.` });
    }),
  roleId: uuid.or(z.literal("")).refine((value) => value !== "", "Choose a role."),
  branchId: uuid.or(z.literal("")),
});

export const inviteRequestSchema = z.object({
  emails: z.array(z.email()).min(1).max(MAX_INVITE_EMAILS),
  roleId: uuid,
  branchId: uuid.optional(),
});

export type InviteFormValues = z.infer<typeof inviteFormSchema>;

export const roleFormSchema = z.object({
  name: z.string().trim().min(1, "Enter a role name.").max(60, "Use 60 characters or fewer."),
  description: z.string().trim().max(200, "Use 200 characters or fewer."),
  branchId: uuid.or(z.literal("")),
  permissions: z.array(z.string()).min(1, "Grant at least one permission."),
});

export const roleCreateRequestSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(200).optional(),
  branchId: uuid.optional(),
  permissions: z.array(z.string().min(1)).min(1),
});

export const roleUpdateRequestSchema = z.object({
  roleId: uuid,
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(200),
  permissions: z.array(z.string().min(1)).min(1),
});

export type RoleFormValues = z.infer<typeof roleFormSchema>;

export const memberUpdateRequestSchema = z.object({
  userId: uuid,
  roleId: uuid.optional(),
  /** `null` makes the member business-wide. */
  branchId: uuid.nullable().optional(),
});

export const overrideRequestSchema = z.object({
  userId: uuid,
  permissionKey: z.string().regex(/^[a-z]+:[a-z]+$/),
  effect: z.enum(["allow", "deny", "inherit"]),
});

export const idRequestSchema = z.object({ id: uuid });
