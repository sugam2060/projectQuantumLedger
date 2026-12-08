"use client";

import { useMutation } from "@tanstack/react-query";
import { signInAction } from "@/app/(auth)/sign-in/actions";
import { ApiError } from "@/api/client";
import type { SignInValues } from "@/types/sign_in/schemas";

export function usePlatformSignIn() {
  return useMutation({
    mutationFn: async (values: SignInValues) => {
      const result = await signInAction(values);
      // Status 0 means the API was unreachable; the form maps it to a generic message.
      if (!result.ok) throw new ApiError(result.status, "Sign-in failed");
      return result;
    },
  });
}
