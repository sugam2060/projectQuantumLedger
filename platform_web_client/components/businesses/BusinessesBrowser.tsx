"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MdOutlineReceiptLong, MdOutlineSearch } from "react-icons/md";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/session/Can";
import { PlatformPermission } from "@/lib/auth/permissions";
import { businessLocation } from "@/lib/business-format";
import { formatNumber } from "@/lib/format";
import type { BusinessSummary } from "@/types/businesses/api";
import { BusinessLogsDialog } from "./BusinessLogsDialog";
import { ActiveStatusBadge } from "./BusinessStatusBadge";
import { BusinessViewTabs } from "./BusinessViewTabs";

type BusinessesBrowserProps = { businesses: BusinessSummary[]; total: number };

/** Mockup business list: filter pills, search, and a table with a per-row logs action. */
export function BusinessesBrowser({ businesses, total }: BusinessesBrowserProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "active">("all");
  const [query, setQuery] = useState("");

  const activeCount = useMemo(() => businesses.filter((business) => business.isActive).length, [businesses]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return businesses.filter((business) => {
      if (filter === "active" && !business.isActive) return false;
      if (!needle) return true;
      return [business.displayName, business.legalName, business.id, businessLocation(business)]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [businesses, filter, query]);

  return (
    <>
      <div className="flex flex-col justify-between gap-gutter-md sm:flex-row sm:items-center">
        <BusinessViewTabs value={filter} counts={{ all: total, active: activeCount }} onFilterChange={setFilter} />
        <div className="relative flex items-center">
          <MdOutlineSearch aria-hidden="true" className="pointer-events-none absolute left-3 size-[18px] text-light-outline" />
          <label htmlFor="biz-search" className="sr-only">
            Search businesses
          </label>
          <input
            id="biz-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search business, city, or ID..."
            className="min-h-[40px] w-full rounded border border-light-outline-variant bg-light-surface-container-lowest py-1.5 pr-gutter-md pl-9 font-body text-body-sm outline-none placeholder:text-light-outline focus:border-light-primary focus:ring-1 focus:ring-light-primary sm:w-64"
          />
        </div>
      </div>

      <section className="flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
        <div className="w-full overflow-x-auto rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-light-outline-variant bg-light-surface-container-low">
              <tr>
                {["Business", "Branches", "Terminals", "Status", "Business logs"].map((heading, index) => (
                  <th
                    key={heading}
                    scope="col"
                    className={`px-gutter-md py-gutter-sm text-light-on-surface-variant ${index === 1 || index === 2 || index === 4 ? "text-right" : ""}`}
                  >
                    <span className="font-label text-label-md">{heading}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-gutter-md py-gutter-lg text-center font-body text-body-md text-light-on-surface-variant">
                    No businesses match your search.
                  </td>
                </tr>
              ) : (
                visible.map((business) => (
                  <tr
                    key={business.id}
                    className="cursor-pointer hover:bg-light-surface-container-low/60"
                    onClick={() => router.push(`/businesses/${business.id}`)}
                  >
                    <td className="px-gutter-md py-gutter-sm">
                      <a
                        href={`/businesses/${business.id}`}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          router.push(`/businesses/${business.id}`);
                        }}
                        className="flex flex-col rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                      >
                        <span className="font-label text-label-md text-light-on-surface">{business.displayName}</span>
                        <span className="font-body text-body-sm text-light-on-surface-variant">
                          {business.id.slice(0, 8).toUpperCase()} · {businessLocation(business)}
                        </span>
                      </a>
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums">
                      {business.branchCount === undefined ? "—" : formatNumber(business.branchCount)}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums">
                      {business.terminalCounts ? formatNumber(business.terminalCounts.total) : "—"}
                    </td>
                    <td className="px-gutter-md py-gutter-sm">
                      <ActiveStatusBadge isActive={business.isActive} />
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right" onClick={(event) => event.stopPropagation()}>
                      <Can permission={PlatformPermission.AUDIT_READ}>
                        <BusinessLogsDialog
                          businessId={business.id}
                          businessName={business.displayName}
                          subtitle={`${business.legalName} (${business.id.slice(0, 8).toUpperCase()}) · ${businessLocation(business)}`}
                          trigger={
                            <Button type="button" variant="outline" size="sm">
                              <MdOutlineReceiptLong aria-hidden="true" className="size-[15px]" />
                              View &amp; export
                            </Button>
                          }
                        />
                      </Can>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
