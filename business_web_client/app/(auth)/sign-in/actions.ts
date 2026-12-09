"use server";

import { ApiError } from "@/api/errors";
import { requestPasswordReset } from "@/api/auth";
import { loginBusinessUser } from "@/api/session";
import { runAction, invalidInput } from "@/lib/action";
import { setSessionCookies } from "@/lib/auth/session";
import type { ActionResult } from "@/types/shared/action";
import type { SignInResult } from "@/types/shared/auth";
import { forgotPasswordSchema, signInSchema } from "@/types/sign_in/schemas";

export async function signInAction(input: unknown): Promise<SignInResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return { ok: false, status: 400 };

  try {
    const { email, password, rememberMe } = parsed.data;
    // `remember` decides the backend's access/refresh lifetimes (15 minutes + browser-session cookie vs 7 days).
    await setSessionCookies(await loginBusinessUser({ email, password, remember: rememberMe }));
    return { ok: true };
  } catch (error) {
    return { ok: false, status: error instanceof ApiError ? error.status : 0 };
  }
}

/** Public call. Always answered with 202 by the API, so it never reveals whether the email has an account. */
export async function forgotPasswordAction(input: unknown): Promise<ActionResult<{ message: string }>> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalidInput;
  return runAction(() => requestPasswordReset(parsed.data.email));
}
