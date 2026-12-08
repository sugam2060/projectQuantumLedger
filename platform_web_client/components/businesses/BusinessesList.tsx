import { listBusinesses } from "@/api/platform-businesses";
import { Pagination } from "@/components/shared/Pagination";
import { SectionCard } from "@/components/shared/SectionCard";
import { parsePage } from "@/lib/search-params";
import { BusinessesTable } from "./BusinessesTable";

const PAGE_SIZE = 20;

type BusinessesListProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Async Server Component: reads searchParams and the session, so render it inside <Suspense>. */
export async function BusinessesList({ searchParams }: BusinessesListProps) {
  const page = parsePage((await searchParams).page);
  const { data, pagination } = await listBusinesses(page, PAGE_SIZE);

  return (
    <SectionCard title="All businesses" description="Newest first. Open a business to see its branches and members.">
      <BusinessesTable businesses={data} />
      <Pagination
        pagination={pagination}
        noun="businesses"
        hrefForPage={(target) => (target === 1 ? "/businesses" : `/businesses?page=${target}`)}
      />
    </SectionCard>
  );
}
