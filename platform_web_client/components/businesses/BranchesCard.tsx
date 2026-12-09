"use client";

import { useState } from "react";
import { MdCheckCircleOutline, MdChevronLeft, MdChevronRight, MdOutlineDownload, MdOutlineWarningAmber } from "react-icons/md";
import { Can } from "@/components/session/Can";
import { Button } from "@/components/ui/button";
import { PlatformPermission } from "@/lib/auth/permissions";
import { offlineTerminals } from "@/lib/business-format";
import type { BranchSummary } from "@/types/businesses/api";
import { BranchDetailDialog } from "./BranchDetailDialog";
import { BusinessLogsDialog } from "./BusinessLogsDialog";

const PAGE_SIZE = 4;

type BranchesCardProps = { businessId: string; businessName: string; businessSubtitle: string; branches: BranchSummary[] };

export function BranchesCard({ businessId, businessName, businessSubtitle, branches }: BranchesCardProps) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<BranchSummary | null>(null);

  const pages = Math.max(1, Math.ceil(branches.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;
  const rows = branches.slice(start, start + PAGE_SIZE);

  return (
    <section className="flex w-full flex-col gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
      <div className="flex items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-title text-title-lg text-light-primary">Branches</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Click any branch to inspect its terminals and staff.
          </p>
        </div>
        <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
          {branches.length === 0 ? "0 of 0" : `${start + 1}–${start + rows.length} of ${branches.length}`}
        </span>
      </div>

      <div className="w-full overflow-x-auto rounded-md border border-light-outline-variant">
        <table className="w-full border-collapse text-left">
          <thead className="border-b border-light-outline-variant bg-light-surface-container-low">
            <tr>
              {["Branch", "Manager", "Terminals", "Status", "Logs"].map((heading, index) => (
                <th
                  key={heading}
                  scope="col"
                  className={`px-gutter-md py-gutter-sm text-light-on-surface-variant ${index === 2 || index === 4 ? "text-right" : ""}`}
                >
                  <span className="font-label text-label-md">{heading}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-light-outline-variant">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                  No branches provisioned yet.
                </td>
              </tr>
            ) : (
              rows.map((branch) => {
                const offline = offlineTerminals(branch);
                return (
                  <tr
                    key={branch.id}
                    tabIndex={0}
                    className="cursor-pointer hover:bg-light-surface-container-low focus-visible:bg-light-surface-container-low focus-visible:outline-none"
                    onClick={() => setSelected(branch)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") setSelected(branch);
                    }}
                  >
                    <td className="px-gutter-md py-gutter-sm">
                      <div className="flex flex-col">
                        <span className="font-label text-label-md text-light-on-surface">{branch.name}</span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant">
                          {branch.code}
                          {branch.address ? ` · ${branch.address}` : ""}
                        </span>
                      </div>
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm">{branch.managerName ?? "Unassigned"}</td>
                    <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums">
                      {branch.terminalCounts?.total ?? "—"}
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      {offline === 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-light-success-container px-2 py-0.5 font-label text-label-sm text-light-on-success-container">
                          <MdCheckCircleOutline aria-hidden="true" className="size-3.5" />
                          Online
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-light-warning-container px-2 py-0.5 font-label text-label-sm text-light-on-warning-container">
                          <MdOutlineWarningAmber aria-hidden="true" className="size-3.5" />
                          {offline} offline
                        </span>
                      )}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
                      <Can permission={PlatformPermission.AUDIT_READ}>
                        <BusinessLogsDialog
                          businessId={businessId}
                          businessName={`${businessName} · ${branch.name}`}
                          subtitle={`${businessSubtitle} · ${branch.code}`}
                          branchId={branch.id}
                          trigger={
                            <Button type="button" variant="outline" size="sm" aria-label={`Export logs for ${branch.name}`}>
                              <MdOutlineDownload aria-hidden="true" className="size-[15px]" />
                              Export
                            </Button>
                          }
                        />
                      </Can>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-gutter-md">
        <span className="font-body text-body-sm text-light-on-surface-variant">
          Page {current} of {pages}
        </span>
        <div className="flex items-center gap-gutter-sm">
          <Button type="button" variant="outline" size="sm" disabled={current <= 1} onClick={() => setPage(current - 1)}>
            <MdChevronLeft aria-hidden="true" className="size-4" />
            Previous
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={current >= pages} onClick={() => setPage(current + 1)}>
            Next
            <MdChevronRight aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>

      <BranchDetailDialog
        businessId={businessId}
        businessName={businessName}
        businessSubtitle={businessSubtitle}
        branch={selected}
        onClose={() => setSelected(null)}
      />
    </section>
  );
}
