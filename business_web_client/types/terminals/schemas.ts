import { z } from "zod";

export const renameTerminalFormSchema = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(100, "Use 100 characters or fewer."),
});

export const terminalUpdateRequestSchema = z.object({
  terminalId: z.uuid(),
  name: z.string().trim().min(1).max(100).optional(),
  status: z.enum(["active", "maintenance"]).optional(),
});

export const terminalIdSchema = z.object({ terminalId: z.uuid() });

export const terminalActivateSchema = z.object({
  branchId: z.uuid(),
  terminalCode: z.string().trim().min(1).max(64),
});

export const TERMINAL_STATUSES = ["active", "inactive", "maintenance", "revoked"] as const;
