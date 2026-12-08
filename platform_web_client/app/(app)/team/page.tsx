import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { TableSkeleton } from "@/components/shared/TableSkeleton";
import { Can } from "@/components/session/Can";
import { InviteStaffDialog } from "@/components/team/InviteStaffDialog";
import { PlatformPermission } from "@/lib/auth/permissions";
import { TeamContent } from "@/components/team/TeamContent";

export const metadata: Metadata = { title: "Team — Fortis" };

export default function TeamPage({ searchParams }: PageProps<"/team">) {
  return (
    <>
      <PageHeader
        title="Platform team"
        subtitle="Invite staff and see who has joined or is still waiting to accept."
        actions={
          <Can permission={PlatformPermission.PLATFORM_USER_INVITE}>
            <InviteStaffDialog />
          </Can>
        }
      />
      <main className="flex flex-1 flex-col gap-gutter-lg p-gutter-lg">
        <Suspense fallback={<TableSkeleton />}>
          <TeamContent searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
