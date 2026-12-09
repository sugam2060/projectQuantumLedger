import Link from "next/link";
import { MdOutlineReceiptLong } from "react-icons/md";
import { PaymentStatusBadge, RequestStatusBadge } from "@/components/requests/RequestBadges";
import { EmptyState } from "@/components/shared/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime, formatNpr } from "@/lib/format";
import { KIND_LABELS, summarize } from "@/lib/requests";
import type { ServiceRequest } from "@/types/shared/api";

export function RequestsTable({ requests, filtered }: { requests: ServiceRequest[]; filtered: boolean }) {
  if (requests.length === 0) {
    return (
      <EmptyState
        icon={MdOutlineReceiptLong}
        title={filtered ? "No requests match these filters" : "No requests yet"}
        description={filtered ? "Clear a filter to see more requests." : "Request a new branch or more terminals. Provisioning starts after payment is verified and the Fortis team has reviewed the request."}
      />
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Request</TableHead>
            <TableHead>Details</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Payment</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead>Requested</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.map((request) => (
            <TableRow key={request.id}>
              <TableCell>
                <Link href={`/requests/${request.id}`} className="font-label text-label-lg text-light-primary hover:underline focus-visible:outline-2 focus-visible:outline-light-primary">
                  {KIND_LABELS[request.kind]}
                </Link>
              </TableCell>
              <TableCell className="max-w-72 truncate text-light-on-surface-variant" title={summarize(request)}>{summarize(request)}</TableCell>
              <TableCell><RequestStatusBadge status={request.status} /></TableCell>
              <TableCell><PaymentStatusBadge status={request.paymentStatus} /></TableCell>
              <TableCell className="text-right font-mono text-mono-md tabular-nums">{formatNpr(request.amountPaisa)}</TableCell>
              <TableCell className="text-light-on-surface-variant">{formatDateTime(request.createdAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
