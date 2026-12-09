import Link from "next/link";
import { MdArrowForward } from "react-icons/md";
import { listBusinesses } from "@/api/platform-businesses";
import { ActiveStatusBadge } from "@/components/businesses/BusinessStatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { SectionCard } from "@/components/shared/SectionCard";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";

export async function RecentBusinesses() {
  const { data } = await listBusinesses(1, 5);

  return (
    <SectionCard
      title="Recently registered"
      description="The five newest businesses on the platform."
      className="xl:col-span-7"
      action={
        <Link
          href="/businesses"
          className="inline-flex shrink-0 items-center gap-1 rounded-sm font-label text-label-md text-light-secondary outline-none hover:text-light-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
        >
          View all
          <MdArrowForward aria-hidden="true" className="size-4" />
        </Link>
      }
    >
      {data.length === 0 ? (
        <EmptyState title="No businesses yet" message="New businesses show up here once a request is approved." />
      ) : (
        <div className="overflow-hidden rounded-md border border-light-outline-variant">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col">Business</TableHead>
                <TableHead scope="col">Registered</TableHead>
                <TableHead scope="col">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((business) => (
                <TableRow key={business.id}>
                  <TableCell>
                    <Link
                      href={`/businesses/${business.id}`}
                      className="flex flex-col rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                    >
                      <span className="font-label text-label-lg text-light-primary hover:underline">{business.displayName}</span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">{business.legalName}</span>
                    </Link>
                  </TableCell>
                  <TableCell className="font-body text-body-md text-light-on-surface-variant">{formatDate(business.createdAt)}</TableCell>
                  <TableCell>
                    <ActiveStatusBadge isActive={business.isActive} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </SectionCard>
  );
}
