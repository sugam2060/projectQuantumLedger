"use server";

import { acceptInvitation } from "@/api/auth";
import { invalidInput, runAction } from "@/lib/action";
import type { ActionResult } from "@/types/shared/action";
import { acceptInvitationSchema } from "@/types/accept_invitation/schemas";

export async function acceptInvitationAction(
  input: unknown,
): Promise<ActionResult<{ businessId: string; accountCreated: boolean }>> {
  const parsed = acceptInvitationSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  const result = await runAction(() => acceptInvitation(parsed.data));
  if (!result.ok) return result;
  return { ok: true, data: { businessId: result.data.businessId, accountCreated: result.data.accountCreated } };
}
