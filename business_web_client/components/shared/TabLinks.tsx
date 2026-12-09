"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type TabItem = { href: string; label: string };

/** Route tabs under a page title. The tab is active for its path and every path below it. */
export function TabLinks({ items, label }: { items: TabItem[]; label: string }) {
  const pathname = usePathname();
  const activeHref = items
    .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav aria-label={label} className="-mb-px flex gap-gutter-lg overflow-x-auto">
      {items.map(({ href, label: text }) => (
        <Link
          key={href}
          href={href}
          aria-current={href === activeHref ? "page" : undefined}
          className={cn(
            "border-b-2 py-gutter-sm font-label text-label-lg whitespace-nowrap transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary",
            href === activeHref
              ? "border-light-secondary text-light-primary"
              : "border-transparent text-light-on-surface-variant hover:text-light-primary",
          )}
        >
          {text}
        </Link>
      ))}
    </nav>
  );
}
