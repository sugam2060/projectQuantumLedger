import "server-only";

import { redirect } from "next/navigation";
import { apiFetch, type ApiRequestInit } from "@/api/client";
import { ApiError } from "@/api/errors";
import { SIGN_OUT_PATH } from "@/lib/auth/constants";
import { verifySession } from "@/lib/auth/dal";

type AuthedInit = Omit<ApiRequestInit, "accessToken">;

/**
 * Calls the backend with the session's access token. Every read and every Server Action goes
 * through here, so the session is verified on each call (see lib/auth/dal.ts).
 *
 * A 401 with a locally valid token means the server revoked the session (password reset, sign-out
 * everywhere, membership ended). Refreshing would loop, so the user is sent to the sign-out page,
 * which clears the cookies.
 */
export async function authedFetch<T>(path: string, init: AuthedInit = {}): Promise<T> {
  const { accessToken } = await verifySession();
  try {
    return await apiFetch<T>(path, { ...init, accessToken });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect(`${SIGN_OUT_PATH}?reason=expired`);
    }
    throw error;
  }
}
