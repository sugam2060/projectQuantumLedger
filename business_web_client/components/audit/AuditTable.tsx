import { MdOutlineHistory } from "react-icons/md";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import type { AuditLogEntry, Member } from "@/types/shared/api";

function statusVariant(status: number | null): "success" | "warning" | "error" | "neutral" {
  if (status === null) return "neutral";
  if (status < 300) return "success";
  if (status < 500) return "warning";
  return "error";
}

export function AuditTable({ entries, members, filtered }: { entries: AuditLogEntry[]; members: Member[]; filtered: boolean }) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={MdOutlineHistory}
        title={filtered ? "No events match these filters" : "No events recorded yet"}
        description={filtered ? "Widen the date range or clear a filter." : "Sign-ins, changes to people and terminals, and other security events appear here."}
      />
    );
  }
  const person = (id: string | null) => (id ? (members.find((member) => member.userId === id)?.name ?? `User ${id.slice(0, 8)}`) : "System");

  return (
    <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>When</TableHead>
            <TableHead>Event</TableHead>
            <TableHead>Person</TableHead>
            <TableHead>Request</TableHead>
            <TableHead>Result</TableHead>
            <TableHead>Source</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((entry) => (
            <TableRow key={entry.id} className="align-top">
              <TableCell className="whitespace-nowrap text-light-on-surface-variant">{formatDateTime(entry.createdAt)}</TableCell>
              <TableCell>
                <details>
                  <summary className="cursor-pointer rounded-sm font-mono text-mono-md text-light-on-surface focus-visible:outline-2 focus-visible:outline-light-primary">{entry.eventType}</summary>
                  <pre className="mt-gutter-sm max-w-[48ch] overflow-x-auto rounded bg-light-surface-container-low p-gutter-sm font-mono text-mono-sm text-light-on-surface-variant">
                    {JSON.stringify({ requestId: entry.requestId, terminalId: entry.terminalId, userAgent: entry.userAgent, metadata: entry.metadata }, null, 2)}
                  </pre>
                </details>
              </TableCell>
              <TableCell>{person(entry.userId)}</TableCell>
              <TableCell className="font-mono text-mono-sm text-light-on-surface-variant">{entry.httpMethod ? `${entry.httpMethod} ${entry.endpointPath ?? ""}` : "–"}</TableCell>
              <TableCell>{entry.responseStatus === null ? "–" : <Badge variant={statusVariant(entry.responseStatus)}>{entry.responseStatus}</Badge>}</TableCell>
              <TableCell className="text-light-on-surface-variant">
                <span className="block">{entry.clientType ?? "–"}</span>
                <span className="block font-mono text-mono-sm">{entry.ipAddress ?? ""}</span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
