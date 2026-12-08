"use server";

import { acceptPlatformInvitation } from "@/api/platform-users";
import { runAction } from "@/lib/actions/run";
import { acceptInvitationRequestSchema } from "@/types/accept_invitation/schemas";
import type { ActionResult } from "@/types/shared/api";

/**
 * Public on purpose: the invitee has no account or session yet, so there is nothing for
 * verifySession() to check. The emailed single-use token is the credential; the backend validates
 * it and rate-limits this route.
 */
export async function acceptInvitationAction(input: unknown): Promise<ActionResult<null>> {
  const parsed = acceptInvitationRequestSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, status: 400, message: "This invitation link is not valid." };
  }
  const result = await runAction(() => acceptPlatformInvitation(parsed.data.token, parsed.data.password));
  return result.ok ? { ok: true, data: null } : result;
}
