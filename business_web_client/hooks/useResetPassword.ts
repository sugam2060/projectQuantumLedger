"use client";

import { useMutation } from "@tanstack/react-query";
import { resetPasswordAction } from "@/app/(auth)/reset-password/actions";
import { ApiError } from "@/api/errors";

export function useResetPassword() {
  return useMutation({
    mutationFn: async (values: { token: string; password: string }) => {
      const result = await resetPasswordAction(values);
      if (!result.ok) throw new ApiError(result.status, "Reset failed");
      return result;
    },
  });
}
