import "server-only";

import { redirect } from "next/navigation";
import { ApiError, apiFetch } from "@/api/client";
import { verifySession } from "@/lib/auth/dal";
import { REFRESH_PATH } from "@/lib/auth/constants";

type PlatformRequestInit = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  /** Where the user returns after a silent session refresh. */
  returnTo?: string;
};

/**
 * Authenticated call to the platform API from the server. Runs verifySession() first, sends the
 * access token, and sends the user through the silent refresh page when the backend answers 401
 * (a token that expired between the cookie check and the call). Never cached.
 */
export async function platformRequest<T>(path: string, init: PlatformRequestInit = {}): Promise<T> {
  const { accessToken } = await verifySession(init.returnTo);
  try {
    return await apiFetch<T>(path, {
      method: init.method ?? "GET",
      body: init.body,
      headers: init.headers,
      accessToken,
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect(`${REFRESH_PATH}?next=${encodeURIComponent(init.returnTo ?? "/")}`);
    }
    throw error;
  }
}
