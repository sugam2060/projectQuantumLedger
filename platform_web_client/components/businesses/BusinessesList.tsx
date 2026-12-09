import { listBusinesses } from "@/api/platform-businesses";
import { Pagination } from "@/components/shared/Pagination";
import { parsePage } from "@/lib/search-params";
import { BusinessesBrowser } from "./BusinessesBrowser";

const PAGE_SIZE = 20;

type BusinessesListProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Async Server Component: reads searchParams and the session, so render it inside <Suspense>. */
export async function BusinessesList({ searchParams }: BusinessesListProps) {
  const page = parsePage((await searchParams).page);
  const { data, pagination } = await listBusinesses(page, PAGE_SIZE);

  return (
    <>
      <BusinessesBrowser businesses={data} total={pagination.total} />
      <Pagination
        pagination={pagination}
        noun="businesses"
        hrefForPage={(target) => (target === 1 ? "/businesses" : `/businesses?page=${target}`)}
      />
    </>
  );
}
