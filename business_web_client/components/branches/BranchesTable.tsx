import Link from "next/link";
import { MdOutlineStorefront } from "react-icons/md";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import type { Branch } from "@/types/shared/api";

export function BranchesTable({ branches }: { branches: Branch[] }) {
  if (branches.length === 0) {
    return <EmptyState icon={MdOutlineStorefront} title="No branches" description="Branches are created by the Fortis team when your business is provisioned or expanded. Contact support to add one." />;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Branch</TableHead>
            <TableHead>Code</TableHead>
            <TableHead>Address</TableHead>
            <TableHead>Contact</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Created</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {branches.map((branch) => (
            <TableRow key={branch.id}>
              <TableCell>
                <Link href={`/branches/${branch.id}`} className="font-label text-label-lg text-light-primary hover:underline focus-visible:outline-2 focus-visible:outline-light-primary">
                  {branch.name}
                </Link>
              </TableCell>
              <TableCell className="font-mono text-mono-md">{branch.code}</TableCell>
              <TableCell className="text-light-on-surface-variant">{branch.address ?? "–"}</TableCell>
              <TableCell className="font-mono text-mono-md text-light-on-surface-variant">{branch.contactNumber ?? "–"}</TableCell>
              <TableCell><StatusBadge status={branch.status} /></TableCell>
              <TableCell className="text-light-on-surface-variant">{formatDate(branch.createdAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
