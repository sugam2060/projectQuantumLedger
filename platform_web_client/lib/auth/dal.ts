import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { REFRESH_PATH } from "./constants";
import { accessTokenIsValid } from "./jwt";
import { safeNext } from "./redirect";
import { readAccessToken } from "./session";

/**
 * Data Access Layer session check. Call it in every Server Component data read and Server
 * Action: proxy.ts is only an optimistic pre-filter, and a matcher change or a Server Function
 * moved to another route can silently drop proxy coverage.
 *
 * Reads cookies, so use it behind a <Suspense> boundary (Cache Components).
 * `returnTo` is where the user lands after a silent session refresh.
 */
export const verifySession = cache(async (returnTo?: string): Promise<{ accessToken: string }> => {
  const accessToken = await readAccessToken();
  // The expiry check reads the clock. Under Cache Components / partial prefetching, Date.now() is
  // only allowed once the request is known to be dynamic, so opt this check out of prerendering.
  await connection();
  if (!accessToken || !accessTokenIsValid(accessToken)) {
    redirect(`${REFRESH_PATH}?next=${encodeURIComponent(safeNext(returnTo))}`);
  }
  return { accessToken };
});
