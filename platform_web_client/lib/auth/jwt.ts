const CLOCK_SKEW_SECONDS = 5;

/**
 * Optimistic expiry check. Decodes the JWT payload WITHOUT verifying the signature (the web
 * client has no signing secret). Good enough for routing decisions in proxy.ts; the backend
 * verifies the signature on every API call, which is the real enforcement.
 */
export function accessTokenIsValid(token: string | undefined): boolean {
  if (!token) return false;
  const payload = token.split(".")[1];
  if (!payload) return false;

  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    const { exp } = JSON.parse(json) as { exp?: unknown };
    return typeof exp === "number" && exp - CLOCK_SKEW_SECONDS > Date.now() / 1000;
  } catch {
    return false;
  }
}
