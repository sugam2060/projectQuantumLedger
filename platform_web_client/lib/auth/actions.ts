"use server";

import { redirect } from "next/navigation";
import { logoutPlatformUser, refreshPlatformSession } from "@/api/platform-session";
import type { PlatformTokens, RefreshResult, SignOutState } from "@/types/shared/auth";
import { SIGN_IN_PATH } from "./constants";
import { safeNext } from "./redirect";
import {
  clearSessionCookies,
  hasValidAccessToken,
  readRefreshToken,
  setSessionCookies,
} from "./session";

/**
 * Secondary guard against concurrent rotations of the same refresh token inside ONE server
 * process (the backend revokes the whole session when a rotated token is reused). It does not
 * cover several instances or serverless invocations: see "Deployment constraints" in AGENTS.md.
 * Callers share the backend result and each sets the cookies on its own response.
 */
const rotationsInFlight = new Map<string, Promise<PlatformTokens>>();

function rotateOnce(refreshToken: string): Promise<PlatformTokens> {
  const existing = rotationsInFlight.get(refreshToken);
  if (existing) return existing;

  const rotation = refreshPlatformSession(refreshToken).finally(() => {
    rotationsInFlight.delete(refreshToken);
  });
  rotationsInFlight.set(refreshToken, rotation);
  return rotation;
}

/**
 * Called from /auth/refresh (the only place the refresh cookie is sent). Rotates the session
 * unless another tab or request already refreshed it.
 */
export async function refreshSessionAction(next: string): Promise<RefreshResult> {
  const target = safeNext(next);

  if (await hasValidAccessToken()) {
    return { ok: true, rotated: false, next: target };
  }

  const refreshToken = await readRefreshToken();
  if (!refreshToken) {
    await clearSessionCookies();
    return { ok: false };
  }

  try {
    await setSessionCookies(await rotateOnce(refreshToken));
    return { ok: true, rotated: true, next: target };
  } catch {
    await clearSessionCookies();
    return { ok: false };
  }
}

/**
 * Sign-out. The backend logout is public and needs no access token, so an expired access
 * token does not matter. Both cookies are ALWAYS cleared, even if the backend call fails; in
 * that case the refresh token stays valid server-side until it expires, so the caller is told
 * the server session could not be confirmed as ended.
 */
export async function signOutAction(): Promise<SignOutState> {
  const refreshToken = await readRefreshToken();
  let revoked = true;

  try {
    if (refreshToken) await logoutPlatformUser(refreshToken);
  } catch {
    revoked = false;
  } finally {
    await clearSessionCookies();
  }

  if (!revoked) return { status: "unconfirmed" };
  redirect(SIGN_IN_PATH);
}
