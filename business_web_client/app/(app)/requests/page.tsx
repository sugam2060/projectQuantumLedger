import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { listBranches } from "@/api/businesses";
import { listServiceRequests } from "@/api/requests";
import { RequestFilters } from "@/components/requests/RequestFilters";
import { RequestsTable } from "@/components/requests/RequestsTable";
import { RequestsToolbar } from "@/components/requests/RequestsToolbar";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { RestrictedState } from "@/components/shared/RestrictedState";
import { TableSkeleton } from "@/components/shared/TableSkeleton";
import { buttonVariants } from "@/components/ui/button";
import { getAppContext } from "@/lib/auth/context";
import { whenAllowed } from "@/lib/forbidden";
import { orFallback } from "@/lib/safe";
import { requestListSearchSchema } from "@/types/requests/schemas";

export const metadata: Metadata = { title: "Requests" };

export default function RequestsPage({ searchParams }: PageProps<"/requests">) {
  return (
    <>
      <PageHeader
        title="Requests"
        description="Ask for new branches and terminals, or for a revocation. Each request is paid, then reviewed by the Fortis team."
        actions={<Suspense fallback={null}><Toolbar /></Suspense>}
      />
      <PageBody>
        <Suspense fallback={<TableSkeleton columns={6} />}>
          <Requests searchParams={searchParams} />
        </Suspense>
      </PageBody>
    </>
  );
}

async function Toolbar() {
  const { businessId } = await getAppContext();
  const branches = await orFallback(listBranches(businessId), []);
  return <RequestsToolbar branches={branches} />;
}

async function Requests({ searchParams }: Pick<PageProps<"/requests">, "searchParams">) {
  const raw = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const { kind, status, cursor } = requestListSearchSchema.parse({ kind: first(raw.kind), status: first(raw.status), cursor: first(raw.cursor) });

  const { businessId } = await getAppContext();
  const result = await whenAllowed(listServiceRequests(businessId, { ...(kind ? { kind } : {}), ...(status ? { status } : {}), ...(cursor ? { cursor } : {}) }));
  if (!result.allowed) return <RestrictedState what="requests" />;
  const page = result.data;

  const nextQuery = new URLSearchParams();
  if (kind) nextQuery.set("kind", kind);
  if (status) nextQuery.set("status", status);
  const firstHref = nextQuery.size ? `/requests?${nextQuery}` : "/requests";
  if (page.nextCursor) nextQuery.set("cursor", page.nextCursor);

  return (
    <>
      <RequestFilters kind={kind ?? ""} status={status ?? ""} />
      <RequestsTable requests={page.items} filtered={Boolean(kind || status)} />
      {cursor || page.nextCursor ? (
        <nav aria-label="Pagination" className="flex items-center gap-gutter-sm">
          {cursor ? <Link href={firstHref} className={buttonVariants({ variant: "outline" })}>Back to newest</Link> : null}
          {page.nextCursor ? <Link href={`/requests?${nextQuery}`} className={buttonVariants({ variant: "outline" })}>Older requests</Link> : null}
        </nav>
      ) : null}
    </>
  );
}
