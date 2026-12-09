import "server-only";

import { cache } from "react";
import { notFound } from "next/navigation";
import { getMe } from "@/api/me";
import type { Me } from "@/types/shared/api";

export type AppContext = {
  me: Me;
  businessId: string;
  /** Set when the membership is limited to one branch. */
  branchId: string | null;
  isOwner: boolean;
};

/**
 * The signed-in user's business context for server components, from the light /me (no permission list).
 * Cached per request. A user whose token has no business context has nothing to manage here, so the page 404s.
 * Permissions are not available on the server: gate UI with `usePermissions()` and let the backend answer 403.
 */
export const getAppContext = cache(async (): Promise<AppContext> => {
  const me = await getMe();
  const context = me.activeContext;
  if (!context) notFound();
  return { me, businessId: context.businessId, branchId: context.branchId, isOwner: me.is_owner };
});
