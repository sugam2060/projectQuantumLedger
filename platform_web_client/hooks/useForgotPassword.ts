"use client";

import { useMutation } from "@tanstack/react-query";
import { requestPlatformPasswordReset } from "@/api/platform-auth";

export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) => requestPlatformPasswordReset(email),
  });
}
