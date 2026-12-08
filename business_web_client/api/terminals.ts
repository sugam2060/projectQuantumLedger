import "server-only";

import { authedFetch } from "@/api/authed";
import type { Page, Terminal } from "@/types/shared/api";

export type TerminalFilters = { branchId?: string; status?: string; cursor?: string };

export function listTerminals(businessId: string, filters: TerminalFilters = {}) {
  const query = new URLSearchParams({ limit: "100" });
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  return authedFetch<Page<Terminal>>(`/businesses/${businessId}/terminals?${query}`);
}

export function updateTerminal(
  businessId: string,
  terminalId: string,
  body: { name?: string; status?: "active" | "maintenance" },
) {
  return authedFetch<Terminal>(`/businesses/${businessId}/terminals/${terminalId}`, {
    method: "PATCH",
    body,
  });
}

export function revokeTerminal(businessId: string, terminalId: string) {
  return authedFetch<Terminal>(`/businesses/${businessId}/terminals/${terminalId}/revoke`, {
    method: "POST",
  });
}

export function resetTerminalActivation(businessId: string, terminalId: string) {
  return authedFetch<Terminal>(`/businesses/${businessId}/terminals/${terminalId}/reset-activation`, {
    method: "POST",
  });
}

/**
 * The backend returns a one-time `deviceKey` here. It belongs to the desktop device only, so it is dropped
 * on the server and never reaches the browser, logs or any store.
 */
export async function activateTerminal(businessId: string, branchId: string, terminalCode: string) {
  const { id, name, status } = await authedFetch<{ id: string; name: string; status: string }>(
    `/businesses/${businessId}/branches/${branchId}/terminals/activate`,
    { method: "POST", body: { terminalCode } },
  );
  return { id, name, status };
}
