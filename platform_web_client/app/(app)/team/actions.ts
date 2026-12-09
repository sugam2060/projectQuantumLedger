"use server";

import { invitePlatformUser, revokeInvitation } from "@/api/platform-users";
import { runAction } from "@/lib/actions/run";
import { verifySession } from "@/lib/auth/dal";
import { inviteActionSchema } from "@/types/team/schemas";
import type { InvitePlatformUserResponse } from "@/types/team/api";
import type { ActionResult } from "@/types/shared/api";
import { z } from "zod";

export async function inviteStaffAction(
  input: z.input<typeof inviteActionSchema>,
): Promise<ActionResult<InvitePlatformUserResponse>> {
  await verifySession("/team");
  const parsed = inviteActionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, status: 400, message: "Some details are invalid. Check the form and try again." };
  }
  const { idempotencyKey, values } = parsed.data;
  return runAction(() => invitePlatformUser(values, idempotencyKey));
}

export async function revokeInvitationAction(invitationId: string): Promise<ActionResult<{ message: string }>> {
  await verifySession("/team?view=invitations");
  const parsed = z.uuid().safeParse(invitationId);
  if (!parsed.success) {
    return { ok: false, status: 400, message: "That invitation could not be found." };
  }
  return runAction(() => revokeInvitation(parsed.data));
}
