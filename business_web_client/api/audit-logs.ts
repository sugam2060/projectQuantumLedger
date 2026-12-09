import "server-only";

import { authedFetch } from "@/api/authed";
import type { AuditLogEntry, Page } from "@/types/shared/api";

export type AuditLogFilters = {
  eventType?: string;
  userId?: string;
  terminalId?: string;
  from?: string;
  to?: string;
  cursor?: string;
};

export function listAuditLogs(businessId: string, filters: AuditLogFilters = {}) {
  const query = new URLSearchParams({ limit: "50" });
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  return authedFetch<Page<AuditLogEntry>>(`/businesses/${businessId}/audit-logs?${query}`);
}
