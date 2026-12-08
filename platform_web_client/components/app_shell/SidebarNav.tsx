"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "@/components/session/session-context";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NavSkeleton } from "./NavSkeleton";
import { NAV_ITEMS } from "./nav-items";

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

const ITEM_BASE =
  "flex shrink-0 items-center gap-gutter-sm rounded px-gutter-sm py-2.5 font-label text-label-md transition-colors duration-state-change outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-fortis-sage";

/** Nav items come from the session store: skeleton until the first /me result, then permission-filtered. */
export function SidebarNav() {
  const pathname = usePathname();
  const status = useSession((state) => state.status);
  const permissions = useSession((state) => state.permissions);

  if (status === "loading") return <NavSkeleton />;
  if (status === "error" && permissions.length === 0) {
    return (
      <div role="alert" className="flex flex-col items-start gap-gutter-sm rounded border border-dark-outline-variant p-gutter-sm">
        <p className="font-body text-body-sm text-dark-on-surface-variant">We could not load your access.</p>
        <Button type="button" variant="outline" size="sm" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </div>
    );
  }

  return (
    <nav aria-label="Platform navigation" className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {NAV_ITEMS.filter((item) => !item.permission || permissions.includes(item.permission)).map((item) => {
        const Icon = item.icon;
        if (item.comingSoon) {
          return (
            <span
              key={item.label}
              aria-disabled="true"
              className={cn(ITEM_BASE, "cursor-not-allowed justify-between text-dark-on-surface-variant/50")}
            >
              <span className="inline-flex items-center gap-gutter-sm">
                <Icon aria-hidden="true" className="size-[18px]" />
                {item.label}
              </span>
              <span className="rounded-sm border border-dark-outline-variant px-1.5 py-px font-mono text-mono-sm">
                Soon
              </span>
            </span>
          );
        }
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.label}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              ITEM_BASE,
              active
                ? "bg-dark-secondary-container text-dark-on-secondary-container"
                : "text-dark-on-surface-variant hover:bg-dark-surface-container hover:text-fortis-offwhite",
            )}
          >
            <Icon aria-hidden="true" className="size-[18px]" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
