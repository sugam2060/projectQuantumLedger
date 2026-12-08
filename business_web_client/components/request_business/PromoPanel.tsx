import Image from "next/image";
import type { IconType } from "react-icons";
import {
  MdOutlinePointOfSale,
  MdOutlineSwapHoriz,
  MdOutlineVerifiedUser,
} from "react-icons/md";

const HIGHLIGHTS: { icon: IconType; title: string; description: string }[] = [
  {
    icon: MdOutlinePointOfSale,
    title: "Fast terminal activation",
    description: "Pair desktop counter terminals with single-use activation codes once approved.",
  },
  {
    icon: MdOutlineSwapHoriz,
    title: "Cross-branch inventory & transfers",
    description: "Track stock per store location and transfer products between branches with audit logs.",
  },
  {
    icon: MdOutlineVerifiedUser,
    title: "Granular role permissions",
    description: "Assign owner, branch manager, accountant, inventory manager, or custom roles.",
  },
];

const STEPS = [
  { title: "Apply", detail: "Submit business and KYC details" },
  { title: "Verify", detail: "Our team checks the documents" },
  { title: "Provision", detail: "Receive your owner registration email" },
];

export function PromoPanel() {
  return (
    <aside className="relative flex flex-col justify-between gap-gutter-xl overflow-hidden bg-dark-primary-container p-gutter-xl text-dark-on-primary-container lg:col-span-5 lg:p-12">
      <Image
        src="/logo/fortis_icon_darkbg.svg"
        alt=""
        aria-hidden="true"
        width={361}
        height={378}
        className="pointer-events-none absolute -right-16 -bottom-16 h-auto w-[380px] opacity-[0.06] select-none"
      />

      <div className="relative z-10 flex max-w-md flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-balance text-fortis-offwhite">
            Launch your counter terminals and back office in one workspace
          </h1>
          <p className="font-body text-body-md text-pretty text-dark-on-surface-variant">
            Apply for a Fortis business account to unify branch sales, inventory transfers, and
            role-based staff controls. Our operations team verifies your KYC documents and
            provisions your workspace.
          </p>
        </div>

        <ul className="flex flex-col gap-gutter-md border-t border-dark-outline-variant pt-gutter-md">
          {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex items-start gap-gutter-md">
              <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-fortis-sage" />
              <div className="flex flex-col gap-0.5">
                <span className="font-title text-title-md text-fortis-offwhite">{title}</span>
                <span className="font-body text-body-sm text-dark-on-surface-variant">{description}</span>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative z-10 border-t border-dark-outline-variant pt-gutter-md">
        <h2 className="mb-gutter-sm font-label text-label-md text-dark-secondary">How provisioning works</h2>
        <ol className="grid grid-cols-3 gap-gutter-md">
          {STEPS.map(({ title, detail }, index) => (
            <li key={title} className="flex flex-col gap-0.5">
              <span className="font-title text-title-md text-fortis-offwhite">
                {index + 1}. {title}
              </span>
              <span className="font-body text-body-sm text-dark-on-surface-variant">{detail}</span>
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
