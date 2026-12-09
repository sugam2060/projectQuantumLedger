const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const numberFormat = new Intl.NumberFormat("en-US");

/** "13 Nov 2026" (UTC, so server and client agree). Returns an em dash for missing or bad input. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormat.format(date);
}

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

const nprFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 150000 paisa -> "NPR 1,500.00". */
export function formatNpr(paisa: number): string {
  return `NPR ${nprFormat.format(paisa / 100)}`;
}

/** 150000 paisa -> "1500.00" (for form inputs). */
export function paisaToNprInput(paisa: number): string {
  return (paisa / 100).toFixed(2);
}

/** "1500" / "1500.5" / "1500.50" -> 150000 paisa, or null when not a valid amount (string math, no float drift). */
export function nprInputToPaisa(value: string): number | null {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}
