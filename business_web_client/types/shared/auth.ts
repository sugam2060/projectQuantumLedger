/** Tokens the Next server holds for a business-user session (never exposed to browser JS). */
export type BusinessTokens = {
  accessToken: string;
  /** Seconds until the access token expires (read from the JWT `exp`; the backend sends "15m"/"7d"). */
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

export type StatusBannerKind = "error" | "success";

export type StatusBannerState = {
  kind: StatusBannerKind;
  title: string;
  message: string;
};
