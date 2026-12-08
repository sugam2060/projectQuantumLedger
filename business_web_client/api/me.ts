import "server-only";

import { cache } from "react";
import { authedFetch } from "@/api/authed";
import type { Me, PermissionInfo } from "@/types/shared/api";

/**
 * Light profile and business context (`x-initial-load: false`): no permission lookup on the backend.
 * Deduplicated per request. Server components use this for identity, never for permission checks.
 */
export const getMe = cache(() =>
  authedFetch<Me>("/authentication/me", { headers: { "x-initial-load": "false" } }),
);

/**
 * Called only from the /me Server Action. `initialLoad: true` also returns `effectivePermissions`
 * (Redis first, database on a miss), so the browser asks for it once and keeps the result in memory.
 */
export function fetchMe(initialLoad: boolean) {
  return authedFetch<Me>("/authentication/me", {
    headers: { "x-initial-load": initialLoad ? "true" : "false" },
  });
}

export const getPermissionCatalogue = cache(() => authedFetch<PermissionInfo[]>("/permissions"));
