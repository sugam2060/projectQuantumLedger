import "server-only";

import { cookies } from "next/headers";
import type { BusinessTokens } from "@/types/shared/auth";
import { accessTokenIsValid } from "./jwt";
import {
  ACCESS_COOKIE,
  ACCESS_COOKIE_PATH,
  COOKIE_SECURE,
  REFRESH_COOKIE,
  REFRESH_COOKIE_PATH,
} from "./constants";

const baseOptions = { httpOnly: true, secure: COOKIE_SECURE, sameSite: "lax" } as const;

export async function readAccessToken(): Promise<string | undefined> {
  return (await cookies()).get(ACCESS_COOKIE)?.value;
}

/** Only available on /auth/* requests: the cookie is scoped to that path. */
export async function readRefreshToken(): Promise<string | undefined> {
  return (await cookies()).get(REFRESH_COOKIE)?.value;
}

export async function hasValidAccessToken(): Promise<boolean> {
  return accessTokenIsValid(await readAccessToken());
}

export async function setSessionCookies(tokens: BusinessTokens): Promise<void> {
  const store = await cookies();
  store.set(ACCESS_COOKIE, tokens.accessToken, {
    ...baseOptions,
    path: ACCESS_COOKIE_PATH,
    maxAge: tokens.expiresInSec,
  });
  store.set(REFRESH_COOKIE, tokens.refreshToken, {
    ...baseOptions,
    path: REFRESH_COOKIE_PATH,
    // No maxAge means a browser-session cookie, mirroring the backend cookie.
    ...(tokens.refreshMaxAgeSec === undefined ? {} : { maxAge: tokens.refreshMaxAgeSec }),
  });
}

/**
 * Expires both cookies. Uses `set` with the full attribute set (not `delete`) because browsers
 * ignore a deletion of a `__Host-`/`__Secure-` cookie that lacks `Secure` and the original path.
 */
export async function clearSessionCookies(): Promise<void> {
  const store = await cookies();
  store.set(ACCESS_COOKIE, "", { ...baseOptions, path: ACCESS_COOKIE_PATH, maxAge: 0 });
  store.set(REFRESH_COOKIE, "", { ...baseOptions, path: REFRESH_COOKIE_PATH, maxAge: 0 });
}
