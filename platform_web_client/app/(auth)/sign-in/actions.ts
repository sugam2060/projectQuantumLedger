"use server";

import { ApiError } from "@/api/client";
import { loginPlatformUser } from "@/api/platform-session";
import { setSessionCookies } from "@/lib/auth/session";
import type { SignInResult } from "@/types/shared/auth";
import { signInSchema } from "@/types/sign_in/schemas";

export async function signInAction(input: unknown): Promise<SignInResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return { ok: false, status: 400 };

  try {
    // rememberMe is UI-only: the platform API always issues a persistent session.
    const { email, password } = parsed.data;
    await setSessionCookies(await loginPlatformUser({ email, password }));
    return { ok: true };
  } catch (error) {
    return { ok: false, status: error instanceof ApiError ? error.status : 0 };
  }
}
