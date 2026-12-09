"use client";

import { useCallback, useState } from "react";
import { fetchBusinessLogsAction } from "@/app/(app)/businesses/actions";
import { showSuccessToast } from "@/components/shared/AppToast";
import { downloadCsv, fileSlug, toCsv, type CsvColumn } from "@/lib/csv";
import type { BusinessLog } from "@/types/businesses/logs";

const MAX_PAGES = 40;
const PAGE_SIZE = 100;

const COLUMNS: CsvColumn<BusinessLog>[] = [
  { header: "Time (UTC)", value: (log) => log.createdAt },
  { header: "Source", value: (log) => log.source },
  { header: "Action", value: (log) => log.action },
  { header: "Actor", value: (log) => log.actor },
  { header: "Method", value: (log) => log.httpMethod },
  { header: "Path", value: (log) => log.endpointPath },
  { header: "Status", value: (log) => log.responseStatus },
  { header: "Branch ID", value: (log) => log.branchId },
  { header: "Terminal ID", value: (log) => log.terminalId },
  { header: "Details", value: (log) => (log.metadata ? JSON.stringify(log.metadata) : "") },
];

export type LogsExportScope = {
  businessId: string;
  branchId?: string;
  terminalId?: string;
  /** Used in the file name and the toast, e.g. "Alpine Roasters". */
  label: string;
  toastDetail: string;
  toastTitle: string;
};

/** Fetches every page of logs for a scope (capped) and saves them as a CSV file. */
export function useLogsCsvExport() {
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string>();

  const exportLogs = useCallback(async (scope: LogsExportScope): Promise<boolean> => {
    setIsExporting(true);
    setError(undefined);
    try {
      const rows: BusinessLog[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const result = await fetchBusinessLogsAction({
          businessId: scope.businessId,
          branchId: scope.branchId,
          terminalId: scope.terminalId,
          cursor,
          limit: PAGE_SIZE,
        });
        if (!result.ok) {
          setError(result.message);
          return false;
        }
        rows.push(...result.data.items);
        if (!result.data.nextCursor) break;
        cursor = result.data.nextCursor;
      }
      const stamp = new Date().toISOString().slice(0, 10);
      downloadCsv(`${fileSlug(scope.label)}-logs-${stamp}.csv`, toCsv(rows, COLUMNS));
      showSuccessToast(scope.toastTitle, scope.toastDetail);
      return true;
    } catch {
      setError("The platform API is not reachable right now. Try again in a moment.");
      return false;
    } finally {
      setIsExporting(false);
    }
  }, []);

  return { exportLogs, isExporting, error };
}
