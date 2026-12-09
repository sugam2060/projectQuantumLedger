import Link from "next/link";
import { MdOutlineGroup } from "react-icons/md";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import type { Branch, Member } from "@/types/shared/api";

type MembersTableProps = { members: Member[]; branches: Branch[]; currentUserId: string };

export function MembersTable({ members, branches, currentUserId }: MembersTableProps) {
  if (members.length === 0) {
    return <EmptyState icon={MdOutlineGroup} title="No members yet" description="Invite people from the Invitations tab. They appear here once they accept." />;
  }
  const branchName = (id: string | null) => (id ? (branches.find((branch) => branch.id === id)?.name ?? "Unknown branch") : "All branches");

  return (
    <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Member</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Branch</TableHead>
            <TableHead>Joined</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => (
            <TableRow key={member.userId}>
              <TableCell>
                <Link href={`/team/members/${member.userId}`} className="flex flex-col gap-0.5 rounded-sm focus-visible:outline-2 focus-visible:outline-light-primary">
                  <span className="font-label text-label-lg text-light-primary hover:underline">
                    {member.name}
                    {member.userId === currentUserId ? <span className="ml-gutter-sm font-body text-body-sm text-light-on-surface-variant">(you)</span> : null}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">{member.email}</span>
                </Link>
              </TableCell>
              <TableCell>{member.isOwner ? <Badge variant="success">Owner</Badge> : (member.role?.name ?? <span className="text-light-on-surface-variant">No role</span>)}</TableCell>
              <TableCell className="text-light-on-surface-variant">{branchName(member.branchId)}</TableCell>
              <TableCell className="text-light-on-surface-variant">{formatDate(member.joinedAt)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
