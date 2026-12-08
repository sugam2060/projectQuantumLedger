import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_COOKIE,
  REFRESH_PATH,
  RESET_PASSWORD_PATH,
  SIGNED_IN_HOME,
  SIGN_IN_PATH,
} from "@/lib/auth/constants";
import { accessTokenIsValid } from "@/lib/auth/jwt";
import { isPublicPath, isSignInPath, safeNext } from "@/lib/auth/redirect";

/**
 * Optimistic gate: reads only the access cookie, never the network or a database, and never
 * the refresh cookie (it is scoped to /auth, so it is not sent to protected paths). It is a
 * pre-filter, not the security boundary: verifySession() in the DAL and the backend JWT guard
 * enforce access. Without a valid access token, protected paths go to /auth/refresh, which
 * sends users without a refresh cookie on to /sign-in.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasSession = accessTokenIsValid(request.cookies.get(ACCESS_COOKIE)?.value);

  // A reset page without a token has nothing to do: send it to sign-in.
  if (pathname === RESET_PASSWORD_PATH && !request.nextUrl.searchParams.get("token")?.trim()) {
    return NextResponse.redirect(new URL(SIGN_IN_PATH, request.url));
  }

  if (isPublicPath(pathname)) {
    if (hasSession && isSignInPath(pathname)) {
      return NextResponse.redirect(new URL(SIGNED_IN_HOME, request.url));
    }
    return NextResponse.next();
  }

  if (hasSession) return NextResponse.next();

  const refreshUrl = new URL(REFRESH_PATH, request.url);
  refreshUrl.searchParams.set("next", safeNext(`${pathname}${search}`));
  return NextResponse.redirect(refreshUrl);
}

export const config = {
  matcher: [
    // Every page except Next internals, the favicon, /logo and common image files.
    "/((?!_next/static|_next/image|favicon.ico|logo/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
