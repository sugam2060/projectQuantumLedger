import { FilterTabs } from "@/components/shared/FilterTabs";

export type BusinessesView = "all" | "requests";

export function BusinessesTabs({ current }: { current: BusinessesView }) {
  return (
    <FilterTabs
      label="Businesses view"
      current={current}
      options={[
        { value: "all", label: "Businesses", href: "/businesses" },
        { value: "requests", label: "Requests", href: "/businesses?view=requests" },
      ]}
    />
  );
}
