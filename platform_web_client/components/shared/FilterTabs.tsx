import Link from "next/link";
import { cn } from "@/lib/utils";

type FilterTabsProps = {
  label: string;
  options: { value: string; label: string; href: string }[];
  current: string;
};

/** URL-driven filter: each option is a link, so it works without JS and is shareable. */
export function FilterTabs({ label, options, current }: FilterTabsProps) {
  return (
    <nav aria-label={label} className="inline-flex w-fit max-w-full flex-wrap gap-1 rounded-md bg-light-surface-container p-1">
      {options.map((option) => {
        const active = option.value === current;
        return (
          <Link
            key={option.value}
            href={option.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change outline-none focus-visible:outline-2 focus-visible:outline-light-primary",
              active
                ? "bg-light-primary text-light-on-primary"
                : "text-light-on-surface-variant hover:text-light-on-surface",
            )}
          >
            {option.label}
          </Link>
        );
      })}
    </nav>
  );
}
