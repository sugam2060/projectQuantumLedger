import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { MdOutlineArrowForward } from "react-icons/md";
import { SIGN_IN_PATH } from "@/lib/auth/constants";
import { PromoPanel } from "./PromoPanel";

export function RequestBusinessLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-light-surface">
      <header className="flex items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md lg:px-gutter-xl">
        <div className="flex items-center gap-gutter-md">
          <Image
            src="/logo/fortis_logo_default.svg"
            alt="Fortis"
            width={1290}
            height={400}
            priority
            className="h-7 w-auto"
          />
          <span className="hidden rounded-sm border border-light-outline-variant px-2.5 py-1 font-mono text-mono-sm text-light-secondary sm:inline">
            Business Onboarding
          </span>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <span className="hidden font-body text-body-sm text-light-on-surface-variant sm:inline">
            Already provisioned?
          </span>
          <Link
            href={SIGN_IN_PATH}
            className="inline-flex items-center gap-1 rounded-sm font-label text-label-md text-light-secondary hover:text-light-primary hover:underline"
          >
            <span>Sign in</span>
            <MdOutlineArrowForward aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </header>

      <main className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        <PromoPanel />
        <section className="flex justify-center px-gutter-lg py-section lg:col-span-7">
          <div className="w-full max-w-[640px]">{children}</div>
        </section>
      </main>
    </div>
  );
}
