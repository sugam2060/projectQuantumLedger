import { whenAllowed } from "@/lib/forbidden";
import { Suspense } from "react";
import type { Metadata } from "next";
import { listBranches } from "@/api/businesses";
import { listTerminals } from "@/api/terminals";
import { PageBody, PageHeader } from "@/components/shared/PageHeader";
import { RestrictedState } from "@/components/shared/RestrictedState";
import { TableSkeleton } from "@/components/shared/TableSkeleton";
import { TerminalFilters } from "@/components/terminals/TerminalFilters";
import { TerminalsTable } from "@/components/terminals/TerminalsTable";
import { getAppContext } from "@/lib/auth/context";
import { orFallback } from "@/lib/safe";
import { TERMINAL_STATUSES } from "@/types/terminals/schemas";
import { z } from "zod";

export const metadata: Metadata = { title: "Terminals" };

const searchSchema = z.object({
  branchId: z.uuid().optional().catch(undefined),
  status: z.enum(TERMINAL_STATUSES).optional().catch(undefined),
});

export default function TerminalsPage({ searchParams }: PageProps<"/terminals">) {
  return (
    <>
      <PageHeader title="Terminals" description="Point-of-sale terminals across your branches. Activate them, rename them, set them to maintenance, or request a revocation." />
      <PageBody>
        <Suspense fallback={<TableSkeleton columns={6} />}>
          <Terminals searchParams={searchParams} />
        </Suspense>
      </PageBody>
    </>
  );
}

async function Terminals({ searchParams }: Pick<PageProps<"/terminals">, "searchParams">) {
  const raw = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const { branchId, status } = searchSchema.parse({ branchId: first(raw.branchId), status: first(raw.status) });

  const { businessId, branchId: ownBranch } = await getAppContext();
  if (ownBranch) {
    // The terminal list is business-wide; branch-limited members are refused by the API.
    return <RestrictedState what="terminals for the whole business" />;
  }

  const [result, branches] = await Promise.all([
    whenAllowed(listTerminals(businessId, { ...(branchId ? { branchId } : {}), ...(status ? { status } : {}) })),
    orFallback(listBranches(businessId), []),
  ]);
  if (!result.allowed) return <RestrictedState what="terminals" />;
  const page = result.data;

  return (
    <>
      <TerminalFilters branches={branches} branchId={branchId ?? ""} status={status ?? ""} />
      <TerminalsTable terminals={page.items} branches={branches} filtered={Boolean(branchId || status)} />
      {page.nextCursor ? <p className="font-body text-body-sm text-light-on-surface-variant">Showing the newest 100 terminals. Use the filters to narrow the list.</p> : null}
    </>
  );
}
