import { PUBLIC_PATH_PREFIXES, SIGNED_IN_HOME, SIGN_IN_PATH } from "./constants";

const DUMMY_ORIGIN = "http://internal.invalid";
const MAX_NEXT_LENGTH = 2048;

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function isSignInPath(pathname: string): boolean {
  return pathname === SIGN_IN_PATH || pathname.startsWith(`${SIGN_IN_PATH}/`);
}

/**
 * Returns a same-origin relative path + query that is safe to redirect to, or the signed-in
 * home. Rejects absolute and protocol-relative URLs, backslashes, control characters, and
 * auth pages (so a bad `next` cannot cause a redirect loop).
 */
export function safeNext(raw: string | null | undefined): string {
  if (!raw || raw.length > MAX_NEXT_LENGTH) return SIGNED_IN_HOME;
  if (!raw.startsWith("/") || raw.startsWith("//")) return SIGNED_IN_HOME;
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return SIGNED_IN_HOME;

  let url: URL;
  try {
    url = new URL(raw, DUMMY_ORIGIN);
  } catch {
    return SIGNED_IN_HOME;
  }
  if (url.origin !== DUMMY_ORIGIN) return SIGNED_IN_HOME;
  if (url.pathname === "/" || isPublicPath(url.pathname)) return SIGNED_IN_HOME;

  return `${url.pathname}${url.search}`;
}

export function signInUrl(next: string): string {
  return `${SIGN_IN_PATH}?next=${encodeURIComponent(next)}`;
}
