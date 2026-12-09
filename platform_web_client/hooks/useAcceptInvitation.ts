"use client";

import { useMutation } from "@tanstack/react-query";
import { acceptInvitationAction } from "@/app/(auth)/accept-invitation/actions";

export function useAcceptInvitation() {
  return useMutation({
    mutationFn: (request: { token: string; password: string }) => acceptInvitationAction(request),
  });
}
