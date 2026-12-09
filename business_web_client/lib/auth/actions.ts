"use server";

import { redirect } from "next/navigation";
import { logoutBusinessUser, refreshBusinessSession } from "@/api/session";
import type { BusinessTokens, RefreshResult, SignOutState } from "@/types/shared/auth";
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
 * process (the backend revokes every session of the user when a rotated token is reused). It does not
 * cover several instances or serverless invocations: see "Deployment constraints" in AGENTS.md.
 * Callers share the backend result and each sets the cookies on its own response.
 */
const rotationsInFlight = new Map<string, Promise<BusinessTokens>>();

function rotateOnce(refreshToken: string): Promise<BusinessTokens> {
  const existing = rotationsInFlight.get(refreshToken);
  if (existing) return existing;

  const rotation = refreshBusinessSession(refreshToken).finally(() => {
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
    if (refreshToken) await logoutBusinessUser(refreshToken);
  } catch {
    revoked = false;
  } finally {
    await clearSessionCookies();
  }

  if (!revoked) return { status: "unconfirmed" };
  redirect(SIGN_IN_PATH);
}
