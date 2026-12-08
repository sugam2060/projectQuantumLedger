"use server";

import { activateTerminal, resetTerminalActivation, revokeTerminal, updateTerminal } from "@/api/terminals";
import { invalidInput, runAction } from "@/lib/action";
import { getAppContext } from "@/lib/auth/context";
import type { ActionResult } from "@/types/shared/action";
import type { Terminal } from "@/types/shared/api";
import { terminalActivateSchema, terminalIdSchema, terminalUpdateRequestSchema } from "@/types/terminals/schemas";

// The business always comes from the session, never from the client.

export async function updateTerminalAction(input: unknown): Promise<ActionResult<Terminal>> {
  const parsed = terminalUpdateRequestSchema.safeParse(input);
  if (!parsed.success || (!parsed.data.name && !parsed.data.status)) return invalidInput;
  const { businessId } = await getAppContext();
  const { terminalId, ...body } = parsed.data;
  return runAction(() => updateTerminal(businessId, terminalId, body));
}

export async function revokeTerminalAction(input: unknown): Promise<ActionResult<Terminal>> {
  const parsed = terminalIdSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { businessId } = await getAppContext();
  return runAction(() => revokeTerminal(businessId, parsed.data.terminalId));
}

export async function activateTerminalAction(input: unknown): Promise<ActionResult<{ id: string; name: string; status: string }>> {
  const parsed = terminalActivateSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { businessId } = await getAppContext();
  return runAction(() => activateTerminal(businessId, parsed.data.branchId, parsed.data.terminalCode));
}

export async function resetTerminalActivationAction(input: unknown): Promise<ActionResult<Terminal>> {
  const parsed = terminalIdSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { businessId } = await getAppContext();
  return runAction(() => resetTerminalActivation(businessId, parsed.data.terminalId));
}
