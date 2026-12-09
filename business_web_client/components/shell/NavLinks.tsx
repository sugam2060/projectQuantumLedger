"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { IconType } from "react-icons";
import {
  MdOutlineHistory,
  MdOutlineGroup,
  MdOutlineHome,
  MdOutlinePointOfSale,
  MdOutlineReceiptLong,
  MdOutlineSettings,
  MdOutlineStorefront,
} from "react-icons/md";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions } from "@/hooks/usePermissions";
import { cn } from "@/lib/utils";
import type { NavItem, NavIconKey } from "@/lib/nav";

const ICONS: Record<NavIconKey, IconType> = {
  overview: MdOutlineHome,
  branches: MdOutlineStorefront,
  team: MdOutlineGroup,
  terminals: MdOutlinePointOfSale,
  requests: MdOutlineReceiptLong,
  audit: MdOutlineHistory,
  settings: MdOutlineSettings,
};

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { ready, can } = usePermissions();
  if (!ready) {
    // Same height as the real list, so nothing shifts when the permissions arrive.
    return (
      <div aria-busy="true" aria-label="Loading navigation" className="flex flex-col gap-1">
        {items.map(({ href }) => (
          <Skeleton key={href} className="h-[42px] w-full bg-dark-surface-container" />
        ))}
      </div>
    );
  }
  return (
    <nav aria-label="Main navigation" className="flex flex-col gap-1">
      {items.filter((item) => !item.permission || can(item.permission)).map(({ href, label, icon }) => {
        const Icon = ICONS[icon];
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-gutter-sm rounded px-gutter-sm py-2.5 transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fortis-sage",
              active
                ? "bg-dark-secondary-container text-dark-on-secondary-container"
                : "text-dark-on-surface-variant hover:bg-dark-surface-container hover:text-fortis-offwhite",
            )}
          >
            <Icon aria-hidden="true" className="size-[18px] shrink-0" />
            <span className="font-label text-label-md">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
