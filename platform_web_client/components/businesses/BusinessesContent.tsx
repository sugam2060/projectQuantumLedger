import { parseEnum } from "@/lib/search-params";
import { BusinessesList } from "./BusinessesList";
import { BusinessesTabs } from "./BusinessesTabs";
import { RequestsList } from "./RequestsList";

type BusinessesContentProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Picks the Businesses or Requests view from `?view=`. Render inside <Suspense> (reads searchParams). */
export async function BusinessesContent({ searchParams }: BusinessesContentProps) {
  const view = parseEnum((await searchParams).view, ["all", "requests"] as const, "all");
  return (
    <>
      <BusinessesTabs current={view} />
      {view === "requests" ? (
        <RequestsList searchParams={searchParams} />
      ) : (
        <BusinessesList searchParams={searchParams} />
      )}
    </>
  );
}
