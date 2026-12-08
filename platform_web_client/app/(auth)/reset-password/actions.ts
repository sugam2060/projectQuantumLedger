"use server";

import { ApiError } from "@/api/client";
import { resetPlatformPassword } from "@/api/platform-auth";
import { clearSessionCookies } from "@/lib/auth/session";
import type { ResetPasswordResult } from "@/types/reset_password/api";
import { resetPasswordRequestSchema } from "@/types/reset_password/schemas";

export async function resetPasswordAction(input: unknown): Promise<ResetPasswordResult> {
  const parsed = resetPasswordRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, status: 400 };

  try {
    await resetPlatformPassword(parsed.data.token, parsed.data.password);
    // The backend signs the account out everywhere; drop this browser's stale session too.
    await clearSessionCookies();
    return { ok: true };
  } catch (error) {
    return { ok: false, status: error instanceof ApiError ? error.status : 0 };
  }
}
