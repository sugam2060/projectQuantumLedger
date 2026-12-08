import Link from "next/link";
import { EmptyState } from "@/components/shared/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { BranchSummary } from "@/types/businesses/api";
import { ActiveStatusBadge } from "./BusinessStatusBadge";

export function BranchesTable({ businessId, branches }: { businessId: string; branches: BranchSummary[] }) {
  if (branches.length === 0) {
    return (
      <EmptyState
        title="No branches yet"
        message="Branches are created with the business. Add one if this business opens a new location."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-light-outline-variant">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col">Branch</TableHead>
            <TableHead scope="col">Code</TableHead>
            <TableHead scope="col">Contact</TableHead>
            <TableHead scope="col">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {branches.map((branch) => (
            <TableRow key={branch.id}>
              <TableCell>
                <Link
                  href={`/businesses/${businessId}/branches/${branch.id}`}
                  className="flex flex-col rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                >
                  <span className="font-label text-label-lg text-light-primary hover:underline">{branch.name}</span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {branch.address ?? "No address"}
                  </span>
                </Link>
              </TableCell>
              <TableCell className="font-mono text-mono-md text-light-on-surface">{branch.code}</TableCell>
              <TableCell className="font-mono text-mono-sm text-light-on-surface-variant">
                {branch.contactNumber ?? "—"}
              </TableCell>
              <TableCell>
                <ActiveStatusBadge isActive={branch.isActive} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
