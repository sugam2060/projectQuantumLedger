import Link from "next/link";
import { listServiceRequests } from "@/api/platform-service-requests";
import { CursorPager } from "@/components/shared/CursorPager";
import { EmptyState } from "@/components/shared/EmptyState";
import { FilterTabs } from "@/components/shared/FilterTabs";
import { SectionCard } from "@/components/shared/SectionCard";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatNpr } from "@/lib/format";
import { parseEnum } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import {
  KIND_LABELS,
  SERVICE_REQUEST_KINDS,
  SERVICE_REQUEST_STATUSES,
  STATUS_LABELS,
} from "@/types/requests/api";
import { PaymentBadge, ServiceRequestStatusBadge } from "./ServiceRequestBadges";
import { summarizeRequest } from "./request-summary";

const PAGE_SIZE = 20;
const KIND_FILTERS = ["all", ...SERVICE_REQUEST_KINDS] as const;
const STATUS_FILTERS = ["all", ...SERVICE_REQUEST_STATUSES] as const;
const PAID_FILTERS = ["all", "paid", "unpaid"] as const;

type Filters = {
  kind: (typeof KIND_FILTERS)[number];
  status: (typeof STATUS_FILTERS)[number];
  paid: (typeof PAID_FILTERS)[number];
};

function href(filters: Filters, cursor?: string): string {
  const query = new URLSearchParams();
  if (filters.kind !== "all") query.set("kind", filters.kind);
  if (filters.status !== "all") query.set("status", filters.status);
  if (filters.paid !== "all") query.set("paid", filters.paid);
  if (cursor) query.set("cursor", cursor);
  const text = query.toString();
  return text ? `/requests?${text}` : "/requests";
}

type ServiceRequestsListProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function ServiceRequestsList({ searchParams }: ServiceRequestsListProps) {
  const params = await searchParams;
  const filters: Filters = {
    kind: parseEnum(params.kind, KIND_FILTERS, "all"),
    status: parseEnum(params.status, STATUS_FILTERS, "all"),
    paid: parseEnum(params.paid, PAID_FILTERS, "all"),
  };
  const rawCursor = Array.isArray(params.cursor) ? params.cursor[0] : params.cursor;
  const cursor = rawCursor && rawCursor.length <= 512 ? rawCursor : undefined;

  const { items, nextCursor } = await listServiceRequests({
    kind: SERVICE_REQUEST_KINDS.find((value) => value === filters.kind),
    status: SERVICE_REQUEST_STATUSES.find((value) => value === filters.status),
    paid: filters.paid === "all" ? undefined : filters.paid === "paid",
    cursor,
    limit: PAGE_SIZE,
  });

  return (
    <SectionCard
      title="Service requests"
      description="Branch and terminal requests from businesses. Only paid requests can be provisioned."
    >
      <div className="flex flex-col gap-gutter-sm">
        <FilterTabs
          label="Payment"
          current={filters.paid}
          options={PAID_FILTERS.map((value) => ({
            value,
            label: { all: "All payments", paid: "Paid", unpaid: "Unpaid" }[value],
            href: href({ ...filters, paid: value }),
          }))}
        />
        <FilterTabs
          label="Request type"
          current={filters.kind}
          options={KIND_FILTERS.map((value) => ({
            value,
            label: value === "all" ? "All types" : KIND_LABELS[value],
            href: href({ ...filters, kind: value }),
          }))}
        />
        <FilterTabs
          label="Request status"
          current={filters.status}
          options={STATUS_FILTERS.map((value) => ({
            value,
            label: value === "all" ? "Any status" : STATUS_LABELS[value],
            href: href({ ...filters, status: value }),
          }))}
        />
      </div>
      {items.length === 0 ? (
        <EmptyState title="No requests" message="No requests match these filters." />
      ) : (
        <div className="overflow-x-auto rounded-md border border-light-outline-variant">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col">Business</TableHead>
                <TableHead scope="col">Request</TableHead>
                <TableHead scope="col" className="text-right">
                  Amount
                </TableHead>
                <TableHead scope="col">Payment</TableHead>
                <TableHead scope="col">Status</TableHead>
                <TableHead scope="col">Submitted</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((request) => {
                const unpaid = request.paymentStatus !== "paid";
                return (
                  <TableRow key={request.id} className={cn(unpaid && "bg-light-warning-container/20")}>
                    <TableCell className="font-label text-label-lg text-light-on-surface">{request.businessName}</TableCell>
                    <TableCell>
                      <Link
                        href={`/requests/${request.id}`}
                        className="flex flex-col rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                      >
                        <span className="font-label text-label-lg text-light-primary hover:underline">
                          {KIND_LABELS[request.kind]}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {summarizeRequest(request)}
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell className="text-right font-mono text-mono-md tabular-nums whitespace-nowrap text-light-on-surface">
                      {formatNpr(request.amountPaisa)}
                    </TableCell>
                    <TableCell>
                      <PaymentBadge status={request.paymentStatus} />
                    </TableCell>
                    <TableCell>
                      <ServiceRequestStatusBadge status={request.status} />
                    </TableCell>
                    <TableCell className="font-body text-body-md whitespace-nowrap text-light-on-surface-variant">
                      {formatDate(request.createdAt)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <CursorPager firstHref={href(filters)} onFirstPage={!cursor} nextHref={nextCursor ? href(filters, nextCursor) : null} />
    </SectionCard>
  );
}
