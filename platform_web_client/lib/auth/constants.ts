// Shared by proxy.ts (Node runtime), Server Actions and client code. No server-only imports here.

const isProd = process.env.NODE_ENV === "production";

/**
 * Cookie prefixes need `Secure`, which browsers reject on plain-http dev origins, so the
 * prefixed names are used in production only.
 *
 * - `__Host-` (access): requires Secure, path=/ and no Domain.
 * - `__Secure-` (refresh): requires Secure only. `__Host-` is not usable because the refresh
 *   cookie is scoped to /auth.
 */
export const ACCESS_COOKIE = isProd
  ? "__Host-fortis_platform_access"
  : "fortis_platform_access";
export const REFRESH_COOKIE = isProd
  ? "__Secure-fortis_platform_refresh"
  : "fortis_platform_refresh";

export const COOKIE_SECURE = isProd;
export const ACCESS_COOKIE_PATH = "/";
/** Only /auth/* pages and their Server Actions receive the refresh token (proxy.ts never sees it). */
export const REFRESH_COOKIE_PATH = "/auth";

export const SIGN_IN_PATH = "/sign-in";
export const REFRESH_PATH = "/auth/refresh";
export const SIGN_OUT_PATH = "/auth/sign-out";
export const RESET_PASSWORD_PATH = "/reset-password";
/** Where users land after signing in: the dashboard. */
export const SIGNED_IN_HOME = "/";

/** Paths reachable without a session. Everything else is protected. */
export const ACCEPT_INVITATION_PATH = "/accept-invitation";

export const PUBLIC_PATH_PREFIXES = [
  SIGN_IN_PATH,
  RESET_PASSWORD_PATH,
  ACCEPT_INVITATION_PATH,
  // Invitation emails link to /accept/invite/<token>.
  "/accept/invite",
  "/auth",
] as const;

export const NAVIGATOR_LOCK_NAME = "fortis-session-refresh";
