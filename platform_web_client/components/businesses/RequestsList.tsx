import Link from "next/link";
import { listBusinessRequests } from "@/api/platform-business-requests";
import { CursorPager } from "@/components/shared/CursorPager";
import { EmptyState } from "@/components/shared/EmptyState";
import { FilterTabs } from "@/components/shared/FilterTabs";
import { SectionCard } from "@/components/shared/SectionCard";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { parseEnum } from "@/lib/search-params";
import { BUSINESS_REQUEST_STATUSES, type BusinessRequestStatus } from "@/types/businesses/requests";
import { RequestStatusBadge } from "./RequestStatusBadge";

const PAGE_SIZE = 20;
const FILTERS = ["pending", "approved", "rejected", "all"] as const;
type Filter = (typeof FILTERS)[number];

const FILTER_LABELS: Record<Filter, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  all: "All",
};

const EMPTY_COPY: Record<Filter, { title: string; message: string }> = {
  pending: { title: "Nothing to review", message: "New business requests will appear here for verification." },
  approved: { title: "No approved requests", message: "Approved requests move into the businesses list." },
  rejected: { title: "No rejected requests", message: "Rejected requests are kept here with the review note." },
  all: { title: "No requests yet", message: "Requests arrive from the public business sign-up form." },
};

function href(filter: Filter, cursor?: string): string {
  const query = new URLSearchParams({ view: "requests" });
  if (filter !== "pending") query.set("status", filter);
  if (cursor) query.set("cursor", cursor);
  return `/businesses?${query}`;
}

type RequestsListProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function RequestsList({ searchParams }: RequestsListProps) {
  const params = await searchParams;
  const filter = parseEnum(params.status, FILTERS, "pending");
  const rawCursor = Array.isArray(params.cursor) ? params.cursor[0] : params.cursor;
  const cursor = rawCursor && rawCursor.length <= 512 ? rawCursor : undefined;
  const status: BusinessRequestStatus | undefined = BUSINESS_REQUEST_STATUSES.find((value) => value === filter);

  const { items, nextCursor } = await listBusinessRequests({ status, cursor, limit: PAGE_SIZE });

  return (
    <SectionCard
      title="Business requests"
      description="Applications from the public sign-up form. Check the documents, then approve or reject."
      action={
        <FilterTabs
          label="Request status"
          current={filter}
          options={FILTERS.map((value) => ({ value, label: FILTER_LABELS[value], href: href(value) }))}
        />
      }
    >
      {items.length === 0 ? (
        <EmptyState {...EMPTY_COPY[filter]} />
      ) : (
        <div className="overflow-hidden rounded-md border border-light-outline-variant">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col">Applicant</TableHead>
                <TableHead scope="col">Contact</TableHead>
                <TableHead scope="col">Submitted</TableHead>
                <TableHead scope="col">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((request) => (
                <TableRow key={request.id}>
                  <TableCell>
                    <Link
                      href={`/businesses/requests/${request.id}`}
                      className="flex flex-col rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                    >
                      <span className="font-label text-label-lg text-light-primary hover:underline">{request.displayName}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {[request.legalName, request.address?.city].filter(Boolean).join(" · ")}
                      </span>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-body text-body-md text-light-on-surface">{request.primaryContactName}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">{request.primaryContactEmail}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-body text-body-md text-light-on-surface-variant">{formatDate(request.createdAt)}</TableCell>
                  <TableCell>
                    <RequestStatusBadge status={request.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <CursorPager
        firstHref={href(filter)}
        onFirstPage={!cursor}
        nextHref={nextCursor ? href(filter, nextCursor) : null}
      />
    </SectionCard>
  );
}
