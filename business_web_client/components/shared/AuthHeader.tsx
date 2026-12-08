import Link from "next/link";
import { MdOutlineHelpOutline } from "react-icons/md";
import { buttonVariants } from "@/components/ui/button";

export function AuthHeader() {
  return (
    <header className="flex w-full items-center justify-end border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-xl py-gutter-lg">
      <Link
        href="mailto:support@fortispos.io"
        className={buttonVariants({ variant: "secondary", size: "sm" })}
      >
        <MdOutlineHelpOutline aria-hidden="true" className="size-4 text-light-secondary" />
        <span className="font-label text-label-md">Help &amp; docs</span>
      </Link>
    </header>
  );
}
