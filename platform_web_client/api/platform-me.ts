import "server-only";

import { ApiError } from "@/api/client";
import { platformRequest } from "@/api/platform-http";
import { platformMeSchema, type PlatformMe } from "@/types/session/api";

/**
 * `initialLoad: true` asks for the permission list as well; `false` returns only the user and role
 * (a cheap check that the role has not changed). The response is validated: a backend that drifts
 * from the contract fails loudly here instead of silently granting or hiding UI.
 */
export async function getPlatformMe(initialLoad: boolean): Promise<PlatformMe> {
  const raw = await platformRequest<unknown>("/platform/user/me", {
    headers: { "x-initial-load": String(initialLoad) },
  });
  const parsed = platformMeSchema.safeParse(raw);
  if (!parsed.success) throw new ApiError(502, "Unexpected /platform/user/me response");
  return parsed.data;
}
