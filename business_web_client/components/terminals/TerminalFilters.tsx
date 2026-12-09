"use client";

import { usePathname, useRouter } from "next/navigation";
import type { Branch } from "@/types/shared/api";
import { TERMINAL_STATUSES } from "@/types/terminals/schemas";

const selectClass =
  "min-h-10 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm font-body text-body-md text-light-on-surface outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary";

/** Filters live in the URL so the view can be shared and survives a refresh. */
export function TerminalFilters({ branches, branchId, status }: { branches: Branch[]; branchId: string; status: string }) {
  const router = useRouter();
  const pathname = usePathname();

  const apply = (next: { branchId?: string; status?: string }) => {
    const query = new URLSearchParams();
    const merged = { branchId, status, ...next };
    if (merged.branchId) query.set("branchId", merged.branchId);
    if (merged.status) query.set("status", merged.status);
    router.replace(query.size ? `${pathname}?${query}` : pathname);
  };

  return (
    <div className="flex flex-wrap items-end gap-gutter-md">
      <label className="flex flex-col gap-1 font-label text-label-md text-light-on-surface">
        Branch
        <select className={selectClass} value={branchId} onChange={(event) => apply({ branchId: event.target.value })}>
          <option value="">All branches</option>
          {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 font-label text-label-md text-light-on-surface">
        Status
        <select className={`${selectClass} capitalize`} value={status} onChange={(event) => apply({ status: event.target.value })}>
          <option value="">All statuses</option>
          {TERMINAL_STATUSES.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
    </div>
  );
}
