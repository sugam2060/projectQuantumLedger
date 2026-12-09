import { parseEnum } from "@/lib/search-params";
import { BusinessesList } from "./BusinessesList";
import { BusinessViewTabs } from "./BusinessViewTabs";
import { RequestsList } from "./RequestsList";

type BusinessesContentProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Picks the Businesses or Requests view from `?view=`. Render inside <Suspense> (reads searchParams). */
export async function BusinessesContent({ searchParams }: BusinessesContentProps) {
  const view = parseEnum((await searchParams).view, ["all", "requests"] as const, "all");
  if (view === "requests") {
    return (
      <>
        <BusinessViewTabs value="requested" />
        <RequestsList searchParams={searchParams} />
      </>
    );
  }
  return <BusinessesList searchParams={searchParams} />;
}
