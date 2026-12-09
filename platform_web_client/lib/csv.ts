/** Minimal RFC 4180 CSV writer plus a browser download helper. */

export type CsvColumn<T> = { header: string; value: (row: T) => string | number | boolean | null | undefined };

// A cell starting with one of these is read as a formula by spreadsheet apps (CSV injection).
const FORMULA_START = /^[=+\-@\t\r]/;

function escapeCell(raw: string | number | boolean | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  let text = String(raw);
  if (typeof raw === "string" && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv<T>(rows: readonly T[], columns: readonly CsvColumn<T>[]): string {
  const lines = [columns.map((column) => escapeCell(column.header)).join(",")];
  for (const row of rows) lines.push(columns.map((column) => escapeCell(column.value(row))).join(","));
  return lines.join("\r\n") + "\r\n";
}

/** Saves `csv` as a file. A UTF-8 BOM makes Excel read non-ASCII names correctly. */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** "Alpine Roasters" -> "alpine-roasters", safe for a filename. */
export function fileSlug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "export";
}
