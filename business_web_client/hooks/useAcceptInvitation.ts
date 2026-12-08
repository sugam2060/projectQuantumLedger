"use client";

import { useMutation } from "@tanstack/react-query";
import { acceptInvitationAction } from "@/app/(auth)/invitations/accept/actions";
import { unwrap } from "@/lib/action-client";

export type AcceptInput = {
  token: string;
  password: string;
  name?: string;
  confirmResignation?: boolean;
};

export function useAcceptInvitation() {
  return useMutation({
    mutationFn: async (input: AcceptInput) => unwrap(await acceptInvitationAction(input)),
  });
}
