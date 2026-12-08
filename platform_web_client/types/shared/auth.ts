/** Tokens the Next server holds for a platform session (never sent to the browser as JS-readable data). */
export type PlatformTokens = {
  accessToken: string;
  /** Seconds until the access token expires (backend `expiresIn`). */
  expiresInSec: number;
  refreshToken: string;
  /** `Max-Age` of the backend's refresh cookie; undefined means a browser-session cookie. */
  refreshMaxAgeSec?: number;
};

export type SignInResult = { ok: true } | { ok: false; status: number };

export type RefreshResult = { ok: true; rotated: boolean; next: string } | { ok: false };

export type SignOutState =
  | { status: "idle" }
  /** Cookies are cleared but the backend could not confirm the session was revoked. */
  | { status: "unconfirmed" };
