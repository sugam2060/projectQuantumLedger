import Image from "next/image";
import type { IconType } from "react-icons";
import { MdOutlineCreditCard, MdOutlineDomain, MdOutlineTerminal } from "react-icons/md";

const CAPABILITIES: { icon: IconType; title: string; description: string }[] = [
  {
    icon: MdOutlineDomain,
    title: "Tenant & business oversight",
    description: "Monitor active businesses, branches, terminals, and KYC onboarding requests.",
  },
  {
    icon: MdOutlineCreditCard,
    title: "Subscriptions & seat quotas",
    description: "Manage billing plans, branch licenses, terminal seats, and payment ledgers.",
  },
  {
    icon: MdOutlineTerminal,
    title: "Platform logs & diagnostics",
    description: "Inspect system API events, audit trails, and run stock prediction analytics.",
  },
];

export function AuthAside() {
  return (
    <aside className="relative flex flex-col justify-between gap-gutter-xl overflow-hidden bg-dark-primary-container p-gutter-xl text-dark-on-primary-container lg:col-span-5 lg:p-12">
      <Image
        src="/logo/fortis_icon_darkbg.svg"
        alt=""
        aria-hidden="true"
        width={361}
        height={378}
        priority
        className="pointer-events-none absolute -right-16 -bottom-16 h-auto w-[380px] opacity-[0.06] select-none"
      />

      <div className="relative z-10 flex items-center justify-between">
        <Image
          src="/logo/fortis_logo_darkbg.svg"
          alt="Fortis"
          width={1290}
          height={400}
          priority
          className="h-7 w-auto"
        />
        <span className="rounded-sm border border-dark-outline-variant px-2.5 py-1 font-mono text-mono-sm text-dark-secondary">
          Platform Console
        </span>
      </div>

      <div className="relative z-10 flex max-w-md flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-headline-lg text-balance text-fortis-offwhite">
            Maintain the entire Fortis platform
          </h2>
          <p className="font-body text-body-md text-pretty text-dark-on-surface-variant">
            Internal operations console for platform maintainers overseeing tenant businesses,
            subscriptions, and system health.
          </p>
        </div>

        <ul className="flex flex-col gap-gutter-md border-t border-dark-outline-variant pt-gutter-sm">
          {CAPABILITIES.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex items-start gap-gutter-md">
              <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-fortis-sage" />
              <div className="flex flex-col gap-0.5">
                <span className="font-title text-title-md text-fortis-offwhite">{title}</span>
                <span className="font-body text-body-sm text-dark-on-surface-variant">
                  {description}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative z-10 border-t border-dark-outline-variant pt-gutter-md">
        <p className="font-body text-body-sm text-pretty text-dark-on-surface-variant">
          Restricted to authorized Fortis platform maintainers, platform ops, and read-only
          auditors.
        </p>
      </div>
    </aside>
  );
}
