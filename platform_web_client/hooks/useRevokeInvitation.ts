"use client";

import { useMutation } from "@tanstack/react-query";
import { revokeInvitationAction } from "@/app/(app)/team/actions";

export function useRevokeInvitation() {
  return useMutation({ mutationFn: (invitationId: string) => revokeInvitationAction(invitationId) });
}
