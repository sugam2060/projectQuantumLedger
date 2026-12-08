"use client";

import Link from "next/link";
import { MdOutlineArrowBack } from "react-icons/md";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions } from "@/hooks/usePermissions";
import { Permission } from "@/lib/permissions";
import type { Branch, MemberDetail, PermissionInfo, Role } from "@/types/shared/api";
import { EndMembershipButton } from "./EndMembershipButton";
import { MemberAccessForm } from "./MemberAccessForm";
import { MemberOverrides } from "./MemberOverrides";

type MemberDetailViewProps = {
  member: MemberDetail;
  roles: Role[];
  branches: Branch[];
  catalogue: PermissionInfo[];
  currentUserId: string;
};

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
      <header className="flex flex-col gap-0.5">
        <h2 className="font-title text-title-lg text-light-primary">{title}</h2>
        <p className="max-w-[70ch] font-body text-body-sm text-pretty text-light-on-surface-variant">{description}</p>
      </header>
      {children}
    </section>
  );
}

export function MemberDetailView({ member, roles, branches, catalogue, currentUserId }: MemberDetailViewProps) {
  const access = usePermissions();
  const isSelf = member.userId === currentUserId;
  const editable = !member.isOwner;
  const canUpdate = editable && access.can(Permission.MEMBER_UPDATE) && roles.length > 0;
  const canOverride = editable && access.can(Permission.OVERRIDE_MANAGE);
  const canEnd = editable && !isSelf && access.can(Permission.MEMBER_END);

  return (
    <>
      <Link href="/team" className="inline-flex w-fit items-center gap-1.5 rounded-sm font-label text-label-md text-light-secondary hover:text-light-primary hover:underline">
        <MdOutlineArrowBack aria-hidden="true" className="size-4" />
        All members
      </Link>

      <div className="flex flex-wrap items-center gap-gutter-md">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-headline text-headline-sm text-light-primary">{member.name}</h2>
          <p className="font-mono text-mono-md text-light-on-surface-variant">{member.email}</p>
        </div>
        {member.isOwner ? <Badge variant="success">Owner</Badge> : null}
      </div>

      {member.isOwner ? (
        <p className="rounded-md border border-light-info bg-light-info-container p-gutter-md font-body text-body-sm text-light-on-info-container">
          Owners have full access to the business. Their role, branch and permissions cannot be changed here.
        </p>
      ) : (
        <>
          <Section title="Role and branch" description="The role sets the baseline of what this person can do. The branch limits where they can do it.">
            {!access.ready ? (
              <Skeleton aria-hidden="true" className="h-20 w-full" />
            ) : canUpdate ? (
              <MemberAccessForm member={member} roles={roles} branches={branches} canChangeBranch={access.branchId === null} />
            ) : (
              <dl className="grid grid-cols-[auto_1fr] gap-x-gutter-lg gap-y-gutter-xs font-body text-body-md">
                <dt className="text-light-on-surface-variant">Role</dt>
                <dd>{member.role?.name ?? "No role"}</dd>
                <dt className="text-light-on-surface-variant">Branch</dt>
                <dd>{member.branchId ? (branches.find((branch) => branch.id === member.branchId)?.name ?? "Unknown branch") : "All branches"}</dd>
              </dl>
            )}
          </Section>

          {access.can(Permission.OVERRIDE_MANAGE) || member.overrides.length > 0 ? (
            <Section
              title="Permission overrides"
              description="Grant or remove a single permission for this person without changing their role. Role means the role decides. A tick shows the permission is currently granted."
            >
              <MemberOverrides userId={member.userId} catalogue={catalogue} overrides={member.overrides} effective={member.effectivePermissions} canEdit={canOverride} />
            </Section>
          ) : null}

          {canEnd ? (
            <Section title="End membership" description="Remove this person from the business. Their account stays and can be invited again.">
              <div><EndMembershipButton userId={member.userId} name={member.name} /></div>
            </Section>
          ) : null}
        </>
      )}
    </>
  );
}
