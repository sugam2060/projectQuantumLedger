import Link from "next/link";
import type { ReactNode } from "react";
import { MdOutlineArrowBack } from "react-icons/md";

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex w-fit items-center gap-1.5 rounded-sm font-label text-label-md text-light-secondary outline-none hover:text-light-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
    >
      <MdOutlineArrowBack aria-hidden="true" className="size-4" />
      {children}
    </Link>
  );
}
