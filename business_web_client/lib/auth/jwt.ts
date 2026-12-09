const CLOCK_SKEW_SECONDS = 5;

function decodePayload(token: string): Record<string, unknown> | null {
  const payload = token.split(".")[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    const parsed: unknown = JSON.parse(json);
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Seconds until the token's `exp` (0 when it cannot be read). Decoded WITHOUT verifying the signature. */
export function accessTokenLifetimeSec(token: string): number {
  const exp = decodePayload(token)?.exp;
  return typeof exp === "number" ? Math.max(0, Math.floor(exp - Date.now() / 1000)) : 0;
}

/**
 * Optimistic expiry check. Decodes the JWT payload WITHOUT verifying the signature (the web
 * client has no signing secret). Good enough for routing decisions in proxy.ts; the backend
 * verifies the signature on every API call, which is the real enforcement.
 */
export function accessTokenIsValid(token: string | undefined): boolean {
  if (!token) return false;
  return accessTokenLifetimeSec(token) > CLOCK_SKEW_SECONDS;
}
