import { apiFetch } from "@/api/client";
import type { ForgotPasswordResponse } from "@/types/sign_in/api";

/**
 * Public call: the emailed token is the credential. The backend answers 204 and signs the
 * account out on every device; a bad, used or expired token is a 400.
 */
export function resetPlatformPassword(token: string, newPassword: string) {
  return apiFetch<Record<string, never>>("/platform/user/reset-password", {
    method: "POST",
    body: { token, newPassword },
    cache: "no-store",
  });
}

/** Public call made straight from the browser (no session involved). */
export function requestPlatformPasswordReset(email: string) {
  return apiFetch<ForgotPasswordResponse>("/platform/user/forgot-password", {
    method: "POST",
    body: { email },
  });
}
