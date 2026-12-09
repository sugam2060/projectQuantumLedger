import Link from "next/link";
import type { IconType } from "react-icons";
import {
  MdChevronRight,
  MdOutlineAnalytics,
  MdOutlineCreditCard,
  MdOutlineDomain,
  MdOutlineGroup,
  MdOutlineTerminal,
} from "react-icons/md";
import { SectionCard } from "@/components/shared/SectionCard";
import { cn } from "@/lib/utils";

type Module = { title: string; description: string; icon: IconType; href?: string };

const MODULES: Module[] = [
  { title: "Businesses", description: "Review requests, open businesses and add branches.", icon: MdOutlineDomain, href: "/businesses" },
  { title: "Platform team", description: "Invite staff and manage who can do what.", icon: MdOutlineGroup, href: "/team" },
  { title: "Platform logs", description: "System events, auth audits and sync diagnostics.", icon: MdOutlineTerminal },
  { title: "Analytics and stock prediction", description: "Run the Predict and Analyse pipeline for a business.", icon: MdOutlineAnalytics },
  { title: "Subscriptions", description: "Billing plans and seat quotas.", icon: MdOutlineCreditCard },
];

export function PlatformModules() {
  return (
    <SectionCard title="Platform modules" description="Where each tool lives. Greyed items are on the way." className="xl:col-span-5">
      <ul className="flex flex-col gap-gutter-sm">
        {MODULES.map(({ title, description, icon: Icon, href }) => {
          const body = (
            <>
              <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-light-primary" />
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="font-label text-label-lg text-light-on-surface">{title}</span>
                <span className="font-body text-body-sm text-light-on-surface-variant">{description}</span>
              </span>
              {href ? (
                <MdChevronRight aria-hidden="true" className="size-[18px] shrink-0 self-center text-light-on-surface-variant" />
              ) : (
                <span className="shrink-0 self-center rounded-sm border border-light-outline-variant px-1.5 py-px font-mono text-mono-sm text-light-on-surface-variant">
                  Soon
                </span>
              )}
            </>
          );
          const base = "flex items-start gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md";
          return (
            <li key={title}>
              {href ? (
                <Link
                  href={href}
                  className={cn(base, "transition-colors duration-state-change outline-none hover:bg-light-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary")}
                >
                  {body}
                </Link>
              ) : (
                <div aria-disabled="true" className={cn(base, "opacity-60")}>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}
