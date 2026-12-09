"use client";

import { useState, type ReactNode } from "react";
import { MdOutlineDownload } from "react-icons/md";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useBusinessLogs } from "@/hooks/useBusinessLogs";
import { useLogsCsvExport } from "@/hooks/useBusinessLogsExport";
import { formatLogTime } from "@/lib/business-format";
import type { BusinessLog } from "@/types/businesses/logs";

type BusinessLogsDialogProps = {
  businessId: string;
  businessName: string;
  /** Second line under the title, e.g. "Legal name (ID) · City". */
  subtitle: string;
  trigger: ReactNode;
  /** Narrow the logs to one branch. */
  branchId?: string;
};

function describe(log: BusinessLog): string {
  const actor = log.actor ? ` by ${log.actor}` : "";
  const path = log.endpointPath ? ` · ${log.httpMethod ?? ""} ${log.endpointPath}`.trimEnd() : "";
  return `${log.action}${actor}${path}`;
}

/** Mockup "Business logs" modal: latest events plus a CSV export of all of them. */
export function BusinessLogsDialog({ businessId, businessName, subtitle, trigger, branchId }: BusinessLogsDialogProps) {
  const [open, setOpen] = useState(false);
  const scope = { businessId, branchId };
  const logs = useBusinessLogs(scope, open);
  const { exportLogs, isExporting, error } = useLogsCsvExport();

  const items = logs.data?.pages.flatMap((page) => page.items) ?? [];

  const onExport = async () => {
    const done = await exportLogs({
      ...scope,
      label: businessName,
      toastTitle: "Logs exported",
      toastDetail: `${businessName} CSV downloaded.`,
    });
    if (done) setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen} disablePointerDismissal>
      <DialogTrigger render={trigger as React.ReactElement} />
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader className="border-b border-light-outline-variant pb-gutter-sm">
          <DialogTitle>{businessName} — Business logs</DialogTitle>
          <DialogDescription>{subtitle}</DialogDescription>
        </DialogHeader>

        {error ? <StatusBanner kind="error" title="Export failed" message={error} /> : null}

        {logs.isPending ? (
          <p role="status" className="py-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
            Loading logs…
          </p>
        ) : logs.isError ? (
          <StatusBanner kind="error" title="Logs unavailable" message={logs.error.message} />
        ) : items.length === 0 ? (
          <p className="rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
            No log events recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-light-outline-variant rounded-md border border-light-outline-variant bg-light-surface-container-low">
            {items.map((log) => (
              <li key={`${log.source}-${log.id}`} className="flex items-start justify-between gap-gutter-md px-gutter-md py-gutter-sm">
                <span className="min-w-0 break-words font-body text-body-sm text-light-on-surface">{describe(log)}</span>
                <span className="shrink-0 font-mono text-mono-sm text-light-on-surface-variant">
                  {formatLogTime(log.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}

        {logs.hasNextPage ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-center"
            disabled={logs.isFetchingNextPage}
            onClick={() => void logs.fetchNextPage()}
          >
            {logs.isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        ) : null}

        <div className="flex justify-end">
          <Button type="button" onClick={() => void onExport()} disabled={isExporting}>
            <MdOutlineDownload aria-hidden="true" className="size-[18px]" />
            {isExporting ? "Preparing CSV…" : "Export logs CSV"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
