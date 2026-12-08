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
  ? "__Host-fortis_business_access"
  : "fortis_business_access";
export const REFRESH_COOKIE = isProd
  ? "__Secure-fortis_business_refresh"
  : "fortis_business_refresh";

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

/**
 * Paths reachable without a session. Everything else is protected. `/invitations` is the emailed
 * invitation link (`/invitations/accept?token=`); `/request-business` and `/register-owner` are the
 * onboarding pages for a business that has no account yet.
 */
export const PUBLIC_PATH_PREFIXES = [
  SIGN_IN_PATH,
  RESET_PASSWORD_PATH,
  "/request-business",
  "/register-owner",
  "/invitations",
  "/auth",
] as const;

export const NAVIGATOR_LOCK_NAME = "fortis-session-refresh";
