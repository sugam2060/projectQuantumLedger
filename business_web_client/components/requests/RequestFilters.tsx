"use client";

import { usePathname, useRouter } from "next/navigation";
import { KIND_LABELS, STATUS_LABELS } from "@/lib/requests";
import { REQUEST_KINDS, REQUEST_STATUSES } from "@/types/requests/schemas";

const selectClass =
  "min-h-10 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm font-body text-body-md text-light-on-surface outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary";

/** Filters live in the URL. Changing one drops the cursor, because a cursor belongs to one filter set. */
export function RequestFilters({ kind, status }: { kind: string; status: string }) {
  const router = useRouter();
  const pathname = usePathname();

  const apply = (next: { kind?: string; status?: string }) => {
    const query = new URLSearchParams();
    const merged = { kind, status, ...next };
    if (merged.kind) query.set("kind", merged.kind);
    if (merged.status) query.set("status", merged.status);
    router.replace(query.size ? `${pathname}?${query}` : pathname);
  };

  return (
    <div className="flex flex-wrap items-end gap-gutter-md">
      <label className="flex flex-col gap-1 font-label text-label-md text-light-on-surface">
        Type
        <select className={selectClass} value={kind} onChange={(event) => apply({ kind: event.target.value })}>
          <option value="">All types</option>
          {REQUEST_KINDS.map((value) => <option key={value} value={value}>{KIND_LABELS[value]}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 font-label text-label-md text-light-on-surface">
        Status
        <select className={selectClass} value={status} onChange={(event) => apply({ status: event.target.value })}>
          <option value="">All statuses</option>
          {REQUEST_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}
        </select>
      </label>
    </div>
  );
}
