"use server";

import { getPlatformMe } from "@/api/platform-me";
import { runAction } from "@/lib/actions/run";
import { verifySession } from "@/lib/auth/dal";
import type { ActionResult } from "@/types/shared/api";
import { fetchMeInputSchema, type PlatformMe } from "@/types/session/api";

/**
 * The access cookie is httpOnly, so the browser asks the server to call /platform/user/me for it.
 * `initialLoad` is forwarded as the `x-initial-load` header.
 */
export async function fetchPlatformMeAction(input: unknown): Promise<ActionResult<PlatformMe>> {
  await verifySession();
  const parsed = fetchMeInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, status: 400, message: "Invalid request." };
  return runAction(() => getPlatformMe(parsed.data.initialLoad));
}
