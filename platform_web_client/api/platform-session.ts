import "server-only";

import { ApiError, apiRequest } from "@/api/client";
import type { PlatformTokens } from "@/types/shared/auth";
import type { PlatformSignInRequest, PlatformSignInResponse } from "@/types/sign_in/api";

/**
 * The backend sends web clients the access token in the body but the refresh token only as
 * `Set-Cookie: refresh_token=...` (scoped to the API path, so a browser never forwards it to
 * this app). These server-side calls read it from the response headers instead.
 */
const BACKEND_REFRESH_COOKIE = "refresh_token";

type TokenBody = { accessToken: string; expiresIn: number };

function readBackendRefreshCookie(headers: Headers): { token: string; maxAgeSec?: number } {
  for (const cookie of headers.getSetCookie()) {
    const [pair, ...attributes] = cookie.split(";").map((part) => part.trim());
    if (!pair.startsWith(`${BACKEND_REFRESH_COOKIE}=`)) continue;

    const token = decodeURIComponent(pair.slice(BACKEND_REFRESH_COOKIE.length + 1));
    if (!token) continue;

    const maxAge = attributes
      .find((attribute) => attribute.toLowerCase().startsWith("max-age="))
      ?.slice("max-age=".length);
    const maxAgeSec = maxAge && /^\d+$/.test(maxAge) ? Number(maxAge) : undefined;
    return { token, maxAgeSec };
  }
  throw new ApiError(502, "The API did not return a refresh token.");
}

function toTokens({ accessToken, expiresIn }: TokenBody, headers: Headers): PlatformTokens {
  const refresh = readBackendRefreshCookie(headers);
  return {
    accessToken,
    expiresInSec: expiresIn,
    refreshToken: refresh.token,
    refreshMaxAgeSec: refresh.maxAgeSec,
  };
}

export async function loginPlatformUser(body: PlatformSignInRequest): Promise<PlatformTokens> {
  const { data, headers } = await apiRequest<PlatformSignInResponse & TokenBody>(
    "/platform/user/login",
    { method: "POST", body, cache: "no-store" },
  );
  return toTokens(data, headers);
}

/** Rotates the refresh token. A reused token revokes the session, so callers must not retry. */
export async function refreshPlatformSession(refreshToken: string): Promise<PlatformTokens> {
  const { data, headers } = await apiRequest<TokenBody>("/platform/user/refresh", {
    method: "POST",
    body: { refreshToken },
    cache: "no-store",
  });
  return toTokens(data, headers);
}

/** Public and idempotent on the backend: needs no access token, answers 204 even for unknown tokens. */
export async function logoutPlatformUser(refreshToken: string): Promise<void> {
  await apiRequest("/platform/user/logout", {
    method: "POST",
    body: { refreshToken },
    cache: "no-store",
  });
}
