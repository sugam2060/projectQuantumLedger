import { z } from "zod";
import { idempotencyKeySchema } from "@/types/settings/schemas";

export const REQUEST_KINDS = ["branch_create", "terminal_create", "terminal_revoke", "branch_revoke"] as const;
export const REQUEST_STATUSES = ["awaiting_payment", "paid", "provisioned", "rejected", "cancelled", "completed"] as const;
export const PAYMENT_PROVIDERS = ["esewa", "khalti", "fonepay"] as const;

export { idempotencyKeySchema };

export const MAX_TERMINAL_NAMES = 20;
export const REASON_MIN_LENGTH = 10;
export const REASON_MAX_LENGTH = 500;

const terminalName = z.string().trim().min(1, "Enter a terminal name.").max(100, "Use 100 characters or fewer.");

/** Unique (case-insensitive) names, at least one. Used for the wire body and, mapped, for the forms. */
const terminalNames = z
  .array(terminalName)
  .min(1, "Add at least one terminal.")
  .max(MAX_TERMINAL_NAMES, `Request at most ${MAX_TERMINAL_NAMES} terminals at a time.`)
  .refine((names) => new Set(names.map((name) => name.toLowerCase())).size === names.length, "Terminal names must be different.");

const reason = z
  .string()
  .trim()
  .min(REASON_MIN_LENGTH, `Explain the reason in at least ${REASON_MIN_LENGTH} characters.`)
  .max(REASON_MAX_LENGTH, `Use ${REASON_MAX_LENGTH} characters or fewer.`);

const branchBody = z.object({
  name: z.string().trim().min(1, "Enter a branch name.").max(160, "Use 160 characters or fewer."),
  code: z.string().trim().min(1, "Enter a branch code.").max(32, "Use 32 characters or fewer."),
  address: z.string().trim().max(255, "Use 255 characters or fewer.").optional(),
  contactNumber: z.string().trim().max(32, "Use 32 characters or fewer.").optional(),
  terminalNames,
});

/** Exactly the POST /businesses/:id/service-requests body. */
export const createServiceRequestSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("branch_create"), branch: branchBody }),
  z.object({ kind: z.literal("terminal_create"), branchId: z.uuid(), terminalNames }),
  z.object({ kind: z.literal("terminal_revoke"), terminalId: z.uuid(), reason }),
  z.object({ kind: z.literal("branch_revoke"), branchId: z.uuid(), reason }),
]);
export type CreateServiceRequestBody = z.infer<typeof createServiceRequestSchema>;

// Form schemas (react-hook-form field arrays need objects, so names are `{ name }` rows).
const nameRows = z
  .array(z.object({ name: terminalName }))
  .min(1, "Add at least one terminal.")
  .max(MAX_TERMINAL_NAMES, `Request at most ${MAX_TERMINAL_NAMES} terminals at a time.`)
  .refine((rows) => new Set(rows.map((row) => row.name.toLowerCase())).size === rows.length, "Terminal names must be different.");

export const requestBranchFormSchema = z.object({
  name: branchBody.shape.name,
  code: branchBody.shape.code,
  address: z.string().trim().max(255, "Use 255 characters or fewer."),
  contactNumber: z.string().trim().max(32, "Use 32 characters or fewer."),
  terminals: nameRows,
});
export type RequestBranchFormValues = z.infer<typeof requestBranchFormSchema>;

export const requestTerminalsFormSchema = z.object({
  branchId: z.uuid("Choose a branch."),
  terminals: nameRows,
});
export type RequestTerminalsFormValues = z.infer<typeof requestTerminalsFormSchema>;

export const revocationFormSchema = z.object({ reason });
export type RevocationFormValues = z.infer<typeof revocationFormSchema>;

export function branchFormToBody(values: RequestBranchFormValues): CreateServiceRequestBody {
  return {
    kind: "branch_create",
    branch: {
      name: values.name.trim(),
      code: values.code.trim(),
      ...(values.address ? { address: values.address } : {}),
      ...(values.contactNumber ? { contactNumber: values.contactNumber } : {}),
      terminalNames: values.terminals.map((row) => row.name.trim()),
    },
  };
}

export function terminalsFormToBody(values: RequestTerminalsFormValues): CreateServiceRequestBody {
  return { kind: "terminal_create", branchId: values.branchId, terminalNames: values.terminals.map((row) => row.name.trim()) };
}

// Payment
export const initiatePaymentSchema = z.object({ requestId: z.uuid(), provider: z.enum(PAYMENT_PROVIDERS) });

/** Provider return query string, forwarded untouched. Bounded so a crafted URL cannot send a huge body. */
export const returnParamsSchema = z.record(z.string().max(2048), z.string().max(4096)).refine((params) => Object.keys(params).length <= 40);

export const verifyPaymentSchema = z.object({
  requestId: z.uuid(),
  paymentId: z.uuid(),
  params: returnParamsSchema,
});

/** What a redirect target must look like before the browser follows it. */
export const paymentInitiationSchema = z.object({
  paymentId: z.string(),
  provider: z.enum(PAYMENT_PROVIDERS),
  method: z.enum(["GET", "POST"]),
  url: z.url({ protocol: /^https?$/ }),
  fields: z.record(z.string(), z.string()).nullable(),
});

// Payload shapes by kind, for the detail view.
export const payloadSchemas = {
  branch_create: z.object({
    branch: z.object({
      name: z.string(),
      code: z.string(),
      address: z.string().nullish(),
      contactNumber: z.string().nullish(),
      terminalNames: z.array(z.string()),
    }),
  }),
  terminal_create: z.object({ branchId: z.string(), terminalNames: z.array(z.string()) }),
  terminal_revoke: z.object({ terminalId: z.string(), reason: z.string() }),
  branch_revoke: z.object({ branchId: z.string(), reason: z.string() }),
} as const;

export const requestListSearchSchema = z.object({
  kind: z.enum(REQUEST_KINDS).optional().catch(undefined),
  status: z.enum(REQUEST_STATUSES).optional().catch(undefined),
  cursor: z.string().max(512).optional().catch(undefined),
});
