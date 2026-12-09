"use client";

import { useRouter } from "next/navigation";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type BusinessFilter = "all" | "active" | "requested";

type BusinessViewTabsProps = {
  value: BusinessFilter;
  counts?: { all: number; active: number };
  onFilterChange?: (filter: "all" | "active") => void;
};

function Count({ value }: { value: number | undefined }) {
  return value === undefined ? null : (
    <span className="ml-1 font-mono text-mono-sm tabular-nums">{value}</span>
  );
}

/** Mockup filter pills. "Requested" opens the business requests view; the others filter the list. */
export function BusinessViewTabs({ value, counts, onFilterChange }: BusinessViewTabsProps) {
  const router = useRouter();

  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        if (next === "requested") router.push("/businesses?view=requests");
        else if (onFilterChange) onFilterChange(next === "active" ? "active" : "all");
        else router.push("/businesses");
      }}
    >
      <TabsList aria-label="Filter businesses">
        <TabsTrigger value="all">
          All <Count value={counts?.all} />
        </TabsTrigger>
        <TabsTrigger value="active">
          Active <Count value={counts?.active} />
        </TabsTrigger>
        <TabsTrigger value="requested">Requested</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
