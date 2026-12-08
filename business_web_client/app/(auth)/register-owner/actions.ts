"use server";

import { registerOwner } from "@/api/auth";
import { invalidInput, runAction } from "@/lib/action";
import type { ActionResult } from "@/types/shared/action";
import { registerOwnerSchema } from "@/types/register_owner/schemas";

export async function registerOwnerAction(input: unknown): Promise<ActionResult<{ message: string }>> {
  const parsed = registerOwnerSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const { password, email, name, redeemCode, businessId, branchId, terminalCode } = parsed.data;
  return runAction(() =>
    registerOwner({ password, name, redeemCode, businessId, branchId, terminalCode, email: email.toLowerCase() }),
  );
}
