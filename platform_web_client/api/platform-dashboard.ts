import "server-only";

import { apiFetch } from "@/api/client";
import { platformRequest } from "@/api/platform-http";
import type { ApiHealth, DashboardSummary } from "@/types/dashboard/api";

export function getDashboardSummary(): Promise<DashboardSummary> {
  return platformRequest<DashboardSummary>("/platform/dashboard/summary", { returnTo: "/" });
}

/** Public readiness probe. Never throws: the dashboard chip must not break the page. */
export async function getApiHealth(): Promise<ApiHealth> {
  try {
    await apiFetch("/health/ready", { cache: "no-store", signal: AbortSignal.timeout(3000) });
    return "ok";
  } catch (error) {
    // 404 means the probe is not deployed on this backend yet; any other failure is a real outage.
    const status = (error as { status?: number }).status;
    return status === 404 ? "unknown" : "down";
  }
}
