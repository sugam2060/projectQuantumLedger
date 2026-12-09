import type { BranchSummary, BusinessSummary, TerminalStatus } from "@/types/businesses/api";

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

/** "08 Dec, 09:42 UTC". Fixed zone so server and client render the same text. */
export function formatLogTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : `${timeFormat.format(date)} UTC`;
}

export function businessLocation(business: Pick<BusinessSummary, "city" | "country">): string {
  return [business.city, business.country].filter(Boolean).join(", ") || "—";
}

/** Terminals that are not serving sales: waiting for activation or in maintenance. */
export function offlineTerminals(branch: Pick<BranchSummary, "terminalCounts">): number {
  const counts = branch.terminalCounts;
  return counts ? counts.inactive + counts.maintenance : 0;
}

export const TERMINAL_STATE: Record<TerminalStatus, { label: string; online: boolean }> = {
  active: { label: "Online", online: true },
  inactive: { label: "Not activated", online: false },
  maintenance: { label: "Maintenance", online: false },
  revoked: { label: "Revoked", online: false },
};
