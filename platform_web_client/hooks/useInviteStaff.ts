"use client";

import { useMutation } from "@tanstack/react-query";
import { inviteStaffAction } from "@/app/(app)/team/actions";
import type { InviteFormValues } from "@/types/team/schemas";

export function useInviteStaff() {
  return useMutation({
    mutationFn: (variables: { idempotencyKey: string; values: InviteFormValues }) =>
      inviteStaffAction(variables),
  });
}
