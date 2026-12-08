import Link from "next/link";
import { EmptyState } from "@/components/shared/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import type { BusinessSummary } from "@/types/businesses/api";
import { ActiveStatusBadge } from "./BusinessStatusBadge";

export function BusinessesTable({ businesses }: { businesses: BusinessSummary[] }) {
  if (businesses.length === 0) {
    return (
      <EmptyState
        title="No businesses yet"
        message="Businesses appear here after a request is approved and the owner accepts their invitation."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-light-outline-variant">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col">Business</TableHead>
            <TableHead scope="col">Primary contact</TableHead>
            <TableHead scope="col">Registered</TableHead>
            <TableHead scope="col">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {businesses.map((business) => (
            <TableRow key={business.id}>
              <TableCell>
                <Link
                  href={`/businesses/${business.id}`}
                  className="flex flex-col rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                >
                  <span className="font-label text-label-lg text-light-primary hover:underline">
                    {business.displayName}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {business.legalName}
                  </span>
                </Link>
              </TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span className="font-body text-body-md text-light-on-surface">
                    {business.primaryContactEmail ?? "—"}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">
                    {business.primaryContactNumber ?? "—"}
                  </span>
                </div>
              </TableCell>
              <TableCell className="font-body text-body-md text-light-on-surface-variant">
                {formatDate(business.createdAt)}
              </TableCell>
              <TableCell>
                <ActiveStatusBadge isActive={business.isActive} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
