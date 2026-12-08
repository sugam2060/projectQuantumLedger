import { listInvitations, listPlatformUsers } from "@/api/platform-users";
import { CursorPager } from "@/components/shared/CursorPager";
import { FilterTabs } from "@/components/shared/FilterTabs";
import { SectionCard } from "@/components/shared/SectionCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { ApiError } from "@/api/client";
import { parseEnum } from "@/lib/search-params";
import { InvitationsTable } from "./InvitationsTable";
import { StaffTable } from "./StaffTable";

const PAGE_SIZE = 20;
const VIEWS = ["members", "invitations"] as const;

function href(view: (typeof VIEWS)[number], cursor?: string): string {
  const query = new URLSearchParams();
  if (view !== "members") query.set("view", view);
  if (cursor) query.set("cursor", cursor);
  const qs = query.toString();
  return qs ? `/team?${qs}` : "/team";
}

type TeamContentProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * Reads searchParams and the session: render inside <Suspense>. Staff without the read permission get a
 * 403 from the backend (the real enforcement) and see an explanation instead of the error page.
 */
export async function TeamContent({ searchParams }: TeamContentProps) {
  try {
    return await renderTeam(searchParams);
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) {
      return (
        <EmptyState
          title="Team access is limited to platform admins"
          message="Ask an admin if you need to see or invite staff."
        />
      );
    }
    throw error;
  }
}

async function renderTeam(searchParams: TeamContentProps["searchParams"]) {
  const params = await searchParams;
  const view = parseEnum(params.view, VIEWS, "members");
  const rawCursor = Array.isArray(params.cursor) ? params.cursor[0] : params.cursor;
  const cursor = rawCursor && rawCursor.length <= 512 ? rawCursor : undefined;

  const tabs = (
    <FilterTabs
      label="Team view"
      current={view}
      options={[
        { value: "members", label: "Members", href: href("members") },
        { value: "invitations", label: "Invitations", href: href("invitations") },
      ]}
    />
  );

  if (view === "invitations") {
    const { items, nextCursor } = await listInvitations({ cursor, limit: PAGE_SIZE });
    return (
      <SectionCard title="Invitations" description="Pending invitations can be revoked until they are used." action={tabs}>
        <InvitationsTable invitations={items} />
        <CursorPager firstHref={href("invitations")} onFirstPage={!cursor} nextHref={nextCursor ? href("invitations", nextCursor) : null} />
      </SectionCard>
    );
  }

  const { items, nextCursor } = await listPlatformUsers({ cursor, limit: PAGE_SIZE });
  return (
    <SectionCard title="Platform members" description="Everyone with access to this console, newest first." action={tabs}>
      <StaffTable users={items} />
      <CursorPager firstHref={href("members")} onFirstPage={!cursor} nextHref={nextCursor ? href("members", nextCursor) : null} />
    </SectionCard>
  );
}
