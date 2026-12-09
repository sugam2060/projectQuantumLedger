"use client";

import { useState } from "react";
import {
  MdChevronLeft,
  MdChevronRight,
  MdOutlineCloudOff,
  MdOutlineDownload,
  MdCheckCircleOutline,
} from "react-icons/md";
import { Can } from "@/components/session/Can";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBranchDetail } from "@/hooks/useBranchDetail";
import { useLogsCsvExport } from "@/hooks/useBusinessLogsExport";
import { PlatformPermission } from "@/lib/auth/permissions";
import { TERMINAL_STATE, formatLogTime } from "@/lib/business-format";
import type { BranchDetailResponse, BranchSummary } from "@/types/businesses/api";

const TERMINAL_PAGE = 3;
const STAFF_PAGE = 4;

type BranchDetailDialogProps = {
  businessId: string;
  businessName: string;
  businessSubtitle: string;
  branch: BranchSummary | null;
  onClose: () => void;
};

export function BranchDetailDialog({ businessId, businessName, businessSubtitle, branch, onClose }: BranchDetailDialogProps) {
  return (
    <Dialog open={branch !== null} onOpenChange={(open) => !open && onClose()} disablePointerDismissal>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[680px]">
        {branch ? (
          <BranchDetailBody
            key={branch.id}
            businessId={businessId}
            businessName={businessName}
            businessSubtitle={businessSubtitle}
            branch={branch}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

type BodyProps = Omit<BranchDetailDialogProps, "branch" | "onClose"> & { branch: BranchSummary };

function BranchDetailBody({ businessId, businessName, businessSubtitle, branch }: BodyProps) {
  const detail = useBranchDetail(businessId, branch.id);
  const { exportLogs, isExporting, error } = useLogsCsvExport();
  const data = detail.data;

  return (
    <>
      <DialogHeader className="gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
        <div className="flex min-w-0 items-baseline gap-gutter-sm">
          <DialogTitle className="truncate">{branch.name}</DialogTitle>
          <span className="font-mono text-mono-sm text-light-secondary">{branch.code}</span>
        </div>
        <DialogDescription>
          Manager: {branch.managerName ?? "Unassigned"}
          {branch.address ? ` · ${branch.address}` : ""}
        </DialogDescription>
        <Can permission={PlatformPermission.AUDIT_READ}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            disabled={isExporting}
            onClick={() =>
              void exportLogs({
                businessId,
                branchId: branch.id,
                label: `${businessName}-${branch.name}`,
                toastTitle: "Branch logs exported",
                toastDetail: `${businessName} · ${branch.name} (${branch.code}) CSV downloaded.`,
              })
            }
          >
            <MdOutlineDownload aria-hidden="true" className="size-[15px]" />
            {isExporting ? "Preparing CSV…" : "Export branch logs"}
          </Button>
        </Can>
      </DialogHeader>

      {error ? <StatusBanner kind="error" title="Export failed" message={error} /> : null}

      {detail.isPending ? (
        <p role="status" className="py-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
          Loading branch details…
        </p>
      ) : detail.isError || !data ? (
        <StatusBanner kind="error" title="Branch unavailable" message={detail.error?.message ?? "Try again."} />
      ) : (
        <BranchTabs businessId={businessId} businessSubtitle={businessSubtitle} businessName={businessName} branch={branch} data={data} />
      )}
    </>
  );
}

type TabValue = "terminals" | "staff";

function PagerFooter({ label, page, pages, onChange }: { label: string; page: number; pages: number; onChange: (page: number) => void }) {
  return (
    <div className="flex items-center justify-between border-t border-light-outline-variant pt-gutter-sm">
      <span className="font-body text-body-sm text-light-on-surface-variant">{label}</span>
      <div className="flex items-center gap-gutter-sm">
        <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <MdChevronLeft aria-hidden="true" className="size-4" />
          Previous
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next
          <MdChevronRight aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </div>
  );
}

function BranchTabs({
  businessId,
  businessName,
  branch,
  data,
}: {
  businessId: string;
  businessName: string;
  businessSubtitle: string;
  branch: BranchSummary;
  data: BranchDetailResponse;
}) {
  const [tab, setTab] = useState<TabValue>("terminals");
  const [termPage, setTermPage] = useState(1);
  const [staffPage, setStaffPage] = useState(1);
  const { exportLogs } = useLogsCsvExport();

  const termPages = Math.max(1, Math.ceil(data.terminals.length / TERMINAL_PAGE));
  const staffPages = Math.max(1, Math.ceil(data.activeEmployees.length / STAFF_PAGE));
  const terms = data.terminals.slice((Math.min(termPage, termPages) - 1) * TERMINAL_PAGE, Math.min(termPage, termPages) * TERMINAL_PAGE);
  const staff = data.activeEmployees.slice((Math.min(staffPage, staffPages) - 1) * STAFF_PAGE, Math.min(staffPage, staffPages) * STAFF_PAGE);

  return (
    <Tabs value={tab} onValueChange={(next) => setTab(next as TabValue)}>
      <TabsList aria-label="Branch sections">
        <TabsTrigger value="terminals">Terminals ({data.terminals.length})</TabsTrigger>
        <TabsTrigger value="staff">Staff ({data.activeEmployeeCount})</TabsTrigger>
      </TabsList>

      <TabsContent value="terminals">
        {terms.length === 0 ? (
          <p className="rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
            No terminals in this branch yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {terms.map((terminal) => {
              const state = TERMINAL_STATE[terminal.status] ?? TERMINAL_STATE.inactive;
              return (
                <li
                  key={terminal.id}
                  className="flex items-center justify-between gap-gutter-md rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="font-label text-label-md text-light-on-surface">{terminal.name}</span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {terminal.lastActiveAt ? `Last active ${formatLogTime(terminal.lastActiveAt)}` : "Never active"}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-gutter-sm">
                    {state.online ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-light-success-container px-2 py-0.5 font-label text-label-sm text-light-on-success-container">
                        <MdCheckCircleOutline aria-hidden="true" className="size-3.5" />
                        {state.label}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-light-error-container px-2 py-0.5 font-label text-label-sm text-light-on-error-container">
                        <MdOutlineCloudOff aria-hidden="true" className="size-3.5" />
                        {state.label}
                      </span>
                    )}
                    <Can permission={PlatformPermission.AUDIT_READ}>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void exportLogs({
                            businessId,
                            branchId: branch.id,
                            terminalId: terminal.id,
                            label: `${businessName}-${terminal.name}`,
                            toastTitle: "Terminal logs exported",
                            toastDetail: `${terminal.name} diagnostics CSV downloaded.`,
                          })
                        }
                      >
                        <MdOutlineDownload aria-hidden="true" className="size-[15px]" />
                        Logs
                      </Button>
                    </Can>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <PagerFooter label={`Page ${Math.min(termPage, termPages)} of ${termPages}`} page={Math.min(termPage, termPages)} pages={termPages} onChange={setTermPage} />
      </TabsContent>

      <TabsContent value="staff">
        <div className="overflow-x-auto rounded-md border border-light-outline-variant">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-light-outline-variant bg-light-surface-container-low">
              <tr>
                {["Staff member", "Role"].map((heading) => (
                  <th key={heading} scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {staff.length === 0 ? (
                <tr>
                  <td colSpan={2} className="px-gutter-md py-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
                    No active staff assigned to this branch.
                  </td>
                </tr>
              ) : (
                staff.map((employee) => (
                  <tr key={employee.membershipId}>
                    <td className="px-gutter-md py-gutter-sm">
                      <div className="flex flex-col">
                        <span className="font-label text-label-md text-light-on-surface">{employee.user?.name ?? "Unknown user"}</span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">{employee.user?.email ?? "—"}</span>
                      </div>
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm">
                      {employee.isOwner ? "Owner" : (employee.role?.name ?? "No role")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PagerFooter label={`Page ${Math.min(staffPage, staffPages)} of ${staffPages}`} page={Math.min(staffPage, staffPages)} pages={staffPages} onChange={setStaffPage} />
      </TabsContent>
    </Tabs>
  );
}
