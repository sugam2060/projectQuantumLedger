"use client";

import { useMutation } from "@tanstack/react-query";
import { registerOwnerAction } from "@/app/(auth)/register-owner/actions";
import { unwrap } from "@/lib/action-client";
import type { RegisterOwnerValues } from "@/types/register_owner/schemas";

export function useRegisterOwner() {
  return useMutation({
    mutationFn: async (values: RegisterOwnerValues) => unwrap(await registerOwnerAction(values)),
  });
}
