import { whenAllowed } from "@/lib/forbidden";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { listAuditLogs } from "@/api/audit-logs";
import { listMembers } from "@/api/team";
import { AuditFilters } from "@/components/audit/AuditFilters";
import { AuditTable } from "@/components/audit/AuditTable";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { RestrictedState } from "@/components/shared/RestrictedState";
import { TableSkeleton } from "@/components/shared/TableSkeleton";
import { buttonVariants } from "@/components/ui/button";
import { getAppContext } from "@/lib/auth/context";
import { orFallback } from "@/lib/safe";

export const metadata: Metadata = { title: "Audit log" };

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined);
const searchSchema = z.object({
  eventType: z.string().trim().max(64).regex(/^[A-Za-z0-9_.:-]*$/).optional().catch(undefined),
  userId: z.uuid().optional().catch(undefined),
  from: day,
  to: day,
  cursor: z.string().max(512).optional().catch(undefined),
});

export default function AuditLogPage({ searchParams }: PageProps<"/audit-log">) {
  return (
    <>
      <PageHeader title="Audit log" description="Security and access events in this business, newest first." />
      <PageBody>
        <Suspense fallback={<TableSkeleton columns={6} />}>
          <AuditLog searchParams={searchParams} />
        </Suspense>
      </PageBody>
    </>
  );
}

async function AuditLog({ searchParams }: Pick<PageProps<"/audit-log">, "searchParams">) {
  const raw = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const filters = searchSchema.parse({
    eventType: first(raw.eventType),
    userId: first(raw.userId),
    from: first(raw.from),
    to: first(raw.to),
    cursor: first(raw.cursor),
  });

  const { businessId, branchId } = await getAppContext();
  // The audit log is business-wide, so branch-limited members are refused.
  if (branchId) return <RestrictedState what="the audit log" />;

  const [result, members] = await Promise.all([
    whenAllowed(listAuditLogs(businessId, {
      ...(filters.eventType ? { eventType: filters.eventType } : {}),
      ...(filters.userId ? { userId: filters.userId } : {}),
      // Date inputs are calendar days; the API wants timezone-aware instants, so use whole UTC days.
      ...(filters.from ? { from: `${filters.from}T00:00:00Z` } : {}),
      ...(filters.to ? { to: `${filters.to}T23:59:59.999Z` } : {}),
      ...(filters.cursor ? { cursor: filters.cursor } : {}),
    })),
    orFallback(listMembers(businessId, null), []),
  ]);
  if (!result.allowed) return <RestrictedState what="the audit log" />;
  const page = result.data;

  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ eventType: filters.eventType, userId: filters.userId, from: filters.from, to: filters.to })) {
    if (value) query.set(key, value);
  }
  const nextQuery = new URLSearchParams(query);
  if (page.nextCursor) nextQuery.set("cursor", page.nextCursor);

  return (
    <>
      <AuditFilters values={{ eventType: filters.eventType ?? "", userId: filters.userId ?? "", from: filters.from ?? "", to: filters.to ?? "" }} members={members} />
      <AuditTable entries={page.items} members={members} filtered={query.size > 0} />
      <nav aria-label="Audit log pages" className="flex items-center gap-gutter-sm">
        {filters.cursor ? <Link href={query.size ? `/audit-log?${query}` : "/audit-log"} className={buttonVariants({ variant: "outline" })}>Back to newest</Link> : null}
        {page.nextCursor ? <Link href={`/audit-log?${nextQuery}`} className={buttonVariants({ variant: "outline" })}>Older events</Link> : null}
      </nav>
    </>
  );
}
