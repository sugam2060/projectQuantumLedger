import "server-only";

import { ApiError } from "@/api/errors";
import { apiRequest } from "@/api/client";
import { accessTokenLifetimeSec } from "@/lib/auth/jwt";
import type { BusinessTokens } from "@/types/shared/auth";

/**
 * The backend sends web clients the access token in the body but the refresh token only as
 * `Set-Cookie: refresh_token=...` (scoped to the API path, so a browser never forwards it to
 * this app). These server-side calls read it from the response headers instead.
 */
const BACKEND_REFRESH_COOKIE = "refresh_token";

type TokenBody = { accessToken: string };

function readBackendRefreshCookie(headers: Headers): { token: string; maxAgeSec?: number } {
  for (const cookie of headers.getSetCookie()) {
    const [pair, ...attributes] = cookie.split(";").map((part) => part.trim());
    if (!pair?.startsWith(`${BACKEND_REFRESH_COOKIE}=`)) continue;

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

function toTokens({ accessToken }: TokenBody, headers: Headers): BusinessTokens {
  const refresh = readBackendRefreshCookie(headers);
  return {
    accessToken,
    // The backend reports expiry as a duration string ("15m", "7d"); the JWT `exp` is exact.
    expiresInSec: accessTokenLifetimeSec(accessToken),
    refreshToken: refresh.token,
    refreshMaxAgeSec: refresh.maxAgeSec,
  };
}

export async function loginBusinessUser(body: {
  email: string;
  password: string;
  remember: boolean;
}): Promise<BusinessTokens> {
  const { data, headers } = await apiRequest<TokenBody>("/authentication/login", {
    method: "POST",
    body,
  });
  return toTokens(data, headers);
}

/** Rotates the refresh token. A reused token revokes every session, so callers must not retry. */
export async function refreshBusinessSession(refreshToken: string): Promise<BusinessTokens> {
  const { data, headers } = await apiRequest<TokenBody>("/authentication/refresh", {
    method: "POST",
    body: { refreshToken },
  });
  return toTokens(data, headers);
}

/** Public and idempotent on the backend: needs no access token, answers 204 even for unknown tokens. */
export async function logoutBusinessUser(refreshToken: string): Promise<void> {
  await apiRequest("/authentication/logout", { method: "POST", body: { refreshToken } });
}
