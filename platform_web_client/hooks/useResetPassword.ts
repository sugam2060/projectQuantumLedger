"use client";

import { useMutation } from "@tanstack/react-query";
import { resetPasswordAction } from "@/app/(auth)/reset-password/actions";
import { ApiError } from "@/api/client";
import type { ResetPasswordRequest } from "@/types/reset_password/schemas";

export function useResetPassword() {
  return useMutation({
    mutationFn: async (request: ResetPasswordRequest) => {
      const result = await resetPasswordAction(request);
      // Status 0 means the API was unreachable; the form maps it to a generic message.
      if (!result.ok) throw new ApiError(result.status, "Password reset failed");
      return result;
    },
  });
}
