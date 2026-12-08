"use client";

import { useMutation } from "@tanstack/react-query";
import { forgotPasswordAction } from "@/app/(auth)/sign-in/actions";
import { unwrap } from "@/lib/action-client";

export function useForgotPassword() {
  return useMutation({
    mutationFn: async (email: string) => unwrap(await forgotPasswordAction({ email })),
  });
}
